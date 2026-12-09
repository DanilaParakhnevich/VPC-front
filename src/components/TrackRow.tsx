import { Link } from 'react-router-dom';
import { collectionTypeShort } from '../lib/collections';
import { formatDuration } from '../lib/format';
import { useLibrary } from '../library';
import { usePlayer } from '../player';
import type { Track } from '../types';
import { Cover } from './Cover';
import { IconClose, IconHeart, IconPause, IconPlay } from './Icons';

interface TrackRowProps {
  track: Track;
  queue?: number[];
  hideAlbum?: boolean;
  onRemove?: () => void;
}

export function TrackRow({ track, queue, hideAlbum = false, onRemove }: TrackRowProps) {
  const { getBands, getGenres, albumForTrack, likedIds, toggleLike } = useLibrary();
  const { current, playing, play, toggle } = usePlayer();
  const liked = likedIds.has(track.id);

  const bands = getBands(track);
  const genres = getGenres(track.genreIds);
  const album = albumForTrack(track.id);
  const active = current?.id === track.id;
  const rowQueue = queue && queue.length > 0 ? queue : [track.id];

  const handlePlay = () => {
    if (active) toggle();
    else play(track.id, rowQueue);
  };

  return (
    <div
      className={`track-row${hideAlbum ? ' no-album' : ''}${onRemove ? ' has-remove' : ''}${active ? ' is-active' : ''}`}
    >
      <div className="track-main">
        <button
          type="button"
          className="track-play"
          onClick={handlePlay}
          aria-label={active && playing ? `Pause ${track.title}` : `Play ${track.title}`}
        >
          <Cover
            title={album?.title ?? track.title}
            seed={`album-${album?.id ?? track.id}`}
            size="sm"
            imageUrl={album?.imageUrl}
          />
          <span className="track-play-overlay">
            {active && playing ? <IconPause size={14} /> : <IconPlay size={14} />}
          </span>
        </button>
        <div className="track-titles">
          <div className="track-title">
            {active && (
              <span className={`eq${playing ? ' is-playing' : ''}`} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            )}
            <span className="track-title-text" title={track.title}>{track.title}</span>
          </div>
          <div className="track-time">{formatDuration(track.duration)}</div>
        </div>
      </div>

      {!hideAlbum && (
        <div className="track-album-cell">
          {album ? (
            <>
              <Link to={`/albums/${album.id}`}>{album.title}</Link>
              <span className="track-album-kind">{collectionTypeShort[album.collectionType]}</span>
            </>
          ) : (
            <span className="muted">—</span>
          )}
        </div>
      )}

      <div className="track-genres">
        {genres.map((genre) => (
          <Link key={genre.id} to={`/tracks?genre=${genre.id}`} className="pill pill-link">
            {genre.title}
          </Link>
        ))}
      </div>

      <button
        type="button"
        className={`track-like${liked ? ' is-liked' : ''}`}
        onClick={() => void toggleLike(track.id).catch(() => {})}
        aria-pressed={liked}
        aria-label={liked ? `Remove ${track.title} from Liked Songs` : `Add ${track.title} to Liked Songs`}
        title={liked ? 'Liked' : 'Like'}
      >
        <IconHeart size={14} filled={liked} />
      </button>

      <div className="track-artist" title={bands.map((band) => band.name).join(', ')}>
        {bands.map((band, position) => (
          <span key={band.id}>
            {position > 0 && ', '}
            <Link to={`/artists/${band.id}`}>{band.name}</Link>
          </span>
        ))}
      </div>

      {onRemove && (
        <button
          type="button"
          className="track-remove"
          onClick={onRemove}
          aria-label={`Remove ${track.title} from playlist`}
          title="Remove from playlist"
        >
          <IconClose size={13} />
        </button>
      )}
    </div>
  );
}
