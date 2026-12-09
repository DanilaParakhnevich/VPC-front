import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useAppearance } from '../appearance';
import { collectionTypeLabel } from '../lib/collections';
import { formatDuration } from '../lib/format';
import { useLibrary } from '../library';
import { usePlayer } from '../player';
import { ReleaseArtwork } from './ReleaseArtwork';
import { MiniBeatBars } from './Visualizer';
import {
  IconClose,
  IconNext,
  IconPause,
  IconPlay,
  IconPrev,
  IconRepeat,
  IconShuffle,
  IconSubtitles,
  IconVolume,
  IconVolumeMuted,
  IconWaveform,
} from './Icons';

interface PlayerBarProps {
  subtitlesOpen: boolean;
  onToggleSubtitles: () => void;
}

export function PlayerBar({ subtitlesOpen, onToggleSubtitles }: PlayerBarProps) {
  const {
    current,
    playing,
    loading,
    progress,
    duration,
    error,
    analyser,
    volume,
    muted,
    repeatMode,
    shuffle,
    toggle,
    next,
    previous,
    seek,
    setVolume,
    toggleMute,
    toggleRepeat,
    toggleShuffle,
    close,
  } = usePlayer();
  const { getBands, albumForTrack } = useLibrary();
  const { reducedMotion } = useAppearance();
  const [visualizer, setVisualizer] = useState(() => {
    try {
      return localStorage.getItem('vpc-visualizer') !== 'off';
    } catch {
      return true;
    }
  });
  const trackRef = useRef<HTMLDivElement>(null);
  const volumeControlRef = useRef<HTMLDivElement>(null);
  const volumeRef = useRef(volume);

  useEffect(() => {
    try {
      localStorage.setItem('vpc-visualizer', visualizer ? 'on' : 'off');
    } catch {
      // storage may be unavailable; the toggle still works for this session
    }
  }, [visualizer]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    const element = volumeControlRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const scale = event.deltaMode === 1 ? 0.02 : 0.001;
      const step = Math.max(-0.1, Math.min(0.1, -event.deltaY * scale));
      setVolume(Math.round((volumeRef.current + step) * 100) / 100);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [setVolume, current]);

  useEffect(() => {
    if (reducedMotion || !trackRef.current) return;
    const animation = trackRef.current.animate(
      [{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    return () => animation.cancel();
  }, [current?.id, reducedMotion]);

  if (!current) return null;

  const artist = getBands(current)
    .map((band) => band.name)
    .join(', ');
  const album = albumForTrack(current.id);
  const total = duration || current.duration || 0;
  const ratio = total > 0 ? Math.min(progress / total, 1) : 0;
  const silent = muted || volume === 0;

  return (
    <div className="player" role="region" aria-label="Player">
      <div className="player-track" ref={trackRef}>
        <ReleaseArtwork
          title={album?.title ?? current.title}
          seed={`album-${album?.id ?? current.id}`}
          size="sm"
          imageUrl={album?.imageUrl}
          subtitle={[album ? collectionTypeLabel[album.collectionType] : '', artist].filter(Boolean).join(' · ')}
          visualizer={visualizer}
          onToggleVisualizer={() => setVisualizer((value) => !value)}
        />
        <div className="player-meta">
          <div className="player-title">{current.title}</div>
          <div className="player-sub">
            {artist}
            {album ? ` · ${album.title} · ${collectionTypeLabel[album.collectionType]}` : ''}
          </div>
        </div>
      </div>

      <div className="player-main">
        <div className="player-controls">
          <button
            type="button"
            className={`player-mode player-shuffle${shuffle ? ' is-active' : ''}`}
            onClick={toggleShuffle}
            aria-pressed={shuffle}
            aria-label={shuffle ? 'Shuffle on' : 'Shuffle off'}
            title="Shuffle"
          >
            <IconShuffle size={15} />
          </button>
          <button className="icon-btn" onClick={previous} aria-label="Previous track">
            <IconPrev />
          </button>
          <button
            className="player-toggle"
            onClick={toggle}
            aria-label={playing ? 'Pause' : 'Play'}
            aria-busy={loading}
          >
            {playing ? <IconPause size={18} /> : <IconPlay size={18} />}
          </button>
          <button className="icon-btn" onClick={next} aria-label="Next track">
            <IconNext />
          </button>
          <button
            type="button"
            className={`player-mode player-repeat${repeatMode !== 'OFF' ? ' is-active' : ''}`}
            onClick={toggleRepeat}
            aria-label={
              repeatMode === 'OFF' ? 'Repeat off' : repeatMode === 'ALL' ? 'Repeat queue' : 'Repeat one'
            }
            title={
              repeatMode === 'OFF' ? 'Repeat off' : repeatMode === 'ALL' ? 'Repeat queue' : 'Repeat one'
            }
          >
            <IconRepeat size={15} />
            {repeatMode === 'ONE' && <span className="player-mode-one">1</span>}
          </button>
          <button
            type="button"
            className={`player-mode player-cc${subtitlesOpen ? ' is-active' : ''}`}
            onClick={onToggleSubtitles}
            aria-pressed={subtitlesOpen}
            aria-label={subtitlesOpen ? 'Hide subtitles' : 'Show subtitles'}
            title="Subtitles"
          >
            <IconSubtitles size={16} />
          </button>
          <button
            type="button"
            className={`player-mode player-visual${visualizer ? ' is-active' : ''}`}
            onClick={() => setVisualizer((value) => !value)}
            aria-pressed={visualizer}
            aria-label={visualizer ? 'Hide beat visuals' : 'Show beat visuals'}
            title={visualizer ? 'Hide beat visuals' : 'Show beat visuals'}
          >
            <IconWaveform size={16} />
          </button>
        </div>
        <div className="player-timeline">
          <span className="player-time">{formatDuration(progress)}</span>
          <input
            type="range"
            min={0}
            max={Math.max(total, 1)}
            step={1}
            value={Math.min(progress, Math.max(total, 1))}
            onChange={(event) => seek(Number(event.target.value))}
            style={{ '--seek': `${ratio * 100}%` } as CSSProperties}
            aria-label="Seek"
          />
          <span className="player-time">{formatDuration(total)}</span>
        </div>
        {error && (
          <p className="player-error" role="status">
            {error}
          </p>
        )}
      </div>

      <div className="player-side">
        {visualizer && <MiniBeatBars analyser={analyser} active={playing && !reducedMotion} />}
        <div className="player-volume" ref={volumeControlRef} title="Scroll to adjust volume">
          <button
            type="button"
            className={`player-mode${silent ? ' is-active' : ''}`}
            onClick={toggleMute}
            aria-label={silent ? 'Unmute' : 'Mute'}
            title={silent ? 'Unmute' : 'Mute'}
          >
            {silent ? <IconVolumeMuted size={16} /> : <IconVolume size={16} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
            style={{ '--seek': `${volume * 100}%` } as CSSProperties}
            aria-label="Volume"
          />
        </div>
        <button className="icon-btn player-close" onClick={close} aria-label="Close player">
          <IconClose />
        </button>
      </div>
    </div>
  );
}
