import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError, type ReleaseExportState } from '../api';
import { useAuth } from '../auth';
import { BackLink } from '../components/BackLink';
import { ReleaseArtwork } from '../components/ReleaseArtwork';
import { IconDownload, IconPlay } from '../components/Icons';
import { TrackRow } from '../components/TrackRow';
import { collectionTypeLabel } from '../lib/collections';
import { formatLongDuration, formatTrackCount } from '../lib/format';
import { useLibrary } from '../library';
import { usePlayer } from '../player';
import type { Band, Track } from '../types';

const EXPORT_POLL_MS = 4000;

export function AlbumPage() {
  const { id } = useParams();
  const { collectionById, trackById, bandById } = useLibrary();
  const { play } = usePlayer();
  const { token } = useAuth();
  const [exportState, setExportState] = useState<ReleaseExportState | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const collection = collectionById.get(Number(id));

  if (!collection) {
    return (
      <div className="empty-page">
        <p className="eyebrow">Not found</p>
        <h1 className="page-title">This release is not on the shelf</h1>
        <Link className="btn" to="/albums">
          Back to albums
        </Link>
      </div>
    );
  }

  const trackList = collection.trackIds
    .map((trackId) => trackById.get(trackId))
    .filter((track): track is Track => Boolean(track));
  const queue = trackList.map((track) => track.id);
  const artists = Array.from(new Set(trackList.flatMap((track) => track.bandIds)))
    .map((bandId) => bandById.get(bandId))
    .filter((band): band is Band => Boolean(band));
  const total = trackList.reduce((sum, track) => sum + track.duration, 0);

  const packing = exportState?.state === 'PROCESSING';
  const downloadLabel = packing ? `Packing… ${exportState?.progress ?? 0}%` : 'Download ZIP';

  const download = async () => {
    if (!token) return;
    setExportError(null);
    try {
      let next = await api.startReleaseExport(token, collection.id);
      setExportState(next);
      while (next.state === 'PROCESSING') {
        await new Promise((resolve) => window.setTimeout(resolve, EXPORT_POLL_MS));
        next = await api.getReleaseExport(token, collection.id);
        setExportState(next);
      }
      if (next.state === 'READY' && next.archiveUrl) {
        window.location.assign(next.archiveUrl);
      } else if (next.state === 'FAILED') {
        setExportError(next.message ?? 'The archive could not be built.');
      }
    } catch (cause) {
      setExportError(cause instanceof ApiError ? cause.message : 'Cannot reach the server.');
    }
  };

  return (
    <>
      <BackLink to="/albums">All releases</BackLink>

      <div className="detail-head">
        <ReleaseArtwork
          key={collection.id}
          title={collection.title}
          seed={`album-${collection.id}`}
          size="xl"
          imageUrl={collection.imageUrl}
          subtitle={[collectionTypeLabel[collection.collectionType], ...artists.map((band) => band.name)].join(' · ')}
        />
        <div className="detail-info">
          <p className="eyebrow">{collectionTypeLabel[collection.collectionType]}</p>
          <h1 className="detail-title">{collection.title}</h1>
          <p className="detail-artists">
            {artists.map((band, position) => (
              <span key={band.id}>
                {position > 0 && ', '}
                <Link to={`/artists/${band.id}`}>{band.name}</Link>
              </span>
            ))}
          </p>
          <p className="detail-desc">{collection.description}</p>
          <p className="detail-meta">
            {formatTrackCount(trackList.length)} · {formatLongDuration(total)}
          </p>
          <div className="detail-actions">
            <button className="btn btn-primary" onClick={() => queue[0] && play(queue[0], queue)}>
              <IconPlay size={16} />
              Play all
            </button>
            <button className="btn" onClick={download} disabled={packing}>
              <IconDownload size={16} />
              {downloadLabel}
            </button>
          </div>
          {exportError && (
            <p className="form-error" role="alert">
              {exportError}
            </p>
          )}
        </div>
      </div>

      <div className="track-list">
        <div className="track-list-head no-album">
          <span>Title</span>
          <span className="track-genre-head">Genre</span>
          <span className="like-head" />
          <span>Bands</span>
        </div>
        {trackList.map((track) => (
          <TrackRow key={track.id} track={track} queue={queue} hideAlbum />
        ))}
      </div>
    </>
  );
}
