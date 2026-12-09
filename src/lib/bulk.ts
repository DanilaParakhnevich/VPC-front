import { buildSubtitleVtt, hasTimedText, probeMediaDuration } from './subtitles';

const AUDIO_EXTENSION = /\.(mp3|m4a|flac|wav|ogg|mp4|webm)$/i;
const LYRICS_EXTENSION = /\.(vtt|lrc|txt)$/i;

export interface BulkEntry {
  id: string;
  audio: File;
  lyrics: File | null;
  title: string;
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
    .replace(/^\s*\d{1,3}\s*[.)-]\s*/, '')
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
    } satisfies BulkEntry;
  });

  const lyricsMatched = Array.from(lyricsByKey.keys()).filter((key) => used.has(key)).length;
  return { entries, lyricsMatched, ignored };
}

export async function lyricsToVtt(lyrics: File, audio: File): Promise<string> {
  const source = await lyrics.text();
  const trimmed = source.replace(/\r/g, '').trim();
  if (!trimmed) throw new Error(`“${lyrics.name}” is empty.`);
  if (/^WEBVTT/i.test(trimmed)) return `${trimmed}\n`;

  const duration = hasTimedText(trimmed) ? null : await probeMediaDuration(audio);
  const vtt = buildSubtitleVtt(trimmed, duration);
  if (!vtt) throw new Error(`Could not read lyrics from “${lyrics.name}”.`);
  return vtt;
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

interface FsEntry {
  isFile: boolean;
  isDirectory: boolean;
  file: (onSuccess: (file: File) => void, onError: (error: unknown) => void) => void;
  createReader: () => {
    readEntries: (onSuccess: (entries: FsEntry[]) => void, onError: (error: unknown) => void) => void;
  };
  fullPath: string;
}

function readEntryFile(entry: FsEntry): Promise<File | null> {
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

function readDirectory(entry: FsEntry): Promise<FsEntry[]> {
  return new Promise((resolve) => {
    const reader = entry.createReader();
    const all: FsEntry[] = [];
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

async function walkEntry(entry: FsEntry, output: File[]): Promise<void> {
  if (entry.isFile) {
    const file = await readEntryFile(entry);
    if (file) output.push(file);
    return;
  }
  if (entry.isDirectory) {
    const children = await readDirectory(entry);
    for (const child of children) await walkEntry(child, output);
  }
}

/** Recursively expands dropped folders (Chrome/Edge/Safari/Firefox partial support). */
export async function filesFromDataTransfer(transfer: DataTransfer): Promise<File[]> {
  const items = Array.from(transfer.items ?? []);
  const entries = items
    .map((item) => {
      const withEntry = item as DataTransferItem & {
        webkitGetAsEntry?: () => FsEntry | null;
      };
      return typeof withEntry.webkitGetAsEntry === 'function' ? withEntry.webkitGetAsEntry() : null;
    })
    .filter((entry): entry is FsEntry => Boolean(entry));

  if (!entries.length) return Array.from(transfer.files);

  const files: File[] = [];
  for (const entry of entries) await walkEntry(entry, files);
  return files;
}
