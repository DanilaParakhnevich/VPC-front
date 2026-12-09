import { useEffect, useRef, useState } from 'react';
import { useAppearance } from '../appearance';
import { collectionTypeLabel } from '../lib/collections';
import { formatDuration } from '../lib/format';
import { useLibrary } from '../library';
import { usePlayer } from '../player';
import { SubtitlesBeatBars } from './Visualizer';
import { VolumeControl } from './VolumeControl';
import {
  IconClose,
  IconCollapse,
  IconExpand,
  IconPause,
  IconPlay,
} from './Icons';

interface SubtitlesPanelProps {
  open: boolean;
  onClose: () => void;
}

export function SubtitlesPanel({ open, onClose }: SubtitlesPanelProps) {
  const { current, cues, progress, playing, seek, toggle, analyser } = usePlayer();
  const { getBands, albumForTrack } = useLibrary();
  const { reducedMotion } = useAppearance();
  const [full, setFull] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const activeIndex = cues.reduce(
    (result, cue, index) => (progress >= cue.start ? index : result),
    -1,
  );

  useEffect(() => {
    if (!open) setFull(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const container = listRef.current;
    const active = container?.querySelector<HTMLElement>('.subtitle-line.is-active');
    if (!container || !active) return;
    const target = active.offsetTop - container.clientHeight / 2 + active.offsetHeight / 2;
    container.scrollTo({ top: Math.max(0, target), behavior: reducedMotion ? 'instant' : 'smooth' });
  }, [activeIndex, open, full, reducedMotion]);

  if (!open || !current) return null;

  const album = albumForTrack(current.id);
  const artist = getBands(current)
    .map((band) => band.name)
    .join(', ');

  return (
    <aside className={`subtitles-panel${full ? ' is-full' : ''}`} aria-label="Subtitles">
      <SubtitlesBeatBars analyser={analyser} active={playing && !reducedMotion} />
      <header className="subtitles-head">
        <div className="subtitles-heading">
          <p className="eyebrow">Subtitles</p>
          <p className="subtitles-track-title">{current.title}</p>
          <p className="subtitles-track-sub">
            {artist}
            {album ? ` · ${album.title} · ${collectionTypeLabel[album.collectionType]}` : ''}
          </p>
        </div>
        <div className="subtitles-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setFull((value) => !value)}
            aria-label={full ? 'Exit full screen' : 'Open in full screen'}
            title={full ? 'Exit full screen' : 'Full screen'}
          >
            {full ? <IconCollapse /> : <IconExpand />}
          </button>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close subtitles">
            <IconClose />
          </button>
        </div>
      </header>

      <div className="subtitles-list" ref={listRef}>
        {cues.length > 0 ? (
          cues.map((cue, index) => (
            <button
              key={`${cue.start}-${index}`}
              type="button"
              className={`subtitle-line${index === activeIndex ? ' is-active' : ''}${
                index < activeIndex ? ' is-past' : ''
              }`}
              onClick={() => seek(cue.start)}
              aria-current={index === activeIndex ? 'true' : undefined}
            >
              {cue.text}
            </button>
          ))
        ) : (
          <div className="subtitles-empty">
            <p>No subtitles attached to this track.</p>
            <p className="muted">
              Add a WebVTT file while editing the track and its lines will appear here.
            </p>
          </div>
        )}
      </div>

      {full && (
        <footer className="subtitles-foot">
          <button
            type="button"
            className="subtitles-play"
            onClick={toggle}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? <IconPause size={14} /> : <IconPlay size={14} />}
          </button>
          <span className="subtitles-time">
            {formatDuration(progress)} / {formatDuration(current.duration || 0)}
          </span>
          <VolumeControl className="subtitles-volume" />
        </footer>
      )}
    </aside>
  );
}
