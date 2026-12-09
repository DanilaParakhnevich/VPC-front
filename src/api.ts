import type {
  Band,
  Collection,
  CollectionType,
  Genre,
  LibraryData,
  Musician,
  PlaybackState,
  Playlist,
  RepeatMode,
  Role,
  Session,
  Track,
  User,
} from './types';

const BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://100.99.140.75:8080').replace(/\/$/, '');
const SESSION_KEY = 'vpc.session';
const REQUEST_TIMEOUT = 20_000;
export const UNAUTHORIZED_EVENT = 'vpc:unauthorized';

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

export interface TrackDraft {
  title: string;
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

interface StreamUrls {
  audioUrl: string;
  subtitlesUrl: string | null;
  expiresIn: number;
}

interface UploadUrls {
  audioKey: string;
  audioUploadUrl: string;
  audioContentType: string;
  subtitlesKey: string | null;
  subtitlesUploadUrl: string | null;
  expiresIn: number;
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
  token?: string | null;
  anonymous?: boolean;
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
  const { method = 'GET', body, token, anonymous = false } = options;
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
  }, REQUEST_TIMEOUT);
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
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
  const payload = (await response.json()) as T & Envelope;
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
  const supported = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (file.type === 'image/jpg') return 'image/jpeg';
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
    default:
      throw new Error('Images must be JPEG, PNG or WebP.');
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
    onProgress?: (fraction: number) => void,
  ): Promise<string> {
    const contentType = photoContentType(file);
    const grant = await request<{
      uploadUrl: string;
      publicUrl: string;
      contentType?: string;
    }>(`/api/media/photos/upload-url?contentType=${encodeURIComponent(contentType)}`, {
      method: 'POST',
      token,
    });
    if (!grant.uploadUrl || !grant.publicUrl) {
      throw new Error('The media service did not return an upload URL. Try again.');
    }
    await putToStorage(grant.uploadUrl, file, grant.contentType || contentType, onProgress);
    return grant.publicUrl;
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
