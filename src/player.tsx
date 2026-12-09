import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from './api';
import { useAuth } from './auth';
import { useLibrary } from './library';
import { isVideoSource } from './lib/media';
import type { RepeatMode, Track } from './types';

interface PlayerValue {
  current: Track | null;
  playing: boolean;
  loading: boolean;
  progress: number;
  duration: number;
  error: string | null;
  cues: Cue[];
  analyser: AnalyserNode | null;
  volume: number;
  muted: boolean;
  repeatMode: RepeatMode;
  shuffle: boolean;
  play: (trackId: number, queue?: number[]) => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  toggleRepeat: () => void;
  toggleShuffle: () => void;
  close: () => void;
}

interface Cue {
  start: number;
  end: number;
  text: string;
}

function parseTimestamp(value: string): number | null {
  const match = value.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/);
  if (!match) return null;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const millis = Number((match[4] ?? '0').padEnd(3, '0'));
  return hours * 3600 + minutes * 60 + seconds + millis / 1000;
}

function parseVtt(source: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of source.replace(/\r/g, '').split(/\n{2,}/)) {
    const lines = block.split('\n').filter((line) => line.trim());
    const times = lines.findIndex((line) => line.includes('-->'));
    if (times < 0) continue;
    const [startRaw, endRaw] = lines[times].split('-->');
    const start = parseTimestamp(startRaw.trim());
    const end = parseTimestamp((endRaw ?? '').trim().split(/\s+/)[0] ?? '');
    const text = lines
      .slice(times + 1)
      .join(' ')
      .replace(/<[^>]*>/g, '')
      .trim();
    if (start !== null && end !== null && text) cues.push({ start, end, text });
  }
  return cues;
}

interface CachedStream {
  audioUrl: string;
  subtitlesUrl: string | null;
  expiresAt: number;
}

const streamCache = new Map<number, CachedStream>();
const corsSupport = new Map<string, boolean>();

// Fixed tap level for the analyser so visuals no longer scale with playback volume.
const ANALYSIS_GAIN = 0.05;

async function canAnalyseStream(url: string): Promise<boolean> {
  let origin: string;
  try {
    origin = new URL(url).origin;
  } catch {
    return false;
  }
  const cached = corsSupport.get(origin);
  if (cached !== undefined) return cached;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2000);
  try {
    const response = await fetch(url, { headers: { Range: 'bytes=0-1' }, signal: controller.signal });
    if (!response.ok) throw new Error('CORS probe failed');
    await response.body?.cancel();
    corsSupport.set(origin, true);
    return true;
  } catch {
    corsSupport.set(origin, false);
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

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
    if (cause.status === 404) return 'No media has been uploaded for this track yet.';
    return cause.message;
  }
  return cause instanceof Error ? cause.message : 'Could not start playback.';
}

const PlayerContext = createContext<PlayerValue | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const { trackById } = useLibrary();
  const [mediaHost] = useState(() => {
    const host = document.createElement('div');
    host.className = 'player-video-host';
    return host;
  });
  const [audio] = useState(() => {
    // A single <video> element plays both audio and video media.
    const element = document.createElement('video');
    element.preload = 'metadata';
    element.playsInline = true;
    element.className = 'player-video';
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
  const [cues, setCues] = useState<Cue[]>([]);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const corsAllowedRef = useRef(false);
  const [volume, setVolumeState] = useState(() => {
    try {
      const raw = localStorage.getItem('vpc-volume');
      const parsed = raw === null ? 1 : Number(raw);
      return Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 1;
    } catch {
      return 1;
    }
  });
  const [muted, setMuted] = useState(false);
  const volumeGainRef = useRef<GainNode | null>(null);
  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);
  volumeRef.current = volume;
  mutedRef.current = muted;
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('OFF');
  const [shuffle, setShuffle] = useState(false);

  const currentId = queue[index] ?? null;
  const current = currentId !== null ? trackById.get(currentId) ?? null : null;
  const isVideo = isVideoSource(current?.trackPathId);

  useEffect(() => {
    mediaHost.appendChild(audio);
    document.body.appendChild(mediaHost);
    return () => mediaHost.remove();
  }, [mediaHost, audio]);

  useEffect(() => {
    mediaHost.classList.toggle('is-visible', isVideo);
  }, [mediaHost, isVideo]);

  useEffect(() => {
    const gain = volumeGainRef.current;
    if (gain) {
      audio.volume = 1;
      audio.muted = false;
      gain.gain.value = muted ? 0 : volume / ANALYSIS_GAIN;
    } else {
      audio.volume = volume;
      audio.muted = muted;
    }
    try {
      localStorage.setItem('vpc-volume', String(volume));
    } catch {
      // storage can be unavailable in private mode; the slider still works for this session
    }
  }, [audio, volume, muted]);

  const wantPlay = useRef(false);
  const retried = useRef<number | null>(null);
  const activeId = useRef<number | null>(null);
  const libraryRef = useRef(trackById);
  const restored = useRef(false);
  const pendingSeek = useRef<number | null>(null);
  activeId.current = currentId;
  libraryRef.current = trackById;

  const repeatRef = useRef(repeatMode);
  const shuffleRef = useRef(shuffle);
  const queueRef = useRef(queue);
  const indexRef = useRef(index);
  repeatRef.current = repeatMode;
  shuffleRef.current = shuffle;
  queueRef.current = queue;
  indexRef.current = index;
  const stateRef = useRef({ token, queue, index, repeatMode, shuffle, progress, currentId });
  stateRef.current = { token, queue, index, repeatMode, shuffle, progress, currentId };

  const pushState = useCallback((beacon = false) => {
    const state = stateRef.current;
    if (!state.token || !restored.current) return;
    const patch = {
      trackId: state.currentId,
      positionMs: Math.round(state.progress * 1000),
      queue: state.queue,
      queueIndex: state.index,
      repeatMode: state.repeatMode,
      shuffle: state.shuffle,
    };
    if (beacon) api.savePlaybackStateBeacon(state.token, patch);
    else void api.savePlaybackState(state.token, patch).catch(() => {});
  }, []);

  useEffect(() => {
    restored.current = false;
    pendingSeek.current = null;
    if (!token) return;
    let active = true;
    api
      .getPlaybackState(token)
      .then((state) => {
        if (!active) return;
        restored.current = true;
        if (state.trackId === null) return;
        const base = state.queue.length ? state.queue : [state.trackId];
        const nextQueue = base.includes(state.trackId) ? base : [state.trackId, ...base];
        let nextIndex = state.queueIndex;
        if (nextQueue[nextIndex] !== state.trackId) nextIndex = nextQueue.indexOf(state.trackId);
        if (nextIndex < 0) nextIndex = 0;
        pendingSeek.current = state.positionMs / 1000;
        setRepeatMode(state.repeatMode);
        setShuffle(state.shuffle);
        setQueue(nextQueue);
        setIndex(nextIndex);
      })
      .catch(() => {
        if (active) restored.current = true;
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => {
      if (!audio.paused) pushState();
    }, 7000);
    const onHide = () => {
      if (document.visibilityState === 'hidden') pushState(true);
    };
    const onPageHide = () => pushState(true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [token, audio, pushState]);

  useEffect(() => {
    if (currentId === null) return;
    pushState();
  }, [currentId, repeatMode, shuffle, pushState]);

  const attemptPlay = useCallback(() => {
    audio.play().catch(() => setPlaying(false));
  }, [audio]);

  const ensureAnalyser = useCallback(() => {
    if (!corsAllowedRef.current) return;
    let context = audioContextRef.current;
    if (!context) {
      try {
        context = new AudioContext();
        const source = context.createMediaElementSource(audio);
        const analysisGain = context.createGain();
        analysisGain.gain.value = ANALYSIS_GAIN;
        const node = context.createAnalyser();
        node.fftSize = 256;
        node.smoothingTimeConstant = 0.5;
        const outputGain = context.createGain();
        outputGain.gain.value = mutedRef.current ? 0 : volumeRef.current / ANALYSIS_GAIN;
        source.connect(analysisGain);
        analysisGain.connect(node);
        node.connect(outputGain);
        outputGain.connect(context.destination);
        audio.volume = 1;
        audio.muted = false;
        volumeGainRef.current = outputGain;
        audioContextRef.current = context;
        setAnalyser(node);
      } catch {
        // Web Audio is unavailable; the player keeps working without analysis.
        audioContextRef.current = null;
        return;
      }
    }
    if (context.state === 'suspended') void context.resume();
  }, [audio]);

  const play = useCallback(
    (trackId: number, nextQueue?: number[]) => {
      ensureAnalyser();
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
      pendingSeek.current = null;
    },
    [audio, attemptPlay, currentId, ensureAnalyser],
  );

  const toggle = useCallback(() => {
    if (!current) return;
    ensureAnalyser();
    if (audio.paused) {
      wantPlay.current = true;
      if (!audio.getAttribute('src') || error) {
        if (audio.currentTime > 0 && pendingSeek.current === null) {
          pendingSeek.current = audio.currentTime;
        }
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
  }, [audio, attemptPlay, current, error, ensureAnalyser]);

  const next = useCallback(() => {
    setError(null);
    pendingSeek.current = null;
    if (shuffle && queue.length > 1) {
      let target = index;
      while (target === index) target = Math.floor(Math.random() * queue.length);
      wantPlay.current = true;
      setIndex(target);
      return;
    }
    if (index + 1 < queue.length) {
      wantPlay.current = true;
      setIndex(index + 1);
    } else if (repeatMode === 'ALL' && queue.length > 0) {
      wantPlay.current = true;
      setIndex(0);
    } else {
      setPlaying(false);
    }
  }, [index, queue, shuffle, repeatMode]);

  const previous = useCallback(() => {
    setError(null);
    if (audio.currentTime > 3 || index === 0) {
      audio.currentTime = 0;
      setProgress(0);
      return;
    }
    wantPlay.current = true;
    pendingSeek.current = null;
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
    pendingSeek.current = null;
    setQueue([]);
    setIndex(0);
    setProgress(0);
    setDuration(0);
    setError(null);
    setLoading(false);
    setPlaying(false);
    setCues([]);
    const state = stateRef.current;
    if (state.token && restored.current) {
      api.savePlaybackStateBeacon(state.token, {
        trackId: null,
        positionMs: 0,
        queue: [],
        queueIndex: 0,
      });
    }
  }, [audio]);

  useEffect(() => {
    if (currentId === null) return;
    const track = libraryRef.current.get(currentId);
    setProgress(0);
    setDuration(track?.duration ?? 0);
    setError(null);
    setLoading(true);
    setCues([]);

    if (!token) {
      setError('You need to sign in to play music.');
      setLoading(false);
      return;
    }

    let active = true;
    resolveStream(currentId, token)
      .then(async (stream) => {
        if (!active) return;
        const cors = await canAnalyseStream(stream.audioUrl);
        if (!active) return;
        corsAllowedRef.current = cors || Boolean(audioContextRef.current);
        if (corsAllowedRef.current) audio.crossOrigin = 'anonymous';
        else audio.removeAttribute('crossorigin');
        audio.src = stream.audioUrl;
        audio.load();
        if (wantPlay.current) attemptPlay();
        if (stream.subtitlesUrl) {
          fetch(stream.subtitlesUrl)
            .then((response) => (response.ok ? response.text() : ''))
            .then((text) => {
              if (active) setCues(text ? parseVtt(text) : []);
            })
            .catch(() => {
              if (active) setCues([]);
            });
        }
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
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null;
      if (total !== null) setDuration(total);
      if (pendingSeek.current !== null) {
        const target = Math.max(0, total !== null ? Math.min(pendingSeek.current, total) : pendingSeek.current);
        pendingSeek.current = null;
        try {
          audio.currentTime = target;
        } catch {
          // some streams reject early seeks; the next seek request can recover
        }
        setProgress(target);
      }
      setLoading(false);
    };
    const onPlay = () => {
      setPlaying(true);
      ensureAnalyser();
      pushState();
    };
    const onPause = () => {
      setPlaying(false);
      pushState();
    };
    const onWaiting = () => setLoading(true);
    const onPlaying = () => {
      retried.current = null;
      setLoading(false);
    };
    const onEnded = () => {
      if (repeatRef.current === 'ONE') {
        audio.currentTime = 0;
        setProgress(0);
        attemptPlay();
        return;
      }
      const activeQueue = queueRef.current;
      const position = indexRef.current;
      if (shuffleRef.current && activeQueue.length > 1) {
        let target = position;
        while (target === position) target = Math.floor(Math.random() * activeQueue.length);
        wantPlay.current = true;
        setIndex(target);
        return;
      }
      if (position + 1 < activeQueue.length) {
        wantPlay.current = true;
        setIndex(position + 1);
      } else if (repeatRef.current === 'ALL' && activeQueue.length > 0) {
        wantPlay.current = true;
        setIndex(0);
      } else {
        setPlaying(false);
        pushState();
      }
    };
    const onError = () => {
      const trackId = activeId.current;
      if (trackId === null || !audio.getAttribute('src')) return;
      if (retried.current === trackId) {
        pendingSeek.current = null;
        setError('Playback failed for this track.');
        setLoading(false);
        setPlaying(false);
        return;
      }
      if (audio.currentTime > 0 && pendingSeek.current === null) {
        pendingSeek.current = audio.currentTime;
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
  }, [audio, attemptPlay, ensureAnalyser, pushState]);

  const setVolume = useCallback((value: number) => {
    const next = Math.min(1, Math.max(0, value));
    setVolumeState(next);
    if (next > 0) setMuted(false);
  }, []);
  const toggleMute = useCallback(() => setMuted((value) => !value), []);
  const toggleRepeat = useCallback(
    () => setRepeatMode((mode) => (mode === 'OFF' ? 'ALL' : mode === 'ALL' ? 'ONE' : 'OFF')),
    [],
  );
  const toggleShuffle = useCallback(() => setShuffle((value) => !value), []);

  useEffect(() => () => audio.pause(), [audio]);

  const value = useMemo(
    () => ({
      current,
      playing,
      loading,
      progress,
      duration,
      error,
      cues,
      analyser,
      volume,
      muted,
      repeatMode,
      shuffle,
      play,
      toggle,
      next,
      previous,
      seek,
      setVolume,
      toggleMute,
      toggleRepeat,
      toggleShuffle,
      close,
    }),
    [
      current,
      playing,
      loading,
      progress,
      duration,
      error,
      cues,
      analyser,
      volume,
      muted,
      repeatMode,
      shuffle,
      play,
      toggle,
      next,
      previous,
      seek,
      setVolume,
      toggleMute,
      toggleRepeat,
      toggleShuffle,
      close,
    ],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerValue {
  const value = useContext(PlayerContext);
  if (!value) throw new Error('usePlayer must be used inside PlayerProvider');
  return value;
}
