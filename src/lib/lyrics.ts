import { parseBlob, type ILyricsTag } from 'music-metadata';
import { api } from '../api';
import { buildSubtitleVtt, probeMediaDuration } from './subtitles';

export interface TagInfo {
  title: string | null;
  artist: string | null;
  lyrics: string | null;
}

function clean(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** SYLT timestamps are raw milliseconds when timeStampFormat is 2. */
function lrcFromSync(lines: ILyricsTag['syncText']): string | null {
  const entries = lines
    .map((line) => ({ text: line.text.trim(), at: Number(line.timestamp) }))
    .filter((line) => line.text && Number.isFinite(line.at) && line.at >= 0);
  if (!entries.length) return null;
  return entries
    .map(({ text, at }) => {
      const seconds = at / 1000;
      const minutes = Math.floor(seconds / 60);
      const rest = seconds - minutes * 60;
      const stamp = `${String(minutes).padStart(2, '0')}:${rest.toFixed(2).padStart(5, '0')}`;
      return `[${stamp}]${text}`;
    })
    .join('\n');
}

function pickLyrics(tags: ILyricsTag[] | undefined): string | null {
  if (!tags?.length) return null;
  for (const tag of tags) {
    if (tag.timeStampFormat === 2 && tag.syncText?.length) {
      const lrc = lrcFromSync(tag.syncText);
      if (lrc) return lrc;
    }
  }
  for (const tag of tags) {
    const text = clean(tag.text);
    if (text) return text;
  }
  for (const tag of tags) {
    const text = clean(tag.syncText?.map((line) => line.text).join('\n'));
    if (text) return text;
  }
  return null;
}

/** Reads title/artist/lyrics from the file itself (ID3, Vorbis, MP4). Never throws. */
export async function readFileTags(file: File): Promise<TagInfo> {
  try {
    const meta = await parseBlob(file, { duration: false, skipCovers: true });
    return {
      title: clean(meta.common.title),
      artist: clean(meta.common.artist),
      lyrics: pickLyrics(meta.common.lyrics),
    };
  } catch {
    return { title: null, artist: null, lyrics: null };
  }
}

// ---------- LRCLIB ----------

interface LrclibRecord {
  trackName?: string;
  artistName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

export interface LyricsLookup {
  artist?: string | null;
  title: string;
  duration?: number | null;
}

const LRCLIB_URL = 'https://lrclib.net/api/search';
const LOOKUP_TIMEOUT = 8000;
const LOOKUP_CONCURRENCY = 2;
const cache = new Map<string, string | null>();

let running = 0;
const waiting: Array<() => void> = [];

async function acquire(): Promise<void> {
  if (running < LOOKUP_CONCURRENCY) {
    running += 1;
    return;
  }
  await new Promise<void>((resolve) => waiting.push(resolve));
}

function release(): void {
  const next = waiting.shift();
  if (next) next();
  else running -= 1;
}

function tokenize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function rank(record: LrclibRecord, title: string, artist: string | null, duration: number | null): number {
  let score = 0;
  const recordTitle = tokenize(record.trackName ?? '');
  const wantedTitle = tokenize(title);
  if (recordTitle && recordTitle === wantedTitle) score += 4;
  else if (recordTitle && (recordTitle.includes(wantedTitle) || wantedTitle.includes(recordTitle))) score += 1;

  if (artist) {
    const recordArtist = tokenize(record.artistName ?? '');
    const wantedArtist = tokenize(artist);
    if (recordArtist && (recordArtist.includes(wantedArtist) || wantedArtist.includes(recordArtist))) score += 2;
  }

  if (duration && typeof record.duration === 'number' && record.duration > 0) {
    const diff = Math.abs(record.duration - duration);
    if (diff <= 3) score += 4;
    else if (diff <= 10) score += 1;
    else if (diff > 30) score -= 3;
  }

  if (record.syncedLyrics) score += 1.5;
  return score;
}

function pickBest(records: LrclibRecord[], title: string, artist: string | null, duration: number | null): string | null {
  let best: { score: number; text: string } | null = null;
  for (const record of records) {
    const text = clean(record.syncedLyrics) ?? clean(record.plainLyrics);
    if (!text) continue;
    const score = rank(record, title, artist, duration);
    if (!best || score > best.score) best = { score, text };
  }
  return best && best.score > 0 ? best.text : null;
}

function titleVariants(title: string): string[] {
  const variants = [title];
  // "Song (Remastered 2011)" / "Song [Live]" still match the base entry on LRCLIB.
  const stripped = title.replace(/\s*[([].*?[)\]]/g, '').trim();
  if (stripped && stripped.toLowerCase() !== title.toLowerCase()) variants.push(stripped);
  return variants;
}

/**
 * Best-effort lookup of synced (or plain) lyrics on LRCLIB by artist, title and duration.
 * Returns null on misses, timeouts and network errors — bulk upload must not depend on it.
 */
export async function lookupOnlineLyrics(query: LyricsLookup): Promise<string | null> {
  const title = clean(query.title);
  if (!title) return null;
  const artist = clean(query.artist);
  const duration = query.duration && query.duration > 0 ? Math.round(query.duration) : null;
  const key = `${(artist ?? '').toLowerCase()}|${title.toLowerCase()}|${duration ?? ''}`;
  if (cache.has(key)) return cache.get(key) ?? null;

  await acquire();
  try {
    if (cache.has(key)) return cache.get(key) ?? null;
    for (const variant of titleVariants(title)) {
      const params = new URLSearchParams({ track_name: variant });
      if (artist) params.set('artist_name', artist);
      const response = await fetch(`${LRCLIB_URL}?${params.toString()}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(LOOKUP_TIMEOUT),
      });
      if (!response.ok) throw new Error(`LRCLIB ${response.status}`);
      const payload: unknown = await response.json();
      const found = Array.isArray(payload)
        ? pickBest(payload as LrclibRecord[], variant, artist, duration)
        : null;
      if (found) {
        cache.set(key, found);
        return found;
      }
    }
    cache.set(key, null);
    return null;
  } catch {
    cache.set(key, null);
    return null;
  } finally {
    release();
  }
}

export interface AutoLyricsOptions {
  audio: File;
  artist: string | null;
  title: string;
  durationSeconds?: number | null;
  online: boolean;
  asr: boolean;
  asrLanguage?: string;
  token?: string | null;
  onStage?: (stage: string | null) => void;
  onProgress?: (fraction: number) => void;
}

export interface AutoLyricsResult {
  vtt: string | null;
  warning: string | null;
}

/**
 * Single-upload counterpart of the bulk lyrics pipeline: LRCLIB first,
 * then ASR when enabled. Failures degrade to "no text" instead of aborting.
 */
export async function autoLyrics(options: AutoLyricsOptions): Promise<AutoLyricsResult> {
  try {
    let duration = options.durationSeconds ?? null;
    if (options.online) {
      options.onStage?.('Looking up lyrics online…');
      if (!duration) duration = await probeMediaDuration(options.audio);
      const text = await lookupOnlineLyrics({ artist: options.artist, title: options.title, duration });
      if (text) {
        const vtt = buildSubtitleVtt(text, duration);
        if (vtt) return { vtt, warning: null };
      }
    }
    if (options.asr && options.token) {
      options.onStage?.('Transcribing lyrics with ASR…');
      if (!duration) duration = await probeMediaDuration(options.audio);
      try {
        const result = await api.transcribe(options.token, options.audio, {
          language: options.asrLanguage || undefined,
          durationSeconds: duration,
          onProgress: options.onProgress,
        });
        return { vtt: result.vtt, warning: null };
      } catch (cause) {
        return { vtt: null, warning: cause instanceof Error ? cause.message : 'Transcription failed.' };
      }
    }
    return { vtt: null, warning: null };
  } finally {
    options.onStage?.(null);
  }
}
