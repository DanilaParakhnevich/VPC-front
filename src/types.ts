export type Role = 'USER' | 'MODERATOR' | 'ADMIN';
export type CollectionType = 'ALBUM' | 'SINGLE_OR_EP' | 'DEMO_ALBUM';

export interface User {
  id: number;
  username: string;
  email: string;
  role: Role;
  avatarUrl: string | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface Genre {
  id: number;
  title: string;
  description: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Musician {
  id: number;
  name: string;
  birthDate: string | null;
  imageUrl: string | null;
  bandIds: number[];
}

export interface Band {
  id: number;
  name: string;
  description: string;
  geo: string | null;
  imageUrl: string | null;
  genreIds: number[];
  musicianIds: number[];
}

export interface Track {
  id: number;
  title: string;
  duration: number;
  bandIds: number[];
  genreIds: number[];
  collectionIds: number[];
  trackPathId: string | null;
  subtitlePathId: string | null;
}

export interface Collection {
  id: number;
  title: string;
  description: string;
  imageUrl: string | null;
  collectionType: CollectionType;
  trackIds: number[];
}

export interface LibraryData {
  tracks: Track[];
  bands: Band[];
  musicians: Musician[];
  genres: Genre[];
  collections: Collection[];
}

export interface Playlist {
  id: number;
  ownerId: number;
  title: string;
  description: string | null;
  imageUrl: string | null;
  isDefault: boolean;
  trackCount: number;
  trackIds: number[];
  createdAt: string;
  updatedAt?: string;
}

export type RepeatMode = 'OFF' | 'ONE' | 'ALL';

export interface PlaybackState {
  trackId: number | null;
  positionMs: number;
  queue: number[];
  queueIndex: number;
  repeatMode: RepeatMode;
  shuffle: boolean;
}

export interface Session {
  token: string;
  user: User;
}

export type RatingTarget = 'movie' | 'episode';

export interface Movie {
  id: number;
  title: string;
  description: string | null;
  releaseYear: number | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  videoKey: string | null;
  subtitleKey: string | null;
  durationSeconds: number | null;
  averageRating: number | null;
  ratingCount: number;
}

export interface SeasonSummary {
  id: number;
  number: number;
  title: string | null;
  posterUrl: string | null;
  episodeCount: number;
}

export interface Series {
  id: number;
  title: string;
  description: string | null;
  startYear: number | null;
  endYear: number | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  seasons: SeasonSummary[];
  episodeCount: number;
}

export interface Season {
  id: number;
  seriesId: number;
  number: number;
  title: string | null;
  posterUrl: string | null;
  episodeCount: number;
}

export interface Episode {
  id: number;
  seasonId: number;
  seriesId: number;
  number: number;
  title: string;
  description: string | null;
  videoKey: string | null;
  subtitleKey: string | null;
  durationSeconds: number | null;
  averageRating: number | null;
  ratingCount: number;
}

export interface Voiceover {
  id: number;
  movieId: number | null;
  episodeId: number | null;
  name: string;
  language: string | null;
  videoKey: string | null;
  audioKey: string | null;
  subtitleKey: string | null;
}

export type HlsState = 'NONE' | 'PROCESSING' | 'READY' | 'FAILED';

export interface SubtitleTrack {
  id: number;
  name: string;
  language: string | null;
  url: string;
}

export interface Subtitle {
  id: number;
  movieId: number | null;
  episodeId: number | null;
  name: string;
  language: string | null;
  subtitleKey: string | null;
}

export interface Torrent {
  hash: string;
  name: string;
  size: number;
  totalSize: number;
  progress: number;
  downloadSpeed: number;
  uploadSpeed: number;
  eta: number;
  state: string;
  category: string | null;
  savePath: string | null;
  contentPath: string | null;
  seeds: number;
  leechers: number;
  ratio: number;
  downloaded: number;
  amountLeft: number;
}

export interface Rating {
  targetType: 'MOVIE' | 'EPISODE';
  targetId: number;
  score: number | null;
  averageRating: number | null;
  ratingCount: number;
}

export interface PhotoAlbum {
  id: number;
  ownerId: number;
  title: string;
  description: string | null;
  coverUrl: string | null;
  photoCount: number;
  createdAt: string;
  updatedAt?: string;
}

export interface Photo {
  id: number;
  ownerId: number;
  albumId: number | null;
  title: string;
  description: string | null;
  imageKey: string | null;
  imageUrl: string;
  thumbnailUrl: string | null;
  width: number | null;
  height: number | null;
  takenAt: string | null;
  createdAt: string;
  updatedAt?: string;
}
