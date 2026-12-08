import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type PlaylistDraft } from '../api';
import { useAuth } from '../auth';
import { Cover } from '../components/Cover';
import { IconPlus } from '../components/Icons';
import { PageHead } from '../components/PageHead';
import { PlaylistForm } from '../components/PlaylistForm';
import { formatLongDuration, formatTrackCount } from '../lib/format';
import { useLibrary } from '../library';
import type { Playlist } from '../types';

export function PlaylistsPage() {
  const { token } = useAuth();
  const { trackById } = useLibrary();
  const [playlists, setPlaylists] = useState<Playlist[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      setPlaylists(await api.getPlaylists(token));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load playlists.');
    }
  }, [token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (draft: PlaylistDraft) => {
    if (!token) return;
    const created = await api.createPlaylist(token, draft);
    setPlaylists((current) => (current ? [...current, created] : [created]));
    setCreating(false);
  };

  return (
    <>
      <PageHead
        eyebrow="Your shelves"
        title="Playlists"
        description="Sequences you build yourself. Favourites is always waiting."
      >
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          <IconPlus size={15} />
          New playlist
        </button>
      </PageHead>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {playlists === null ? (
        <p className="muted">Loading playlists…</p>
      ) : (
        <div className="grid albums-grid">
          {playlists.map((playlist) => {
            const total = playlist.trackIds.reduce(
              (sum, trackId) => sum + (trackById.get(trackId)?.duration ?? 0),
              0,
            );
            return (
              <Link key={playlist.id} to={`/playlists/${playlist.id}`} className="album-card">
                <div className="album-art">
                  <Cover title={playlist.title} seed={`playlist-${playlist.id}`} size="fluid" />
                  <span className={`type-badge ${playlist.isDefault ? 'type-default' : 'type-playlist'}`}>
                    {playlist.isDefault ? 'Default' : 'Playlist'}
                  </span>
                </div>
                <p className="album-name">{playlist.title}</p>
                <p className="album-artist">{playlist.description || 'Personal playlist'}</p>
                <p className="album-meta">
                  {formatTrackCount(playlist.trackIds.length)} · {formatLongDuration(total)}
                </p>
              </Link>
            );
          })}
        </div>
      )}

      {creating && (
        <PlaylistForm
          eyebrow="New playlist"
          title="Build a shelf"
          submitLabel="Create playlist"
          onClose={() => setCreating(false)}
          onSubmit={create}
        />
      )}
    </>
  );
}
