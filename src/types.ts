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
