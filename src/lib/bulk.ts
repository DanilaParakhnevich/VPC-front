import { buildSubtitleVtt } from './subtitles';
import { lookupOnlineLyrics } from './lyrics';

const AUDIO_EXTENSION = /\.(mp3|m4a|flac|wav|ogg|mp4|webm)$/i;
const LYRICS_EXTENSION = /\.(vtt|lrc|txt)$/i;

export type LyricsOrigin = 'tag' | 'manual' | 'lrclib' | 'asr';
export type ResolvedOrigin = 'file' | 'manual' | 'tag' | 'lrclib' | 'asr';

export interface BulkEntry {
  id: string;
  audio: File;
  /** Sidecar lyrics file dropped next to the audio; explicit user intent. */
  lyrics: File | null;
  title: string;
  /** Raw lyrics from embedded tags, manual paste or LRCLIB. */
  lyricsText: string | null;
  lyricsOrigin: LyricsOrigin | null;
  /** Set when the user edited or removed text, so background tag reading never overwrites it. */
  lyricsTouched: boolean;
  /** Cached client probe, so online lookup and upload share one decode. */
  durationSeconds: number | null;
}

export interface BulkScan {
  entries: BulkEntry[];
  lyricsMatched: number;
  ignored: File[];
}

function relativePath(file: File): string {
  const path = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  return path && path.length > 0 ? path : file.name;
}

function baseKey(file: File): string {
  return relativePath(file).replace(/\.[^.\\/]+$/, '').toLowerCase();
}

/** "07 - Artist - Some_song.mp3" -> "Some song" */
export function titleFromFileName(name: string): string {
  const base = name
    .replace(/\.[^.]+$/, '')
    .replace(/_/g, ' ')
    .replace(/^\s*\d{1,3}\s*[.)\]]\s*/, '')
    .replace(/^\s*\d{1,3}\s+-\s+/, '')
    // leading-zero numbers ("02 Song") are track numbers; "99 Luftballons" stays intact
    .replace(/^\s*0\d{1,2}\s+/, '')
    .trim();
  const parts = base.split(/\s+-\s+/);
  const title = parts.length >= 2 ? parts.slice(1).join(' - ').trim() : base;
  return title || base || name;
}

function lyricsPriority(file: File): number {
  if (/\.vtt$/i.test(file.name)) return 0;
  if (/\.lrc$/i.test(file.name)) return 1;
  return 2;
}

/** Groups dropped/selected files into tracks and matches lyrics by base path. */
export function scanFiles(files: File[]): BulkScan {
  const audioFiles: File[] = [];
  const lyricsByKey = new Map<string, File>();
  const ignored: File[] = [];

  for (const file of files) {
    if (AUDIO_EXTENSION.test(file.name)) {
      audioFiles.push(file);
      continue;
    }
    if (LYRICS_EXTENSION.test(file.name)) {
      const key = baseKey(file);
      const current = lyricsByKey.get(key);
      if (!current || lyricsPriority(file) < lyricsPriority(current)) lyricsByKey.set(key, file);
      continue;
    }
    ignored.push(file);
  }

  audioFiles.sort((first, second) =>
    relativePath(first).localeCompare(relativePath(second), undefined, { numeric: true }),
  );

  const used = new Set<string>();
  const entries = audioFiles.map((audio) => {
    const key = baseKey(audio);
    const lyrics = lyricsByKey.get(key) ?? null;
    if (lyrics) used.add(key);
    return {
      id: `${relativePath(audio).toLowerCase()}:${audio.size}:${audio.lastModified}`,
      audio,
      lyrics,
      title: titleFromFileName(audio.name),
      lyricsText: null,
      lyricsOrigin: null,
      lyricsTouched: false,
      durationSeconds: null,
    } satisfies BulkEntry;
  });

  const lyricsMatched = Array.from(lyricsByKey.keys()).filter((key) => used.has(key)).length;
  return { entries, lyricsMatched, ignored };
}

async function readLyricsFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const utf8 = new TextDecoder('utf-8').decode(buffer);
  if (!utf8.includes('\uFFFD')) return utf8;
  try {
    return new TextDecoder('windows-1251').decode(buffer);
  } catch {
    return utf8;
  }
}

export async function lyricsFileToVtt(lyrics: File, durationSeconds: number | null): Promise<string> {
  const source = await readLyricsFile(lyrics);
  const trimmed = source.replace(/\r/g, '').trim();
  if (!trimmed) throw new Error(`“${lyrics.name}” is empty.`);
  if (/^WEBVTT/i.test(trimmed)) return `${trimmed}\n`;

  const vtt = buildSubtitleVtt(trimmed, durationSeconds);
  if (!vtt) throw new Error(`Could not read lyrics from “${lyrics.name}”.`);
  return vtt;
}

export interface ResolvedLyrics {
  vtt: string | null;
  origin: ResolvedOrigin | null;
  /** Raw text when it came from tags, a manual paste or LRCLIB. */
  text: string | null;
}

/**
 * Picks the best available lyrics source:
 * manual edit → sidecar file → embedded tags → LRCLIB (only when enabled).
 */
export async function resolveEntryLyrics(
  entry: BulkEntry,
  durationSeconds: number | null,
  options: { artist: string | null; online: boolean },
): Promise<ResolvedLyrics> {
  if (entry.lyricsText && entry.lyricsOrigin === 'manual') {
    return {
      vtt: buildSubtitleVtt(entry.lyricsText, durationSeconds),
      origin: 'manual',
      text: entry.lyricsText,
    };
  }
  if (entry.lyrics) {
    return { vtt: await lyricsFileToVtt(entry.lyrics, durationSeconds), origin: 'file', text: null };
  }
  if (entry.lyricsText) {
    return {
      vtt: buildSubtitleVtt(entry.lyricsText, durationSeconds),
      origin: entry.lyricsOrigin,
      text: entry.lyricsText,
    };
  }
  if (options.online) {
    const text = await lookupOnlineLyrics({
      artist: options.artist,
      title: entry.title,
      duration: durationSeconds,
    });
    if (text) return { vtt: buildSubtitleVtt(text, durationSeconds), origin: 'lrclib', text };
  }
  return { vtt: null, origin: null, text: null };
}

export function lyricsLabel(entry: BulkEntry): string {
  if (entry.lyricsText && entry.lyricsOrigin === 'manual') return 'text: manual';
  if (entry.lyrics) return `text: ${entry.lyrics.name}`;
  if (entry.lyricsText && entry.lyricsOrigin === 'tag') return 'text: file tags';
  if (entry.lyricsText && entry.lyricsOrigin === 'lrclib') return 'text: LRCLIB';
  if (entry.lyricsText && entry.lyricsOrigin === 'asr') return 'text: ASR';
  if (entry.lyricsText) return 'text: attached';
  return 'no text';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unit]}`;
}

function readEntryFile(entry: FileSystemFileEntry): Promise<File | null> {
  return new Promise((resolve) => {
    entry.file(
      (file) => {
        // Files from folder drops lose webkitRelativePath; restore it so keys stay unique.
        if (!(file as File & { webkitRelativePath?: string }).webkitRelativePath) {
          Object.defineProperty(file, 'webkitRelativePath', { value: entry.fullPath.replace(/^\//, '') });
        }
        resolve(file);
      },
      () => resolve(null),
    );
  });
}

function readDirectory(entry: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  return new Promise((resolve) => {
    const reader = entry.createReader();
    const all: FileSystemEntry[] = [];
    const next = () =>
      reader.readEntries(
        (batch) => {
          if (!batch.length) {
            resolve(all);
            return;
          }
          all.push(...batch);
          next();
        },
        () => resolve(all),
      );
    next();
  });
}

async function walkEntry(entry: FileSystemEntry, output: File[]): Promise<void> {
  if (entry.isFile) {
    const file = await readEntryFile(entry as FileSystemFileEntry);
    if (file) output.push(file);
    return;
  }
  if (entry.isDirectory) {
    const children = await readDirectory(entry as FileSystemDirectoryEntry);
    for (const child of children) await walkEntry(child, output);
  }
}

/** Recursively expands dropped folders (Chrome/Edge/Safari/Firefox partial support). */
export async function filesFromDataTransfer(transfer: DataTransfer): Promise<File[]> {
  const entries = Array.from(transfer.items ?? [])
    .map((item) => (typeof item.webkitGetAsEntry === 'function' ? item.webkitGetAsEntry() : null))
    .filter((entry): entry is FileSystemEntry => Boolean(entry));

  if (!entries.length) return Array.from(transfer.files);

  const files: File[] = [];
  for (const entry of entries) await walkEntry(entry, files);
  return files;
}
