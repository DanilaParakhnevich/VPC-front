import type {
  Band,
  Collection,
  CollectionType,
  Episode,
  Genre,
  HlsState,
  LibraryData,
  Movie,
  Musician,
  Photo,
  PhotoAlbum,
  PlaybackState,
  Playlist,
  Rating,
  RatingTarget,
  RepeatMode,
  Role,
  Season,
  Series,
  Session,
  SeasonSummary,
  Subtitle,
  SubtitleTrack,
  Torrent,
  Track,
  User,
  Voiceover,
} from './types';

const BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://100.99.140.75:8080').replace(/\/$/, '');
const SESSION_KEY = 'vpc.session';
const REQUEST_TIMEOUT = 20_000;
const SLOW_TIMEOUT = 75_000;
const ASR_JOB_TIMEOUT = 2 * 60 * 60 * 1000;
const ASR_UPLOAD_TIMEOUT = 10 * 60 * 1000;
export const UNAUTHORIZED_EVENT = 'vpc:unauthorized';

/** Sizes the backend enforces on upload; see POST /api/media/images/process. */
export type ImagePreset = 'avatar' | 'cover' | 'poster' | 'backdrop' | 'thumb' | 'photo';

export class ApiError extends Error {
  status: number;
  code: string | undefined;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/** Background ZIP packaging of a release: poll until state is READY. */
export interface ReleaseExportState {
  state: 'NONE' | 'PROCESSING' | 'READY' | 'FAILED';
  archiveUrl: string | null;
  progress: number | null;
  message: string | null;
}

export function toReleaseExport(raw: Raw): ReleaseExportState {
  const state = typeof raw.state === 'string' ? raw.state : 'NONE';
  return {
    state: (['NONE', 'PROCESSING', 'READY', 'FAILED'].includes(state) ? state : 'NONE') as ReleaseExportState['state'],
    archiveUrl: typeof raw.archiveUrl === 'string' ? raw.archiveUrl : null,
    progress: typeof raw.progress === 'number' ? raw.progress : null,
    message: typeof raw.message === 'string' ? raw.message : null,
  };
}

export interface TrackDraft {  title: string;
  bandIds: number[];
  genreIds: number[];
  collectionId: number | null;
  audioFile?: File | null;
  subtitleFile?: File | null;
  /** Pre-converted WebVTT; null means "no subtitles", undefined falls back to subtitleFile. */
  subtitleText?: string | null;
  /** Client-probed duration in seconds; skips the server-side ffprobe round trip. */
  durationSeconds?: number | null;
  removeSubtitles?: boolean;
  trackPathId?: string | null;
  subtitlePathId?: string | null;
  onProgress?: (fraction: number) => void;
}

export interface PlaylistPatch {
  title?: string;
  description?: string;
  imageUrl?: string;
}

export type PlaybackPatch = Partial<PlaybackState>;

export interface CollectionDraft {
  title: string;
  description: string;
  imageUrl: string;
  collectionType: CollectionType;
  trackIds: number[];
}

export interface BandDraft {
  name: string;
  description: string;
  geo: string;
  imageUrl: string;
  genreIds: number[];
  musicianIds: number[];
}

export interface GenreDraft {
  title: string;
  description: string;
}

export interface MusicianDraft {
  name: string;
  birthDate: string;
  imageUrl: string;
}

export interface PlaylistDraft {
  title: string;
  description: string;
  imageUrl?: string;
}

export interface UserDraft {
  username: string;
  email: string;
  role: Role;
}

export interface ProfilePatch {
  username?: string;
  email?: string;
  password?: string;
  avatarUrl?: string;
}

export interface MovieDraft {
  title: string;
  description: string;
  releaseYear: number | null;
  posterUrl: string;
  backdropUrl: string;
  videoFile?: File | null;
  subtitleFile?: File | null;
  removeSubtitles?: boolean;
  onProgress?: (fraction: number) => void;
}

export interface SeriesDraft {
  title: string;
  description: string;
  startYear: number | null;
  endYear: number | null;
  posterUrl: string;
  backdropUrl: string;
}

export interface SeasonDraft {
  seriesId: number;
  number: number;
  title: string;
  posterUrl: string;
}

export interface EpisodeDraft {
  seasonId: number;
  number: number;
  title: string;
  description: string;
  videoFile?: File | null;
  subtitleFile?: File | null;
  onProgress?: (fraction: number) => void;
}

export interface VoiceoverDraft {
  movieId?: number;
  episodeId?: number;
  name: string;
  language: string;
  file?: File | null;
  subtitleFile?: File | null;
  onProgress?: (fraction: number) => void;
}

export interface PhotoAlbumDraft {
  title: string;
  description: string;
  coverUrl: string;
}

export interface PhotoDraft {
  albumId: number | null;
  title: string;
  description: string;
  imageKey: string;
  imageUrl: string;
  width: number | null;
  height: number | null;
  takenAt: string;
}

export interface PhotoUploadResult {
  key: string;
  publicUrl: string;
}

interface StreamUrls {
  audioUrl: string;
  subtitlesUrl: string | null;
  expiresIn: number;
}

export interface VideoStreamUrls {
  videoUrl: string | null;
  mediaUrl: string | null;
  masterUrl: string | null;
  hlsState: HlsState | null;
  subtitlesUrl: string | null;
  subtitles: SubtitleTrack[];
  expiresIn: number;
}

export interface SubtitleDraft {
  name: string;
  language: string;
}

interface VideoUploadGrant {
  videoKey?: string;
  videoUploadUrl?: string;
  videoContentType?: string;
  key?: string;
  uploadUrl?: string;
  contentType?: string;
  mediaType?: 'VIDEO' | 'AUDIO';
  subtitlesKey?: string | null;
  subtitlesUploadUrl?: string | null;
  expiresIn?: number;
}

interface UploadUrls {
  audioKey: string;
  audioUploadUrl: string;
  audioContentType: string;
  subtitlesKey: string | null;
  subtitlesUploadUrl: string | null;
  expiresIn: number;
}

export type AsrJobStatus = 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED' | 'CANCELLED';

export interface AsrJob {
  jobId: string;
  status: AsrJobStatus;
  progress: number | null;
  language: string | null;
  durationSeconds: number | null;
  vtt: string | null;
  lrc: string | null;
  text: string | null;
  error: string | null;
}

export interface AsrResult {
  vtt: string;
  lrc: string | null;
  text: string | null;
  language: string | null;
}

type Raw = Record<string, unknown>;

interface Envelope {
  responseType?: string;
  responseCode?: string;
  message?: string | null;
}

interface PageEnvelope extends Envelope {
  content?: Raw[];
  totalPages?: number;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  form?: FormData;
  token?: string | null;
  anonymous?: boolean;
  timeoutMs?: number;
}

// ---------- Session storage ----------

export function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function readStoredToken(): string | null {
  return readSession()?.token ?? null;
}

export function storeSession(session: Session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

// ---------- HTTP ----------

function statusMessage(status: number): string {
  switch (status) {
    case 400:
      return 'The request was rejected.';
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 404:
      return 'Not found.';
    case 409:
      return 'That value is already taken.';
    case 413:
      return 'The file is too large.';
    case 504:
      return 'The service did not respond in time. Try again.';
    default:
      return status >= 500 ? 'The server hit an unexpected error.' : `Request failed (${status}).`;
  }
}

function responseMessage(code: string | undefined): string | null {
  switch (code) {
    case 'NOT_FOUND':
      return 'Not found.';
    case 'BAD_REQUEST':
      return 'The gateway rejected the request.';
    case 'ALREADY_EXISTS':
      return 'That value is already taken.';
    case 'TIMEOUT':
      return 'The music service did not respond in time.';
    default:
      return null;
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, form, token, anonymous = false, timeoutMs = REQUEST_TIMEOUT } = options;
  const bearer = anonymous ? null : (token ?? readStoredToken());
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (bearer) headers.Authorization = `Bearer ${bearer}`;

  let response: Response;
  let timedOut = false;
  const controller = new AbortController();
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
      signal: controller.signal,
    });
  } catch {
    if (timedOut) {
      throw new ApiError(504, 'The gateway did not respond in time. Try again.', 'TIMEOUT');
    }
    throw new ApiError(0, `Cannot reach the VPC gateway at ${BASE_URL}. Check that it is running.`);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 401) {
    clearSession();
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw new ApiError(401, statusMessage(401), 'UNAUTHORIZED');
  }

  if (!response.ok) {
    let message = statusMessage(response.status);
    let code: string | undefined;
    try {
      const payload = (await response.json()) as Envelope;
      if (typeof payload.message === 'string' && payload.message) message = payload.message;
      if (typeof payload.responseCode === 'string') code = payload.responseCode;
    } catch {
      // auth errors and 5xx usually have an empty body
    }
    throw new ApiError(response.status, responseMessage(code) ?? message, code);
  }

  if (response.status === 204) return undefined as T;
  const rawBody = await response.text();
  if (!rawBody) return undefined as T;
  const payload = JSON.parse(rawBody) as T & Envelope;
  if (payload && typeof payload === 'object' && payload.responseType === 'ERROR') {
    const code = typeof payload.responseCode === 'string' ? payload.responseCode : undefined;
    throw new ApiError(
      response.status,
      typeof payload.message === 'string' && payload.message
        ? payload.message
        : responseMessage(code) ?? statusMessage(response.status),
      code,
    );
  }
  if (
    payload &&
    typeof payload === 'object' &&
    typeof payload.responseCode === 'string' &&
    payload.responseCode !== 'OK' &&
    !payload.responseType
  ) {
    throw new ApiError(
      response.status,
      responseMessage(payload.responseCode) ?? `Gateway error: ${payload.responseCode}`,
      payload.responseCode,
    );
  }
  return payload;
}

// ---------- Normalizers ----------

const text = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback);
const optionalText = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);
const idList = (value: unknown): number[] =>
  Array.isArray(value) ? value.map(Number).filter((id) => Number.isFinite(id)) : [];

function toUser(raw: Raw): User {
  const role: Role =
    raw.role === 'ADMIN' || raw.role === 'MODERATOR' ? raw.role : 'USER';
  return {
    id: Number(raw.id ?? raw.userId),
    username: text(raw.username, 'Collector'),
    email: text(raw.email),
    role,
    avatarUrl: optionalText(raw.avatarUrl),
    createdAt: text(raw.createdAt, new Date().toISOString()),
    lastLoginAt: optionalText(raw.lastLoginAt),
  };
}

function toTrack(raw: Raw): Track {
  return {
    id: Number(raw.id),
    title: text(raw.title, 'Untitled'),
    duration: Number(raw.duration) || 0,
    bandIds: idList(raw.bandIds),
    genreIds: idList(raw.genreIds),
    collectionIds: idList(raw.collectionIds),
    trackPathId: optionalText(raw.trackPathId),
    subtitlePathId: optionalText(raw.subtitlePathId),
  };
}

function toCollection(raw: Raw): Collection {
  const type = raw.collectionType;
  const collectionType: CollectionType =
    type === 'SINGLE_OR_EP' || type === 'DEMO_ALBUM' ? type : 'ALBUM';
  return {
    id: Number(raw.id),
    title: text(raw.title, 'Untitled release'),
    description: text(raw.description),
    imageUrl: optionalText(raw.imageUrl),
    collectionType,
    trackIds: idList(raw.trackIds),
  };
}

function toBand(raw: Raw): Band {
  return {
    id: Number(raw.id),
    name: text(raw.name, 'Unknown artist'),
    description: text(raw.description),
    geo: optionalText(raw.geo),
    imageUrl: optionalText(raw.imageUrl),
    genreIds: idList(raw.genreIds),
    musicianIds: idList(raw.musicianIds),
  };
}

function toGenre(raw: Raw): Genre {
  return {
    id: Number(raw.id),
    title: text(raw.title, 'Untitled genre'),
    description: text(raw.description),
    createdAt: optionalText(raw.createdAt) ?? undefined,
    updatedAt: optionalText(raw.updatedAt) ?? undefined,
  };
}

function toMusician(raw: Raw): Musician {
  return {
    id: Number(raw.id),
    name: text(raw.name, 'Unknown musician'),
    birthDate: optionalText(raw.birthDate),
    imageUrl: optionalText(raw.imageUrl),
    bandIds: idList(raw.bandIds),
  };
}

function toPlaylist(raw: Raw): Playlist {
  const tracks = Array.isArray(raw.tracks) ? raw.tracks.map((entry) => toTrack(entry as Raw)) : [];
  return {
    id: Number(raw.id),
    ownerId: Number(raw.ownerId),
    title: text(raw.title, 'Untitled playlist'),
    description: optionalText(raw.description),
    imageUrl: optionalText(raw.imageUrl),
    isDefault: Boolean(raw.isDefault),
    trackCount: Number(raw.trackCount) || tracks.length,
    trackIds: tracks.map((track) => track.id),
    createdAt: text(raw.createdAt),
    updatedAt: optionalText(raw.updatedAt) ?? undefined,
  };
}

function toPlaybackState(raw: Raw): PlaybackState {
  const repeat = raw.repeatMode;
  const repeatMode: RepeatMode = repeat === 'ONE' || repeat === 'ALL' ? repeat : 'OFF';
  return {
    trackId: raw.trackId === null || raw.trackId === undefined ? null : Number(raw.trackId),
    positionMs: Math.max(0, Number(raw.positionMs) || 0),
    queue: idList(raw.queue),
    queueIndex: Math.max(0, Number(raw.queueIndex) || 0),
    repeatMode,
    shuffle: Boolean(raw.shuffle),
  };
}

const numOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

function toMovie(raw: Raw): Movie {
  return {
    id: Number(raw.id),
    title: text(raw.title, 'Untitled film'),
    description: optionalText(raw.description),
    releaseYear: numOrNull(raw.releaseYear),
    posterUrl: optionalText(raw.posterUrl),
    backdropUrl: optionalText(raw.backdropUrl),
    videoKey: optionalText(raw.videoKey),
    subtitleKey: optionalText(raw.subtitleKey),
    durationSeconds: numOrNull(raw.durationSeconds),
    averageRating: numOrNull(raw.averageRating),
    ratingCount: Number(raw.ratingCount) || 0,
  };
}

function toSeasonSummary(raw: Raw): SeasonSummary {
  return {
    id: Number(raw.id),
    number: Number(raw.number) || 0,
    title: optionalText(raw.title),
    posterUrl: optionalText(raw.posterUrl),
    episodeCount: Number(raw.episodeCount) || 0,
  };
}

function toSeason(raw: Raw): Season {
  return {
    id: Number(raw.id),
    seriesId: Number(raw.seriesId),
    number: Number(raw.number) || 0,
    title: optionalText(raw.title),
    posterUrl: optionalText(raw.posterUrl),
    episodeCount: Number(raw.episodeCount) || 0,
  };
}

function toSeries(raw: Raw): Series {
  return {
    id: Number(raw.id),
    title: text(raw.title, 'Untitled series'),
    description: optionalText(raw.description),
    startYear: numOrNull(raw.startYear),
    endYear: numOrNull(raw.endYear),
    posterUrl: optionalText(raw.posterUrl),
    backdropUrl: optionalText(raw.backdropUrl),
    seasons: Array.isArray(raw.seasons) ? raw.seasons.map((entry) => toSeasonSummary(entry as Raw)) : [],
    episodeCount: Number(raw.episodeCount) || 0,
  };
}

function toEpisode(raw: Raw): Episode {
  return {
    id: Number(raw.id),
    seasonId: Number(raw.seasonId),
    seriesId: Number(raw.seriesId),
    number: Number(raw.number) || 0,
    title: text(raw.title, 'Untitled episode'),
    description: optionalText(raw.description),
    videoKey: optionalText(raw.videoKey),
    subtitleKey: optionalText(raw.subtitleKey),
    durationSeconds: numOrNull(raw.durationSeconds),
    averageRating: numOrNull(raw.averageRating),
    ratingCount: Number(raw.ratingCount) || 0,
  };
}

function toVoiceover(raw: Raw): Voiceover {
  return {
    id: Number(raw.id),
    movieId: numOrNull(raw.movieId),
    episodeId: numOrNull(raw.episodeId),
    name: text(raw.name, 'Voiceover'),
    language: optionalText(raw.language),
    videoKey: optionalText(raw.videoKey),
    audioKey: optionalText(raw.audioKey),
    subtitleKey: optionalText(raw.subtitleKey),
  };
}

function toRating(raw: Raw): Rating {
  return {
    targetType: raw.targetType === 'EPISODE' ? 'EPISODE' : 'MOVIE',
    targetId: Number(raw.targetId),
    score: numOrNull(raw.score),
    averageRating: numOrNull(raw.averageRating),
    ratingCount: Number(raw.ratingCount) || 0,
  };
}

const HLS_STATES: HlsState[] = ['NONE', 'PROCESSING', 'READY', 'FAILED'];

function toHlsState(value: unknown): HlsState | null {
  return typeof value === 'string' && HLS_STATES.includes(value as HlsState)
    ? (value as HlsState)
    : null;
}

function toSubtitleTrack(raw: Raw): SubtitleTrack {
  return {
    id: Number(raw.id),
    name: text(raw.name, 'Subtitles'),
    language: optionalText(raw.language ?? raw.srclang),
    url: text(raw.url),
  };
}

function toVideoStream(raw: Raw): VideoStreamUrls {
  const tracks = Array.isArray(raw.subtitles)
    ? raw.subtitles
        .map((entry) => toSubtitleTrack(entry as Raw))
        .filter((track) => track.url)
    : [];
  return {
    videoUrl: optionalText(raw.videoUrl),
    mediaUrl: optionalText(raw.mediaUrl),
    masterUrl: optionalText(raw.masterUrl),
    hlsState: toHlsState(raw.hlsState ?? raw.hlsStatus),
    subtitlesUrl: optionalText(raw.subtitlesUrl),
    subtitles: tracks,
    expiresIn: Number(raw.expiresIn) || 0,
  };
}

function toSubtitle(raw: Raw): Subtitle {
  return {
    id: Number(raw.id),
    movieId: numOrNull(raw.movieId),
    episodeId: numOrNull(raw.episodeId),
    name: text(raw.name, 'Subtitles'),
    language: optionalText(raw.language),
    subtitleKey: optionalText(raw.subtitleKey),
  };
}

function toTorrent(raw: Raw): Torrent {
  const total = Number(raw.totalSize ?? raw.size) || 0;
  return {
    hash: text(raw.hash),
    name: text(raw.name, 'Torrent'),
    size: Number(raw.size) || total,
    totalSize: total,
    progress: Math.min(1, Math.max(0, Number(raw.progress) || 0)),
    downloadSpeed: Number(raw.downloadSpeed) || 0,
    uploadSpeed: Number(raw.uploadSpeed) || 0,
    eta: Number(raw.eta) || 0,
    state: text(raw.state, 'unknown'),
    category: optionalText(raw.category),
    savePath: optionalText(raw.savePath),
    contentPath: optionalText(raw.contentPath),
    seeds: Number(raw.seeds) || 0,
    leechers: Number(raw.leechers) || 0,
    ratio: Number(raw.ratio) || 0,
    downloaded: Number(raw.downloaded) || 0,
    amountLeft: Number(raw.amountLeft) || 0,
  };
}

function toPhotoAlbum(raw: Raw): PhotoAlbum {
  return {
    id: Number(raw.id),
    ownerId: Number(raw.ownerId),
    title: text(raw.title, 'Untitled album'),
    description: optionalText(raw.description),
    coverUrl: optionalText(raw.coverUrl),
    photoCount: Number(raw.photoCount) || 0,
    createdAt: text(raw.createdAt),
    updatedAt: optionalText(raw.updatedAt) ?? undefined,
  };
}

function toPhoto(raw: Raw): Photo {
  return {
    id: Number(raw.id),
    ownerId: Number(raw.ownerId),
    albumId: numOrNull(raw.albumId),
    title: text(raw.title, 'Untitled photo'),
    description: optionalText(raw.description),
    imageKey: optionalText(raw.imageKey),
    imageUrl: text(raw.imageUrl),
    thumbnailUrl: optionalText(raw.thumbnailUrl),
    width: numOrNull(raw.width),
    height: numOrNull(raw.height),
    takenAt: optionalText(raw.takenAt),
    createdAt: text(raw.createdAt),
    updatedAt: optionalText(raw.updatedAt) ?? undefined,
  };
}

// ---------- Library ----------

async function fetchAll<T>(
  path: string,
  map: (raw: Raw) => T,
  token?: string | null,
  params?: Record<string, string | undefined>,
): Promise<T[]> {
  const extra = params
    ? Object.entries(params)
        .filter(([, value]) => value)
        .map(([key, value]) => `&${encodeURIComponent(key)}=${encodeURIComponent(value as string)}`)
        .join('')
    : '';
  const load = (page: number) =>
    request<PageEnvelope>(`${path}?page=${page}&size=100${extra}`, { token });
  const first = await load(0);
  const totalPages = Math.max(1, Number(first.totalPages) || 1);
  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) => load(index + 1)),
  );
  return [first, ...rest]
    .flatMap((page) => (Array.isArray(page.content) ? page.content : []))
    .map(map);
}

// ---------- Upload / stream helpers ----------

function mediaContentType(file: File): string {
  const supported = new Set([
    'audio/mpeg',
    'audio/mp4',
    'audio/flac',
    'audio/x-flac',
    'audio/wav',
    'audio/ogg',
    'video/mp4',
    'video/webm',
  ]);
  if (supported.has(file.type)) return file.type;
  const extension = file.name.split('.').pop()?.toLowerCase();
  switch (extension) {
    case 'mp3':
      return 'audio/mpeg';
    case 'm4a':
      return 'audio/mp4';
    case 'flac':
      return 'audio/flac';
    case 'wav':
      return 'audio/wav';
    case 'ogg':
      return 'audio/ogg';
    case 'mp4':
      return 'video/mp4';
    case 'webm':
      return 'video/webm';
    default:
      return 'audio/mpeg';
  }
}

function photoContentType(file: File): string {
  const supported = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/bmp',
    'image/x-ms-bmp',
    'image/x-bmp',
  ]);
  if (file.type === 'image/jpg') return 'image/jpeg';
  if (file.type === 'image/x-ms-bmp' || file.type === 'image/x-bmp') return 'image/bmp';
  if (supported.has(file.type)) return file.type;
  const extension = file.name.split('.').pop()?.toLowerCase();
  switch (extension) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'bmp':
      return 'image/bmp';
    default:
      throw new Error('Images must be JPEG, PNG, WebP, GIF or BMP.');
  }
}

function putToStorage(
  url: string,
  body: Blob | string,
  contentType: string,
  onProgress?: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    request.setRequestHeader('Content-Type', contentType);
    if (onProgress) {
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(event.loaded / event.total);
      };
    }
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error(`Upload to storage failed (${request.status}).`));
    };
    request.onerror = () =>
      reject(new Error('Upload to storage failed. Check that the media service is reachable.'));
    request.send(body);
  });
}

function videoContentType(file: File): string {
  if (file.type === 'video/mp4' || file.type === 'video/webm') return file.type;
  const extension = file.name.split('.').pop()?.toLowerCase();
  return extension === 'webm' ? 'video/webm' : 'video/mp4';
}

function audioContentType(file: File): string {
  if (file.type.startsWith('audio/')) return file.type;
  const extension = file.name.split('.').pop()?.toLowerCase();
  switch (extension) {
    case 'mp3':
      return 'audio/mpeg';
    case 'm4a':
      return 'audio/mp4';
    case 'flac':
      return 'audio/flac';
    case 'wav':
      return 'audio/wav';
    case 'ogg':
      return 'audio/ogg';
    default:
      return 'audio/mpeg';
  }
}

async function uploadVideoPair(
  token: string,
  base: string,
  id: number,
  file: File,
  subtitleText: string | null,
  onProgress?: (fraction: number) => void,
): Promise<{ videoKey: string; subtitleKey: string | null }> {
  const contentType = videoContentType(file);
  const grant = await request<VideoUploadGrant>(
    `${base}/${id}/upload-url?contentType=${encodeURIComponent(contentType)}&withSubtitles=${subtitleText !== null}`,
    { method: 'POST', token },
  );
  if (!grant.videoKey || !grant.videoUploadUrl) {
    throw new Error('The media service did not return an upload URL. Try again.');
  }
  await putToStorage(grant.videoUploadUrl, file, grant.videoContentType || contentType, onProgress);
  let subtitleKey: string | null = null;
  if (subtitleText !== null) {
    if (!grant.subtitlesUploadUrl) {
      throw new Error('The media service did not return a subtitles upload URL.');
    }
    await putToStorage(grant.subtitlesUploadUrl, subtitleText, 'text/vtt');
    subtitleKey = grant.subtitlesKey ?? null;
  }
  return { videoKey: grant.videoKey, subtitleKey };
}

async function uploadSubtitlesOnly(
  token: string,
  base: string,
  id: number,
  subtitleText: string,
): Promise<string | null> {
  const contentType = 'video/mp4';
  const grant = await request<VideoUploadGrant>(
    `${base}/${id}/upload-url?contentType=${encodeURIComponent(contentType)}&withSubtitles=true`,
    { method: 'POST', token },
  );
  if (!grant.subtitlesUploadUrl) {
    throw new Error('The media service did not return a subtitles upload URL.');
  }
  await putToStorage(grant.subtitlesUploadUrl, subtitleText, 'text/vtt');
  return grant.subtitlesKey ?? null;
}

async function uploadPhotoAsset(
  token: string,
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<PhotoUploadResult> {
  const contentType = photoContentType(file);
  const grant = await request<{
    key: string;
    uploadUrl: string;
    publicUrl: string;
    contentType?: string;
  }>(`/api/photo/photos/upload-url?contentType=${encodeURIComponent(contentType)}`, {
    method: 'POST',
    token,
  });
  if (!grant.uploadUrl || !grant.publicUrl || !grant.key) {
    throw new Error('The media service did not return an upload URL. Try again.');
  }
  await putToStorage(grant.uploadUrl, file, grant.contentType || contentType, onProgress);
  return { key: grant.key, publicUrl: grant.publicUrl };
}

export interface TorrentImportResult {
  videoKey: string;
  durationSeconds: number | null;
  contentPath: string;
  name: string;
}

// ---------- API ----------

export const api = {
  async login(username: string, password: string): Promise<Session> {
    try {
      const raw = await request<Raw>('/api/auth/login', {
        method: 'POST',
        body: { username: username.trim(), password },
        anonymous: true,
      });
      const session: Session = { token: text(raw.accessToken), user: toUser(raw) };
      if (!session.token) throw new Error('Login response did not include a token.');
      storeSession(session);
      return session;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 400) {
        throw new Error('Wrong username or password.');
      }
      throw cause;
    }
  },

  async register(input: { username: string; email: string; password: string }): Promise<Session> {
    try {
      const raw = await request<Raw>('/api/auth/register', {
        method: 'POST',
        body: { username: input.username.trim(), email: input.email.trim(), password: input.password },
        anonymous: true,
      });
      const session: Session = { token: text(raw.accessToken), user: toUser(raw) };
      if (!session.token) throw new Error('Registration did not return a token.');
      storeSession(session);
      return session;
    } catch (cause) {
      if (cause instanceof ApiError) {
        if (cause.status === 409) throw new Error('That username or email is already taken.');
        if (cause.status === 400) throw new Error('Check the form and try again.');
      }
      throw cause;
    }
  },

  async me(token: string, userId: number): Promise<User> {
    const raw = await request<Raw>(`/api/users/find?userId=${userId}`, { token });
    return toUser(raw);
  },

  async updateProfile(token: string, userId: number, patch: ProfilePatch): Promise<User> {
    const raw = await request<Raw>(`/api/users/${userId}`, { method: 'PUT', token, body: patch });
    return toUser(raw);
  },

  async getLibrary(token?: string | null): Promise<LibraryData> {
    const [tracks, collections, bands, genres, musicians] = await Promise.all([
      fetchAll('/api/tracks', toTrack, token),
      fetchAll('/api/collections', toCollection, token),
      fetchAll('/api/bands', toBand, token),
      fetchAll('/api/genres', toGenre, token),
      fetchAll('/api/musicians', toMusician, token),
    ]);
    return { tracks, collections, bands, genres, musicians };
  },

  async logout(): Promise<void> {
    clearSession();
  },

  // ---------- Video: movies ----------

  async getMovies(token: string): Promise<Movie[]> {
    return fetchAll('/api/video/movies', toMovie, token);
  },

  async getMovie(token: string, id: number): Promise<Movie> {
    return toMovie(await request<Raw>(`/api/video/movies/${id}`, { token }));
  },

  async createMovie(token: string, draft: MovieDraft): Promise<Movie> {
    const title = draft.title.trim();
    if (!title) throw new Error('A film needs a title.');
    const body: Raw = { title };
    const description = draft.description.trim();
    if (description) body.description = description;
    if (draft.releaseYear) body.releaseYear = draft.releaseYear;
    if (draft.posterUrl.trim()) body.posterUrl = draft.posterUrl.trim();
    if (draft.backdropUrl.trim()) body.backdropUrl = draft.backdropUrl.trim();
    return toMovie(await request<Raw>('/api/video/movies', { method: 'POST', token, body }));
  },

  async updateMovie(token: string, id: number, draft: MovieDraft): Promise<Movie> {
    const title = draft.title.trim();
    if (!title) throw new Error('A film needs a title.');
    const body: Raw = {
      title,
      description: draft.description.trim(),
      posterUrl: draft.posterUrl.trim(),
      backdropUrl: draft.backdropUrl.trim(),
    };
    if (draft.releaseYear) body.releaseYear = draft.releaseYear;
    return toMovie(await request<Raw>(`/api/video/movies/${id}`, { method: 'PUT', token, body }));
  },

  async deleteMovie(token: string, id: number): Promise<void> {
    await request(`/api/video/movies/${id}`, { method: 'DELETE', token });
  },

  async attachMovieMedia(
    token: string,
    id: number,
    options: {
      file?: File | null;
      subtitleText?: string | null;
      removeSubtitles?: boolean;
      videoKey?: string | null;
      onProgress?: (fraction: number) => void;
    },
  ): Promise<void> {
    const { file, subtitleText = null, removeSubtitles, videoKey = null, onProgress } = options;
    let nextVideoKey = videoKey;
    let nextSubtitleKey: string | null | undefined;

    if (file) {
      const uploaded = await uploadVideoPair(token, '/api/video/movies', id, file, subtitleText, onProgress);
      nextVideoKey = uploaded.videoKey;
      nextSubtitleKey = uploaded.subtitleKey;
    } else if (subtitleText !== null) {
      nextSubtitleKey = await uploadSubtitlesOnly(token, '/api/video/movies', id, subtitleText);
    } else if (removeSubtitles) {
      nextSubtitleKey = null;
    } else if (!nextVideoKey) {
      return;
    }

    if (!nextVideoKey) {
      throw new Error('This film has no video yet; upload a video file first.');
    }
    const body: Raw = { videoKey: nextVideoKey };
    if (nextSubtitleKey !== undefined) body.subtitleKey = nextSubtitleKey;
    await request(`/api/video/movies/${id}/media`, {
      method: 'PUT',
      token,
      body,
      timeoutMs: SLOW_TIMEOUT,
    });
  },

  async getMovieStream(token: string, id: number): Promise<VideoStreamUrls> {
    return toVideoStream(await request<Raw>(`/api/video/movies/${id}/stream-url`, { token }));
  },

  async getMovieHlsStatus(token: string, id: number): Promise<HlsState | null> {
    const raw = await request<Raw | string>(`/api/video/movies/${id}/hls-status`, { token });
    return typeof raw === 'string' ? toHlsState(raw) : toHlsState(raw?.hlsStatus ?? raw?.hlsState ?? raw?.status);
  },

  async makeMoviePoster(token: string, id: number): Promise<Movie> {
    return toMovie(
      await request<Raw>(`/api/video/movies/${id}/poster`, {
        method: 'POST',
        token,
        timeoutMs: SLOW_TIMEOUT,
      }),
    );
  },

  // ---------- Video: series, seasons, episodes ----------

  async getSeriesList(token: string): Promise<Series[]> {
    return fetchAll('/api/video/series', toSeries, token);
  },

  async getSeries(token: string, id: number): Promise<Series> {
    return toSeries(await request<Raw>(`/api/video/series/${id}`, { token }));
  },

  async createSeries(token: string, draft: SeriesDraft): Promise<Series> {
    const title = draft.title.trim();
    if (!title) throw new Error('A series needs a title.');
    const body: Raw = { title };
    const description = draft.description.trim();
    if (description) body.description = description;
    if (draft.startYear) body.startYear = draft.startYear;
    if (draft.endYear) body.endYear = draft.endYear;
    if (draft.posterUrl.trim()) body.posterUrl = draft.posterUrl.trim();
    if (draft.backdropUrl.trim()) body.backdropUrl = draft.backdropUrl.trim();
    return toSeries(await request<Raw>('/api/video/series', { method: 'POST', token, body }));
  },

  async updateSeries(token: string, id: number, draft: SeriesDraft): Promise<Series> {
    const title = draft.title.trim();
    if (!title) throw new Error('A series needs a title.');
    const body: Raw = {
      title,
      description: draft.description.trim(),
      posterUrl: draft.posterUrl.trim(),
      backdropUrl: draft.backdropUrl.trim(),
    };
    if (draft.startYear) body.startYear = draft.startYear;
    if (draft.endYear) body.endYear = draft.endYear;
    return toSeries(await request<Raw>(`/api/video/series/${id}`, { method: 'PUT', token, body }));
  },

  async deleteSeries(token: string, id: number): Promise<void> {
    await request(`/api/video/series/${id}`, { method: 'DELETE', token });
  },

  async getSeasons(token: string, seriesId: number): Promise<Season[]> {
    return fetchAll('/api/video/seasons', toSeason, token, { seriesId: String(seriesId) });
  },

  async createSeason(token: string, draft: SeasonDraft): Promise<Season> {
    const body: Raw = { seriesId: draft.seriesId, number: draft.number };
    if (draft.title.trim()) body.title = draft.title.trim();
    if (draft.posterUrl.trim()) body.posterUrl = draft.posterUrl.trim();
    return toSeason(await request<Raw>('/api/video/seasons', { method: 'POST', token, body }));
  },

  async updateSeason(
    token: string,
    id: number,
    patch: { number?: number; title?: string; posterUrl?: string },
  ): Promise<Season> {
    return toSeason(await request<Raw>(`/api/video/seasons/${id}`, { method: 'PUT', token, body: patch }));
  },

  async deleteSeason(token: string, id: number): Promise<void> {
    await request(`/api/video/seasons/${id}`, { method: 'DELETE', token });
  },

  async getEpisodes(
    token: string,
    filters: { seriesId?: number; seasonId?: number } = {},
  ): Promise<Episode[]> {
    return fetchAll('/api/video/episodes', toEpisode, token, {
      seriesId: filters.seriesId === undefined ? undefined : String(filters.seriesId),
      seasonId: filters.seasonId === undefined ? undefined : String(filters.seasonId),
    });
  },

  async getEpisode(token: string, id: number): Promise<Episode> {
    return toEpisode(await request<Raw>(`/api/video/episodes/${id}`, { token }));
  },

  async createEpisode(token: string, draft: EpisodeDraft): Promise<Episode> {
    const title = draft.title.trim();
    if (!title) throw new Error('An episode needs a title.');
    const body: Raw = {
      seasonId: draft.seasonId,
      number: draft.number,
      title,
    };
    if (draft.description.trim()) body.description = draft.description.trim();
    return toEpisode(await request<Raw>('/api/video/episodes', { method: 'POST', token, body }));
  },

  async updateEpisode(
    token: string,
    id: number,
    patch: { seasonId?: number; number?: number; title?: string; description?: string },
  ): Promise<Episode> {
    return toEpisode(
      await request<Raw>(`/api/video/episodes/${id}`, { method: 'PUT', token, body: patch }),
    );
  },

  async deleteEpisode(token: string, id: number): Promise<void> {
    await request(`/api/video/episodes/${id}`, { method: 'DELETE', token });
  },

  async attachEpisodeMedia(
    token: string,
    id: number,
    options: {
      file?: File | null;
      subtitleText?: string | null;
      removeSubtitles?: boolean;
      videoKey?: string | null;
      onProgress?: (fraction: number) => void;
    },
  ): Promise<void> {
    const { file, subtitleText = null, removeSubtitles, videoKey = null, onProgress } = options;
    let nextVideoKey = videoKey;
    let nextSubtitleKey: string | null | undefined;

    if (file) {
      const uploaded = await uploadVideoPair(token, '/api/video/episodes', id, file, subtitleText, onProgress);
      nextVideoKey = uploaded.videoKey;
      nextSubtitleKey = uploaded.subtitleKey;
    } else if (subtitleText !== null) {
      nextSubtitleKey = await uploadSubtitlesOnly(token, '/api/video/episodes', id, subtitleText);
    } else if (removeSubtitles) {
      nextSubtitleKey = null;
    } else if (!nextVideoKey) {
      return;
    }

    if (!nextVideoKey) {
      throw new Error('This episode has no video yet; upload a video file first.');
    }
    const body: Raw = { videoKey: nextVideoKey };
    if (nextSubtitleKey !== undefined) body.subtitleKey = nextSubtitleKey;
    await request(`/api/video/episodes/${id}/media`, {
      method: 'PUT',
      token,
      body,
      timeoutMs: SLOW_TIMEOUT,
    });
  },

  async getEpisodeStream(token: string, id: number): Promise<VideoStreamUrls> {
    return toVideoStream(await request<Raw>(`/api/video/episodes/${id}/stream-url`, { token }));
  },

  async getEpisodeHlsStatus(token: string, id: number): Promise<HlsState | null> {
    const raw = await request<Raw | string>(`/api/video/episodes/${id}/hls-status`, { token });
    return typeof raw === 'string' ? toHlsState(raw) : toHlsState(raw?.hlsStatus ?? raw?.hlsState ?? raw?.status);
  },

  // ---------- Video: voiceovers ----------

  async getVoiceovers(
    token: string,
    target: { movieId?: number; episodeId?: number },
  ): Promise<Voiceover[]> {
    if (!target.movieId && !target.episodeId) return [];
    const query = target.movieId ? `movieId=${target.movieId}` : `episodeId=${target.episodeId}`;
    const raw = await request<Raw[] | { content?: Raw[] }>(`/api/video/voiceovers?${query}`, {
      token,
    });
    const list = Array.isArray(raw) ? raw : Array.isArray(raw.content) ? raw.content : [];
    return list.map((entry) => toVoiceover(entry as Raw));
  },

  async createVoiceover(token: string, draft: VoiceoverDraft): Promise<Voiceover> {
    const name = draft.name.trim();
    if (!name) throw new Error('A voiceover needs a name.');
    const body: Raw = { name };
    if (draft.movieId) body.movieId = draft.movieId;
    if (draft.episodeId) body.episodeId = draft.episodeId;
    if (draft.language.trim()) body.language = draft.language.trim();
    return toVoiceover(await request<Raw>('/api/video/voiceovers', { method: 'POST', token, body }));
  },

  async updateVoiceover(
    token: string,
    id: number,
    patch: { name?: string; language?: string },
  ): Promise<Voiceover> {
    return toVoiceover(
      await request<Raw>(`/api/video/voiceovers/${id}`, { method: 'PUT', token, body: patch }),
    );
  },

  async deleteVoiceover(token: string, id: number): Promise<void> {
    await request(`/api/video/voiceovers/${id}`, { method: 'DELETE', token });
  },

  async attachVoiceoverMedia(
    token: string,
    id: number,
    options: {
      file: File;
      subtitleText?: string | null;
      onProgress?: (fraction: number) => void;
    },
  ): Promise<void> {
    const { file, subtitleText = null, onProgress } = options;
    const contentType = file.type.startsWith('audio/') ? audioContentType(file) : videoContentType(file);
    const grant = await request<VideoUploadGrant>(
      `/api/video/voiceovers/${id}/upload-url?contentType=${encodeURIComponent(contentType)}&withSubtitles=${subtitleText !== null}`,
      { method: 'POST', token },
    );
    const uploadUrl = grant.videoUploadUrl || grant.uploadUrl;
    const key = grant.videoKey || grant.key;
    if (!uploadUrl || !key) {
      throw new Error('The media service did not return an upload URL. Try again.');
    }
    await putToStorage(uploadUrl, file, grant.videoContentType || grant.contentType || contentType, onProgress);

    let subtitleKey: string | null = null;
    if (subtitleText !== null) {
      if (!grant.subtitlesUploadUrl) {
        throw new Error('The media service did not return a subtitles upload URL.');
      }
      await putToStorage(grant.subtitlesUploadUrl, subtitleText, 'text/vtt');
      subtitleKey = grant.subtitlesKey ?? null;
    }

    const mediaType = grant.mediaType ?? (contentType.startsWith('audio/') ? 'AUDIO' : 'VIDEO');
    const body: Raw = mediaType === 'AUDIO' ? { audioKey: key } : { videoKey: key };
    if (subtitleText !== null) body.subtitleKey = subtitleKey;
    await request(`/api/video/voiceovers/${id}/media`, {
      method: 'PUT',
      token,
      body,
      timeoutMs: SLOW_TIMEOUT,
    });
  },

  async getVoiceoverStream(token: string, id: number): Promise<VideoStreamUrls> {
    return toVideoStream(await request<Raw>(`/api/video/voiceovers/${id}/stream-url`, { token }));
  },

  // ---------- Video: standalone subtitle tracks ----------

  async getSubtitles(
    token: string,
    target: { movieId?: number; episodeId?: number },
  ): Promise<Subtitle[]> {
    if (!target.movieId && !target.episodeId) return [];
    const query = target.movieId ? `movieId=${target.movieId}` : `episodeId=${target.episodeId}`;
    const raw = await request<Raw[] | { content?: Raw[] }>(`/api/video/subtitles?${query}`, {
      token,
    });
    const list = Array.isArray(raw) ? raw : Array.isArray(raw.content) ? raw.content : [];
    return list.map((entry) => toSubtitle(entry as Raw));
  },

  async createSubtitle(
    token: string,
    target: { movieId?: number; episodeId?: number },
    draft: SubtitleDraft,
  ): Promise<Subtitle> {
    const name = draft.name.trim();
    if (!name) throw new Error('A subtitle track needs a name.');
    const body: Raw = { name };
    if (target.movieId) body.movieId = target.movieId;
    if (target.episodeId) body.episodeId = target.episodeId;
    if (draft.language.trim()) body.language = draft.language.trim();
    return toSubtitle(
      await request<Raw>('/api/video/subtitles', { method: 'POST', token, body }),
    );
  },

  async uploadSubtitleFile(token: string, id: number, vtt: string): Promise<void> {
    const grant = await request<{
      key?: string;
      subtitleKey?: string;
      uploadUrl?: string;
      subtitleUploadUrl?: string;
      contentType?: string;
    }>(`/api/video/subtitles/${id}/upload-url`, { method: 'POST', token });
    const uploadUrl = grant.subtitleUploadUrl || grant.uploadUrl;
    const subtitleKey = grant.subtitleKey || grant.key;
    if (!uploadUrl || !subtitleKey) {
      throw new Error('The media service did not return a subtitles upload URL.');
    }
    await putToStorage(uploadUrl, vtt, 'text/vtt');
    await request(`/api/video/subtitles/${id}/media`, {
      method: 'PUT',
      token,
      body: { subtitleKey },
    });
  },

  async deleteSubtitle(token: string, id: number): Promise<void> {
    await request(`/api/video/subtitles/${id}`, { method: 'DELETE', token });
  },

  // ---------- Downloads (qBittorrent proxy) ----------

  async getDownloads(token: string, filter = 'all'): Promise<Torrent[]> {
    const raw = await request<Raw[]>(`/api/downloads?filter=${encodeURIComponent(filter)}`, {
      token,
    });
    return Array.isArray(raw) ? raw.map((entry) => toTorrent(entry as Raw)) : [];
  },

  async addMagnet(token: string, options: { magnet: string; paused?: boolean }): Promise<void> {
    const magnet = options.magnet.trim();
    if (!magnet.startsWith('magnet:')) throw new Error('Enter a valid magnet link.');
    const body: Raw = { magnet };
    if (options.paused) body.paused = true;
    await request('/api/downloads', {
      method: 'POST',
      token,
      body,
      timeoutMs: SLOW_TIMEOUT,
    });
  },

  async addTorrentFile(
    token: string,
    file: File,
    options: { paused?: boolean } = {},
  ): Promise<void> {
    const form = new FormData();
    form.append('file', file, file.name);
    if (options.paused) form.append('paused', 'true');
    await request('/api/downloads', {
      method: 'POST',
      token,
      form,
      timeoutMs: SLOW_TIMEOUT,
    });
  },

  /**
   * Copies a finished torrent into S3 and returns the key to attach with the usual
   * movie/episode media flow. Can take minutes for large releases.
   */
  async importDownload(token: string, hash: string): Promise<TorrentImportResult> {
    const raw = await request<Raw>(`/api/downloads/${encodeURIComponent(hash)}/import`, {
      method: 'POST',
      token,
      timeoutMs: 15 * 60_000,
    });
    const videoKey = text(raw.videoKey);
    if (!videoKey) throw new Error('The server did not return a video key.');
    const duration = Number(raw.durationSeconds);
    return {
      videoKey,
      durationSeconds: Number.isFinite(duration) && duration > 0 ? duration : null,
      contentPath: optionalText(raw.contentPath) ?? '',
      name: optionalText(raw.name) ?? '',
    };
  },

  async pauseDownload(token: string, hash: string): Promise<void> {
    await request(`/api/downloads/${encodeURIComponent(hash)}/pause`, { method: 'POST', token });
  },

  async resumeDownload(token: string, hash: string): Promise<void> {
    await request(`/api/downloads/${encodeURIComponent(hash)}/resume`, { method: 'POST', token });
  },

  async deleteDownload(token: string, hash: string, deleteFiles: boolean): Promise<void> {
    await request(
      `/api/downloads/${encodeURIComponent(hash)}?deleteFiles=${deleteFiles ? 'true' : 'false'}`,
      { method: 'DELETE', token, timeoutMs: SLOW_TIMEOUT },
    );
  },

  // ---------- Video: ratings ----------

  async getRating(token: string, target: RatingTarget, id: number): Promise<Rating> {
    const base = target === 'movie' ? '/api/video/movies' : '/api/video/episodes';
    return toRating(await request<Raw>(`${base}/${id}/rating`, { token }));
  },

  async rate(token: string, target: RatingTarget, id: number, score: number): Promise<Rating> {
    if (!Number.isInteger(score) || score < 1 || score > 10) {
      throw new Error('Pick a score between 1 and 10.');
    }
    const base = target === 'movie' ? '/api/video/movies' : '/api/video/episodes';
    return toRating(await request<Raw>(`${base}/${id}/rating`, { method: 'PUT', token, body: { score } }));
  },

  // ---------- Photo: albums ----------

  async getPhotoAlbums(token: string): Promise<PhotoAlbum[]> {
    return fetchAll('/api/photo/albums', toPhotoAlbum, token);
  },

  async getPhotoAlbum(token: string, id: number): Promise<PhotoAlbum> {
    return toPhotoAlbum(await request<Raw>(`/api/photo/albums/${id}`, { token }));
  },

  async createPhotoAlbum(token: string, draft: PhotoAlbumDraft): Promise<PhotoAlbum> {
    const title = draft.title.trim();
    if (!title) throw new Error('An album needs a title.');
    const body: Raw = { title };
    if (draft.description.trim()) body.description = draft.description.trim();
    if (draft.coverUrl.trim()) body.coverUrl = draft.coverUrl.trim();
    return toPhotoAlbum(await request<Raw>('/api/photo/albums', { method: 'POST', token, body }));
  },

  async updatePhotoAlbum(token: string, id: number, draft: PhotoAlbumDraft): Promise<PhotoAlbum> {
    const title = draft.title.trim();
    if (!title) throw new Error('An album needs a title.');
    return toPhotoAlbum(
      await request<Raw>(`/api/photo/albums/${id}`, {
        method: 'PUT',
        token,
        body: {
          title,
          description: draft.description.trim(),
          coverUrl: draft.coverUrl.trim(),
        },
      }),
    );
  },

  async deletePhotoAlbum(token: string, id: number): Promise<void> {
    await request(`/api/photo/albums/${id}`, { method: 'DELETE', token });
  },

  // ---------- Photo: photos ----------

  async getPhotos(token: string, albumId?: number): Promise<Photo[]> {
    return fetchAll('/api/photo/photos', toPhoto, token, {
      albumId: albumId === undefined ? undefined : String(albumId),
    });
  },

  async getPhoto(token: string, id: number): Promise<Photo> {
    return toPhoto(await request<Raw>(`/api/photo/photos/${id}`, { token }));
  },

  uploadPhotoAsset,

  async createPhoto(token: string, draft: PhotoDraft): Promise<Photo> {
    const body: Raw = {
      title: draft.title.trim(),
      imageKey: draft.imageKey,
      imageUrl: draft.imageUrl,
    };
    if (draft.albumId !== null) body.albumId = draft.albumId;
    if (draft.description.trim()) body.description = draft.description.trim();
    if (draft.width) body.width = draft.width;
    if (draft.height) body.height = draft.height;
    if (draft.takenAt) body.takenAt = draft.takenAt;
    return toPhoto(
      await request<Raw>('/api/photo/photos', {
        method: 'POST',
        token,
        body,
        timeoutMs: SLOW_TIMEOUT,
      }),
    );
  },

  async updatePhoto(
    token: string,
    id: number,
    patch: {
      albumId?: number | null;
      title?: string;
      description?: string;
      takenAt?: string;
      imageKey?: string;
      imageUrl?: string;
      width?: number;
      height?: number;
    },
  ): Promise<Photo> {
    return toPhoto(
      await request<Raw>(`/api/photo/photos/${id}`, { method: 'PUT', token, body: patch }),
    );
  },

  async deletePhoto(token: string, id: number): Promise<void> {
    await request(`/api/photo/photos/${id}`, { method: 'DELETE', token });
  },

  async rebuildPhotoThumbnail(token: string, id: number): Promise<void> {
    await request(`/api/photo/photos/${id}/thumbnail`, {
      method: 'POST',
      token,
      timeoutMs: SLOW_TIMEOUT,
    });
  },

  async transcribe(
    token: string,
    file: File,
    options: {
      language?: string;
      durationSeconds?: number | null;
      onProgress?: (fraction: number) => void;
      signal?: AbortSignal;
    } = {},
  ): Promise<AsrResult> {
    const form = new FormData();
    form.append('file', file, file.name);
    if (options.language) form.append('language', options.language);
    if (options.durationSeconds && options.durationSeconds > 0) {
      form.append('duration', String(options.durationSeconds));
    }

    const created = await request<Raw>('/api/asr/jobs', {
      method: 'POST',
      form,
      token,
      timeoutMs: ASR_UPLOAD_TIMEOUT,
    });
    const jobId = text(created.jobId);
    if (!jobId) throw new Error('The ASR service did not return a job id.');

    const poll = () => request<Raw>(`/api/asr/jobs/${encodeURIComponent(jobId)}`, { token });
    const cancel = () =>
      request(`/api/asr/jobs/${encodeURIComponent(jobId)}`, { method: 'DELETE', token }).catch(
        () => undefined,
      );

    const deadline = Date.now() + ASR_JOB_TIMEOUT;
    for (;;) {
      if (options.signal?.aborted) {
        await cancel();
        throw new Error('Transcription cancelled.');
      }

      const current = await poll();
      const status = text(current.status);
      const progress = Number(current.progress);
      if (Number.isFinite(progress)) {
        options.onProgress?.(Math.min(0.99, Math.max(0, progress)));
      }

      if (status === 'DONE') {
        const vtt = optionalText(current.vtt);
        if (!vtt) throw new Error('The ASR service returned no subtitles.');
        options.onProgress?.(1);
        return {
          vtt,
          lrc: optionalText(current.lrc),
          text: optionalText(current.text),
          language: optionalText(current.language),
        };
      }
      if (status === 'FAILED') throw new Error(optionalText(current.error) ?? 'Transcription failed.');
      if (status === 'CANCELLED') throw new Error('Transcription cancelled.');

      if (Date.now() > deadline) {
        await cancel();
        throw new Error('Transcription took too long and was abandoned.');
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  },

  async saveTrack(token: string, draft: TrackDraft, id?: number): Promise<number> {
    const title = draft.title.trim();
    if (!title) throw new Error('A track needs a title.');
    if (!draft.bandIds.length) throw new Error('Assign the track to an artist.');
    if (!draft.collectionId) throw new Error('Assign the track to a release.');

    const body = {
      title,
      bandIds: draft.bandIds,
      genreIds: draft.genreIds,
      collectionIds: draft.collectionId ? [draft.collectionId] : [],
    };

    let subtitleText: string | null = null;
    if (draft.subtitleText !== undefined) {
      subtitleText = draft.subtitleText;
      if (subtitleText !== null && !subtitleText.trimStart().startsWith('WEBVTT')) {
        throw new Error('Subtitles must be WebVTT text.');
      }
    } else if (draft.subtitleFile) {
      subtitleText = await draft.subtitleFile.text();
      if (!subtitleText.trimStart().startsWith('WEBVTT')) {
        throw new Error('Subtitles must be a WebVTT (.vtt) file.');
      }
    }
    const duration =
      draft.durationSeconds && draft.durationSeconds > 0 ? Math.round(draft.durationSeconds) : undefined;

    if (id) {
      const mediaChanged = Boolean(draft.audioFile) || subtitleText !== null || Boolean(draft.removeSubtitles);
      if (mediaChanged) {
        let audioKey = draft.trackPathId ?? '';
        let subtitleKey: string | null = draft.subtitlePathId ?? null;

        if (draft.audioFile || subtitleText !== null) {
          const contentType = draft.audioFile ? mediaContentType(draft.audioFile) : 'audio/mpeg';
          const uploads = await request<UploadUrls>(
            `/api/tracks/${id}/upload-url?contentType=${encodeURIComponent(contentType)}&withSubtitles=${subtitleText !== null}`,
            { method: 'POST', token },
          );
          if (draft.audioFile) {
            if (!uploads.audioUploadUrl) {
              throw new Error('The media service did not return upload URLs. Try again.');
            }
            await putToStorage(
              uploads.audioUploadUrl,
              draft.audioFile,
              uploads.audioContentType,
              draft.onProgress,
            );
            audioKey = uploads.audioKey;
          }
          if (subtitleText !== null) {
            if (!uploads.subtitlesUploadUrl) {
              throw new Error('The media service did not return upload URLs. Try again.');
            }
            await putToStorage(uploads.subtitlesUploadUrl, subtitleText, 'text/vtt');
            subtitleKey = uploads.subtitlesKey;
          }
        }
        if (draft.removeSubtitles) subtitleKey = null;

        if (!audioKey) {
          throw new Error('This track has no media yet; attach an audio or video file first.');
        }
        await request(`/api/tracks/${id}/media`, {
          method: 'PUT',
          token,
          body: { audioKey, subtitleKey, ...(duration ? { duration } : {}) },
        });
      }
      await request(`/api/tracks/${id}`, { method: 'PUT', token, body });
      return id;
    }

    if (!draft.audioFile) {
      throw new Error('Attach an audio or video file before saving a new track.');
    }

    const created = await request<Raw>('/api/tracks', { method: 'POST', token, body });
    const trackId = Number(created.id);
    if (!Number.isFinite(trackId)) throw new Error('The server did not return the new track id.');

    try {
      const contentType = mediaContentType(draft.audioFile);
      const uploads = await request<UploadUrls>(
        `/api/tracks/${trackId}/upload-url?contentType=${encodeURIComponent(contentType)}&withSubtitles=${subtitleText !== null}`,
        { method: 'POST', token },
      );
      if (!uploads.audioUploadUrl) {
        throw new Error('The media service did not return upload URLs. Try again.');
      }
      await putToStorage(
        uploads.audioUploadUrl,
        draft.audioFile,
        uploads.audioContentType,
        draft.onProgress,
      );
      let subtitleKey: string | null = null;
      if (subtitleText !== null) {
        if (!uploads.subtitlesUploadUrl) {
          throw new Error('The media service did not return upload URLs. Try again.');
        }
        await putToStorage(uploads.subtitlesUploadUrl, subtitleText, 'text/vtt');
        subtitleKey = uploads.subtitlesKey;
      }
      await request(`/api/tracks/${trackId}/media`, {
        method: 'PUT',
        token,
        body: { audioKey: uploads.audioKey, subtitleKey, ...(duration ? { duration } : {}) },
      });
    } catch (cause) {
      await request(`/api/tracks/${trackId}`, { method: 'DELETE', token }).catch(() => undefined);
      throw cause;
    }
    return trackId;
  },

  async saveCollection(token: string, draft: CollectionDraft, id?: number): Promise<number> {
    const title = draft.title.trim();
    if (!title) throw new Error('A release needs a title.');
    const body = {
      title,
      description: draft.description.trim(),
      imageUrl: draft.imageUrl.trim(),
      collectionType: draft.collectionType,
      trackIds: draft.trackIds,
    };
    const raw = id
      ? await request<Raw>(`/api/collections/${id}`, { method: 'PUT', token, body })
      : await request<Raw>('/api/collections', { method: 'POST', token, body });
    const savedId = Number(raw.id ?? id);
    if (!Number.isFinite(savedId)) throw new Error('The server did not return the release id.');
    return savedId;
  },

  async saveBand(token: string, draft: BandDraft, id?: number): Promise<number> {
    const name = draft.name.trim();
    if (!name) throw new Error('An artist needs a name.');
    const body = {
      name,
      description: draft.description.trim(),
      geo: draft.geo.trim(),
      imageUrl: draft.imageUrl.trim(),
      genreIds: draft.genreIds,
      musicianIds: draft.musicianIds,
    };
    const raw = id
      ? await request<Raw>(`/api/bands/${id}`, { method: 'PUT', token, body })
      : await request<Raw>('/api/bands', { method: 'POST', token, body });
    const savedId = Number(raw.id ?? id);
    if (!Number.isFinite(savedId)) throw new Error('The server did not return the artist id.');
    return savedId;
  },

  async saveGenre(token: string, draft: GenreDraft, id?: number): Promise<number> {
    const title = draft.title.trim();
    if (!title) throw new Error('A genre needs a title.');
    const body = { title, description: draft.description.trim() };
    const raw = id
      ? await request<Raw>(`/api/genres/${id}`, { method: 'PUT', token, body })
      : await request<Raw>('/api/genres', { method: 'POST', token, body });
    const savedId = Number(raw.id ?? id);
    if (!Number.isFinite(savedId)) throw new Error('The server did not return the genre id.');
    return savedId;
  },

  async saveMusician(token: string, draft: MusicianDraft, id?: number): Promise<void> {
    const name = draft.name.trim();
    if (!name) throw new Error('A musician needs a name.');
    const birthDate = draft.birthDate.trim();
    if (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      throw new Error('Birth date must be formatted as YYYY-MM-DD.');
    }
    const body: Record<string, unknown> = { name, imageUrl: draft.imageUrl.trim() };
    if (birthDate) body.birthDate = birthDate;
    if (id) {
      await request(`/api/musicians/${id}`, { method: 'PUT', token, body });
    } else {
      await request('/api/musicians', { method: 'POST', token, body });
    }
  },

  async deleteTrack(token: string, id: number): Promise<void> {
    await request(`/api/tracks/${id}`, { method: 'DELETE', token });
  },

  async deleteCollection(token: string, id: number): Promise<void> {
    await request(`/api/collections/${id}`, { method: 'DELETE', token });
  },

  /** Starts background packing of the release into a tagged ZIP archive. */
  async startReleaseExport(token: string, id: number): Promise<ReleaseExportState> {
    const raw = await request<Raw>(`/api/collections/${id}/export`, {
      method: 'POST',
      token,
      timeoutMs: SLOW_TIMEOUT,
    });
    return toReleaseExport(raw);
  },

  /** Polls the archive state; archiveUrl is a presigned S3 link once READY. */
  async getReleaseExport(token: string, id: number): Promise<ReleaseExportState> {
    const raw = await request<Raw>(`/api/collections/${id}/export`, { token });
    return toReleaseExport(raw);
  },

  async deleteBand(token: string, id: number): Promise<void> {
    await request(`/api/bands/${id}`, { method: 'DELETE', token });
  },

  async deleteGenre(token: string, id: number): Promise<void> {
    await request(`/api/genres/${id}`, { method: 'DELETE', token });
  },

  async deleteMusician(token: string, id: number): Promise<void> {
    await request(`/api/musicians/${id}`, { method: 'DELETE', token });
  },

  async getStreamUrl(token: string, trackId: number): Promise<StreamUrls> {
    return request<StreamUrls>(`/api/tracks/${trackId}/stream-url`, { token });
  },

  async uploadPhoto(
    token: string,
    file: File,
    preset: ImagePreset = 'cover',
    onProgress?: (fraction: number) => void,
  ): Promise<string> {
    const contentType = photoContentType(file);
    const grant = await request<{
      key: string;
      uploadUrl: string;
      publicUrl: string;
      contentType?: string;
    }>(`/api/media/photos/upload-url?contentType=${encodeURIComponent(contentType)}`, {
      method: 'POST',
      token,
    });
    if (!grant.uploadUrl || !grant.publicUrl || !grant.key) {
      throw new Error('The media service did not return an upload URL. Try again.');
    }
    await putToStorage(grant.uploadUrl, file, grant.contentType || contentType, onProgress);
    try {
      const processed = await request<{ publicUrl?: string; url?: string }>(
        `/api/media/images/process?key=${encodeURIComponent(grant.key)}&preset=${preset}&deleteSource=true`,
        { method: 'POST', token, timeoutMs: SLOW_TIMEOUT },
      );
      return processed.publicUrl || processed.url || grant.publicUrl;
    } catch {
      // keep the upload usable if the backend cannot decode it (e.g. exotic formats)
      return grant.publicUrl;
    }
  },

  async getPlaylists(token: string): Promise<Playlist[]> {
    const playlists = await fetchAll('/api/me/playlists', toPlaylist, token);
    return playlists.sort((first, second) =>
      first.isDefault === second.isDefault
        ? first.createdAt.localeCompare(second.createdAt)
        : Number(second.isDefault) - Number(first.isDefault),
    );
  },

  async getPlaylist(token: string, id: number): Promise<Playlist> {
    return toPlaylist(await request<Raw>(`/api/me/playlists/${id}`, { token }));
  },

  async createPlaylist(token: string, draft: PlaylistDraft): Promise<Playlist> {
    const title = draft.title.trim();
    if (!title) throw new Error('Give the playlist a name.');
    const imageUrl = draft.imageUrl?.trim();
    const raw = await request<Raw>('/api/me/playlists', {
      method: 'POST',
      token,
      body: { title, description: draft.description.trim(), ...(imageUrl ? { imageUrl } : {}) },
    });
    return toPlaylist(raw);
  },

  async updatePlaylist(token: string, id: number, patch: PlaylistPatch): Promise<Playlist> {
    if (patch.title !== undefined && !patch.title.trim()) throw new Error('Give the playlist a name.');
    const raw = await request<Raw>(`/api/me/playlists/${id}`, { method: 'PUT', token, body: patch });
    return toPlaylist(raw);
  },

  async deletePlaylist(token: string, id: number): Promise<void> {
    await request(`/api/me/playlists/${id}`, { method: 'DELETE', token });
  },

  async addTrackToPlaylist(
    token: string,
    id: number,
    trackId: number,
    position?: number,
  ): Promise<Playlist> {
    const raw = await request<Raw>(`/api/me/playlists/${id}/tracks`, {
      method: 'POST',
      token,
      body: position === undefined ? { trackId } : { trackId, position },
    });
    return toPlaylist(raw);
  },

  async removeTrackFromPlaylist(token: string, id: number, trackId: number): Promise<Playlist> {
    const raw = await request<Raw>(`/api/me/playlists/${id}/tracks/${trackId}`, {
      method: 'DELETE',
      token,
    });
    return toPlaylist(raw);
  },

  async moveTrackInPlaylist(
    token: string,
    id: number,
    trackId: number,
    position: number,
  ): Promise<Playlist> {
    const raw = await request<Raw>(`/api/me/playlists/${id}/tracks/${trackId}`, {
      method: 'PATCH',
      token,
      body: { position },
    });
    return toPlaylist(raw);
  },

  async getLikes(token: string): Promise<Playlist> {
    return toPlaylist(await request<Raw>('/api/me/likes', { token }));
  },

  async likeTrack(token: string, trackId: number): Promise<Playlist> {
    return toPlaylist(await request<Raw>(`/api/me/likes/${trackId}`, { method: 'PUT', token }));
  },

  async unlikeTrack(token: string, trackId: number): Promise<Playlist> {
    return toPlaylist(await request<Raw>(`/api/me/likes/${trackId}`, { method: 'DELETE', token }));
  },

  async getPlaybackState(token: string): Promise<PlaybackState> {
    return toPlaybackState(await request<Raw>('/api/me/playback-state', { token }));
  },

  async savePlaybackState(token: string, patch: PlaybackPatch): Promise<PlaybackState> {
    return toPlaybackState(
      await request<Raw>('/api/me/playback-state', { method: 'PUT', token, body: patch }),
    );
  },

  savePlaybackStateBeacon(token: string, patch: PlaybackPatch): void {
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    try {
      void fetch(`${BASE_URL}/api/me/playback-state`, {
        method: 'PUT',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(patch),
      });
    } catch {
      // the tab is going away; nothing else to do
    }
  },

  async listUsers(
    token: string,
    filters: { usernameLike?: string; emailLike?: string } = {},
  ): Promise<User[]> {
    const users = await fetchAll('/api/users', toUser, token, {
      usernameLike: filters.usernameLike,
      emailLike: filters.emailLike,
    });
    return users.sort((first, second) => first.createdAt.localeCompare(second.createdAt));
  },

  async updateUser(token: string, id: number, draft: UserDraft): Promise<User> {
    const username = draft.username.trim();
    const email = draft.email.trim();
    if (!username) throw new Error('A username is required.');
    if (!email) throw new Error('An email is required.');
    const raw = await request<Raw>(`/api/users/${id}`, {
      method: 'PUT',
      token,
      body: { username, email, role: draft.role },
    });
    return toUser(raw);
  },
};
