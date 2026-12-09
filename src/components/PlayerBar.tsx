import type { CSSProperties } from 'react';
import { formatDuration } from '../lib/format';
import { useLibrary } from '../library';
import { usePlayer } from '../player';
import { Cover } from './Cover';
import { IconClose, IconNext, IconPause, IconPlay, IconPrev } from './Icons';

export function PlayerBar() {
  const {
    current,
    playing,
    loading,
    progress,
    duration,
    error,
    captions,
    captionsAvailable,
    captionsEnabled,
    toggle,
    next,
    previous,
    seek,
    toggleCaptions,
    close,
  } = usePlayer();
  const { getBands, albumForTrack } = useLibrary();

  if (!current) return null;

  const artist = getBands(current)
    .map((band) => band.name)
    .join(', ');
  const album = albumForTrack(current.id);
  const total = duration || current.duration || 0;
  const ratio = total > 0 ? Math.min(progress / total, 1) : 0;

  return (
    <div className="player" role="region" aria-label="Player">
      {captions && (
        <div className="player-caption" aria-live="off">
          <span>{captions}</span>
        </div>
      )}
      <div className="player-track">
        <Cover
          title={album?.title ?? current.title}
          seed={`album-${album?.id ?? current.id}`}
          size="sm"
          imageUrl={album?.imageUrl}
        />
        <div className="player-meta">
          <div className="player-title">{current.title}</div>
          <div className="player-sub">
            {artist}
            {album ? ` · ${album.title}` : ''}
          </div>
        </div>
      </div>

      <div className="player-main">
        <div className="player-controls">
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
          {captionsAvailable && (
            <button
              type="button"
              className={`player-cc${captionsEnabled ? ' is-active' : ''}`}
              onClick={toggleCaptions}
              aria-pressed={captionsEnabled}
              aria-label={captionsEnabled ? 'Hide subtitles' : 'Show subtitles'}
            >
              CC
            </button>
          )}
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

      <button className="icon-btn player-close" onClick={close} aria-label="Close player">
        <IconClose />
      </button>
    </div>
  );
}
