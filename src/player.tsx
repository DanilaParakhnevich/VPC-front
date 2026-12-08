import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from './api';
import { useAuth } from './auth';
import { useLibrary } from './library';
import type { Track } from './types';

interface PlayerValue {
  current: Track | null;
  playing: boolean;
  loading: boolean;
  progress: number;
  duration: number;
  error: string | null;
  play: (trackId: number, queue?: number[]) => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  close: () => void;
}

interface CachedStream {
  audioUrl: string;
  subtitlesUrl: string | null;
  expiresAt: number;
}

const streamCache = new Map<number, CachedStream>();

async function resolveStream(trackId: number, token: string): Promise<CachedStream> {
  const cached = streamCache.get(trackId);
  if (cached && cached.expiresAt - 60_000 > Date.now()) return cached;
  const urls = await api.getStreamUrl(token, trackId);
  const entry: CachedStream = {
    audioUrl: urls.audioUrl,
    subtitlesUrl: urls.subtitlesUrl ?? null,
    expiresAt: Date.now() + Math.max(60, urls.expiresIn) * 1000,
  };
  streamCache.set(trackId, entry);
  return entry;
}

function playbackError(cause: unknown): string {
  if (cause instanceof ApiError) {
    if (cause.status === 404) return 'No audio has been uploaded for this track yet.';
    return cause.message;
  }
  return cause instanceof Error ? cause.message : 'Could not start playback.';
}

const PlayerContext = createContext<PlayerValue | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const { trackById } = useLibrary();
  const [audio] = useState(() => {
    const element = new Audio();
    element.preload = 'metadata';
    return element;
  });
  const [queue, setQueue] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const currentId = queue[index] ?? null;
  const current = currentId !== null ? trackById.get(currentId) ?? null : null;

  const wantPlay = useRef(false);
  const retried = useRef<number | null>(null);
  const activeId = useRef<number | null>(null);
  const libraryRef = useRef(trackById);
  activeId.current = currentId;
  libraryRef.current = trackById;

  const attemptPlay = useCallback(() => {
    audio.play().catch(() => setPlaying(false));
  }, [audio]);

  const play = useCallback(
    (trackId: number, nextQueue?: number[]) => {
      const resolved = nextQueue && nextQueue.length > 0 ? nextQueue : [trackId];
      wantPlay.current = true;
      setError(null);
      if (currentId === trackId && audio.getAttribute('src')) {
        audio.currentTime = 0;
        setProgress(0);
        attemptPlay();
        return;
      }
      setQueue(resolved);
      setIndex(Math.max(0, resolved.indexOf(trackId)));
    },
    [audio, attemptPlay, currentId],
  );

  const toggle = useCallback(() => {
    if (!current) return;
    if (audio.paused) {
      wantPlay.current = true;
      if (!audio.getAttribute('src') || error) {
        retried.current = null;
        streamCache.delete(current.id);
        setError(null);
        setReloadKey((key) => key + 1);
        return;
      }
      attemptPlay();
    } else {
      audio.pause();
    }
  }, [audio, attemptPlay, current, error]);

  const next = useCallback(() => {
    setError(null);
    if (index + 1 < queue.length) {
      wantPlay.current = true;
      setIndex(index + 1);
    } else {
      setPlaying(false);
    }
  }, [index, queue.length]);

  const previous = useCallback(() => {
    setError(null);
    if (audio.currentTime > 3 || index === 0) {
      audio.currentTime = 0;
      setProgress(0);
      return;
    }
    wantPlay.current = true;
    setIndex(index - 1);
  }, [audio, index]);

  const seek = useCallback(
    (seconds: number) => {
      if (!current) return;
      const target = Math.min(Math.max(seconds, 0), duration || current.duration || 0);
      if (Number.isFinite(audio.duration)) audio.currentTime = target;
      setProgress(target);
    },
    [audio, current, duration],
  );

  const close = useCallback(() => {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    wantPlay.current = false;
    retried.current = null;
    setQueue([]);
    setIndex(0);
    setProgress(0);
    setDuration(0);
    setError(null);
    setLoading(false);
    setPlaying(false);
  }, [audio]);

  useEffect(() => {
    if (currentId === null) return;
    const track = libraryRef.current.get(currentId);
    setProgress(0);
    setDuration(track?.duration ?? 0);
    setError(null);
    setLoading(true);

    if (!token) {
      setError('You need to sign in to play music.');
      setLoading(false);
      return;
    }

    let active = true;
    resolveStream(currentId, token)
      .then((stream) => {
        if (!active) return;
        audio.src = stream.audioUrl;
        audio.load();
        if (wantPlay.current) attemptPlay();
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(playbackError(cause));
        setLoading(false);
        setPlaying(false);
      });

    return () => {
      active = false;
    };
  }, [currentId, token, reloadKey, audio, attemptPlay]);

  useEffect(() => {
    if (currentId !== null && !trackById.has(currentId)) close();
  }, [currentId, trackById, close]);

  useEffect(() => {
    const onTime = () => setProgress(audio.currentTime);
    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
      setLoading(false);
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onWaiting = () => setLoading(true);
    const onPlaying = () => {
      retried.current = null;
      setLoading(false);
    };
    const onEnded = () => {
      const position = activeId.current === null ? -1 : queue.indexOf(activeId.current);
      if (position >= 0 && position + 1 < queue.length) {
        wantPlay.current = true;
        setIndex(position + 1);
      } else {
        setPlaying(false);
      }
    };
    const onError = () => {
      const trackId = activeId.current;
      if (trackId === null || !audio.getAttribute('src')) return;
      if (retried.current === trackId) {
        setError('Playback failed for this track.');
        setLoading(false);
        setPlaying(false);
        return;
      }
      retried.current = trackId;
      streamCache.delete(trackId);
      setLoading(true);
      setReloadKey((key) => key + 1);
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onMeta);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [audio, queue]);

  useEffect(() => () => audio.pause(), [audio]);

  const value = useMemo(
    () => ({
      current,
      playing,
      loading,
      progress,
      duration,
      error,
      play,
      toggle,
      next,
      previous,
      seek,
      close,
    }),
    [current, playing, loading, progress, duration, error, play, toggle, next, previous, seek, close],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerValue {
  const value = useContext(PlayerContext);
  if (!value) throw new Error('usePlayer must be used inside PlayerProvider');
  return value;
}
