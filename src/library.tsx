import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import type { Band, Collection, Genre, LibraryData, Musician, Track } from './types';

interface LibraryValue extends LibraryData {
  trackById: Map<number, Track>;
  bandById: Map<number, Band>;
  genreById: Map<number, Genre>;
  musicianById: Map<number, Musician>;
  collectionById: Map<number, Collection>;
  getBands: (track: Track) => Band[];
  getGenres: (ids: number[]) => Genre[];
  getMusicians: (ids: number[]) => Musician[];
  albumForTrack: (trackId: number) => Collection | undefined;
  collectionsForBand: (bandId: number) => Collection[];
  reload: () => Promise<void>;
}

const LibraryContext = createContext<LibraryValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [data, setData] = useState<LibraryData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!token) return;
    setError(null);
    setData(null);
    api
      .getLibrary(token)
      .then(setData)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load the library.'));
  }, [token]);

  useEffect(load, [load]);

  const reload = useCallback(async () => {
    const next = await api.getLibrary(token);
    setData(next);
  }, [token]);

  const value = useMemo<LibraryValue | null>(() => {
    if (!data) return null;
    const trackById = new Map(data.tracks.map((track) => [track.id, track]));
    const bandById = new Map(data.bands.map((band) => [band.id, band]));
    const genreById = new Map(data.genres.map((genre) => [genre.id, genre]));
    const musicianById = new Map(data.musicians.map((musician) => [musician.id, musician]));
    const collectionById = new Map(data.collections.map((collection) => [collection.id, collection]));

    const getBands = (track: Track) =>
      track.bandIds.map((id) => bandById.get(id)).filter((band): band is Band => Boolean(band));
    const getGenres = (ids: number[]) =>
      ids.map((id) => genreById.get(id)).filter((genre): genre is Genre => Boolean(genre));
    const getMusicians = (ids: number[]) =>
      ids.map((id) => musicianById.get(id)).filter((musician): musician is Musician => Boolean(musician));
    const albumForTrack = (trackId: number) =>
      data.collections.find((collection) => collection.collectionType === 'ALBUM' && collection.trackIds.includes(trackId)) ??
      data.collections.find((collection) => collection.trackIds.includes(trackId));
    const collectionsForBand = (bandId: number) =>
      data.collections.filter((collection) =>
        collection.trackIds.some((trackId) => trackById.get(trackId)?.bandIds.includes(bandId)),
      );

    return {
      ...data,
      trackById,
      bandById,
      genreById,
      musicianById,
      collectionById,
      getBands,
      getGenres,
      getMusicians,
      albumForTrack,
      collectionsForBand,
      reload,
    };
  }, [data, reload]);

  if (error) {
    return (
      <div className="boot">
        <p className="boot-title">Library unavailable</p>
        <p className="muted">{error}</p>
        <button className="btn btn-primary" onClick={load}>
          Try again
        </button>
      </div>
    );
  }

  if (!value) {
    return (
      <div className="boot">
        <span className="boot-disc" />
        <p className="muted">Cueing the library…</p>
      </div>
    );
  }

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryValue {
  const value = useContext(LibraryContext);
  if (!value) throw new Error('useLibrary must be used inside LibraryProvider');
  return value;
}
