import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, type PlaylistDraft } from '../api';
import { useAuth } from '../auth';
import { BackLink } from '../components/BackLink';
import { Cover } from '../components/Cover';
import { IconPencil, IconPlay, IconPlus, IconSearch, IconTrash } from '../components/Icons';
import { Modal } from '../components/Modal';
import { PlaylistForm } from '../components/PlaylistForm';
import { TrackRow } from '../components/TrackRow';
import { collectionTypeLabel } from '../lib/collections';
import { formatLongDuration, formatTrackCount } from '../lib/format';
import { useLibrary } from '../library';
import { usePlayer } from '../player';
import type { Playlist, Track } from '../types';

export function PlaylistPage() {
  const { id } = useParams();
  const { token, user } = useAuth();
  const library = useLibrary();
  const { trackById, reloadPlaylists } = library;
  const { play } = usePlayer();
  const navigate = useNavigate();

  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  const playlistId = Number(id);

  const refresh = useCallback(async () => {
    if (!token || !Number.isFinite(playlistId)) return;
    setLoading(true);
    setError(null);
    try {
      setPlaylist(await api.getPlaylist(token, playlistId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the playlist.');
    } finally {
      setLoading(false);
    }
  }, [token, playlistId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const trackList = useMemo(
    () =>
      (playlist?.trackIds ?? [])
        .map((trackId) => trackById.get(trackId))
        .filter((track): track is Track => Boolean(track)),
    [playlist, trackById],
  );

  if (error) {
    return (
      <div className="empty-page">
        <p className="eyebrow">Unavailable</p>
        <h1 className="page-title">{error}</h1>
        <Link className="btn" to="/playlists">
          Back to playlists
        </Link>
      </div>
    );
  }

  if (loading || !playlist) {
    return <p className="muted">Loading playlist…</p>;
  }

  const queue = trackList.map((track) => track.id);
  const total = trackList.reduce((sum, track) => sum + track.duration, 0);

  const replace = (updated: Playlist) => {
    setPlaylist(updated);
    void reloadPlaylists().catch(() => {});
  };

  const removeTrack = async (trackId: number) => {
    if (!token) return;
    try {
      replace(await api.removeTrackFromPlaylist(token, playlist.id, trackId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update the playlist.');
    }
  };

  const addTrack = async (trackId: number) => {
    if (!token) return;
    replace(await api.addTrackToPlaylist(token, playlist.id, trackId));
  };

  const rename = async (draft: PlaylistDraft) => {
    if (!token) return;
    const updated = await api.updatePlaylist(token, playlist.id, {
      title: draft.title,
      description: draft.description,
      imageUrl: draft.imageUrl ?? '',
    });
    replace({
      ...playlist,
      ...updated,
      trackIds: updated.trackIds.length ? updated.trackIds : playlist.trackIds,
      trackCount: updated.trackIds.length ? updated.trackCount : playlist.trackCount,
    });
    setEditing(false);
  };

  const remove = async () => {
    if (!token) return;
    setBusy(true);
    try {
      await api.deletePlaylist(token, playlist.id);
      await reloadPlaylists();
      navigate('/playlists', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the playlist.');
      setBusy(false);
    }
  };

  return (
    <>
      <BackLink to="/playlists">All playlists</BackLink>

      <div className="detail-head">
        <Cover
          title={playlist.title}
          seed={`playlist-${playlist.id}`}
          size="xl"
          imageUrl={playlist.imageUrl}
        />
        <div className="detail-info">
          <p className="eyebrow">
            Playlist{playlist.isDefault ? ' · liked songs' : ''} · {user?.username}
          </p>
          <h1 className="detail-title">{playlist.title}</h1>
          {playlist.description && <p className="detail-desc">{playlist.description}</p>}
          <p className="detail-meta">
            {formatTrackCount(trackList.length)} · {formatLongDuration(total)}
          </p>
          <div className="detail-actions">
            <button
              className="btn btn-primary"
              onClick={() => queue[0] && play(queue[0], queue)}
              disabled={!queue.length}
            >
              <IconPlay size={16} />
              Play all
            </button>
            <button className="btn" onClick={() => setAdding(true)}>
              <IconPlus size={15} />
              Add tracks
            </button>
            {!playlist.isDefault && (
              <>
                <button className="btn" onClick={() => setEditing(true)}>
                  <IconPencil size={14} />
                  Edit
                </button>
                <button className="btn btn-danger" onClick={() => setDeleting(true)}>
                  <IconTrash size={14} />
                  Delete
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {trackList.length === 0 ? (
        <div className="playlist-empty">
          <p className="muted">Nothing here yet. Add a few tracks and they will stay in order.</p>
          <button className="btn" onClick={() => setAdding(true)}>
            <IconPlus size={15} />
            Add tracks
          </button>
        </div>
      ) : (
        <div className="track-list">
          <div className="track-list-head has-remove">
            <span>Title</span>
            <span>Album</span>
            <span>Genre</span>
            <span className="like-head" />
            <span className="right">Time</span>
            <span />
          </div>
          {trackList.map((track) => (
            <TrackRow
              key={track.id}
              track={track}
              queue={queue}
              onRemove={() => removeTrack(track.id)}
            />
          ))}
        </div>
      )}

      {adding && (
        <AddTracksModal
          playlist={playlist}
          library={library}
          onAdd={addTrack}
          onClose={() => setAdding(false)}
        />
      )}

      {editing && (
        <PlaylistForm
          eyebrow="Rename"
          title="Edit playlist"
          submitLabel="Save changes"
          initial={{ title: playlist.title, description: playlist.description ?? '', imageUrl: playlist.imageUrl ?? '' }}
          onClose={() => setEditing(false)}
          onSubmit={rename}
        />
      )}

      {deleting && (
        <Modal
          eyebrow="Delete"
          title={`Delete “${playlist.title}”?`}
          onClose={() => setDeleting(false)}
          footer={
            <>
              <button className="btn btn-danger" onClick={remove} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete playlist'}
              </button>
              <button className="btn btn-quiet" onClick={() => setDeleting(false)} disabled={busy}>
                Keep it
              </button>
            </>
          }
        >
          <p className="muted">
            The tracks stay in the library — only this playlist and its order are removed.
          </p>
        </Modal>
      )}
    </>
  );
}

interface AddTracksModalProps {
  playlist: Playlist;
  library: ReturnType<typeof useLibrary>;
  onAdd: (trackId: number) => Promise<void>;
  onClose: () => void;
}

function AddTracksModal({ playlist, library, onAdd, onClose }: AddTracksModalProps) {
  const { tracks, albumForTrack, getBands } = library;
  const [query, setQuery] = useState('');
  const [added, setAdded] = useState<number[]>(playlist.trackIds);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const term = query.trim().toLowerCase();
  const filtered = tracks.filter((track) => {
    if (!term) return true;
    const artists = getBands(track)
      .map((band) => band.name)
      .join(' ');
    return `${track.title} ${artists}`.toLowerCase().includes(term);
  });

  const add = async (trackId: number) => {
    setBusyId(trackId);
    setError(null);
    try {
      await onAdd(trackId);
      setAdded((current) => [...current, trackId]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not add the track.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal title="Add tracks" eyebrow={`To ${playlist.title}`} onClose={onClose} wide>
      <label className="search pick-search">
        <IconSearch />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by title or artist"
          aria-label="Search tracks"
          autoFocus
        />
      </label>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="pick-list">
        {filtered.map((track) => {
          const album = albumForTrack(track.id);
          const isAdded = added.includes(track.id);
          return (
            <div key={track.id} className="pick-row">
              <Cover title={album?.title ?? track.title} seed={`album-${album?.id ?? track.id}`} size="sm" />
              <div className="pick-text">
                <p className="pick-title">{track.title}</p>
                <p className="pick-meta">
                  {getBands(track)
                    .map((band) => band.name)
                    .join(', ')}
                  {album ? ` · ${album.title} · ${collectionTypeLabel[album.collectionType]}` : ''}
                </p>
              </div>
              <button
                className={`pick-add${isAdded ? ' is-added' : ''}`}
                onClick={() => add(track.id)}
                disabled={isAdded || busyId === track.id}
              >
                {isAdded ? 'Added' : busyId === track.id ? 'Adding…' : 'Add'}
              </button>
            </div>
          );
        })}
        {filtered.length === 0 && <p className="muted pick-none">No tracks match “{query}”.</p>}
      </div>
    </Modal>
  );
}
