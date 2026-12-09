import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type PlaylistDraft } from '../api';
import { useAuth } from '../auth';
import { Cover } from '../components/Cover';
import { IconPlus } from '../components/Icons';
import { PageHead } from '../components/PageHead';
import { PlaylistForm } from '../components/PlaylistForm';
import { formatTrackCount } from '../lib/format';
import { useLibrary } from '../library';

export function PlaylistsPage() {
  const { token } = useAuth();
  const { playlists, reloadPlaylists } = useLibrary();
  const [creating, setCreating] = useState(false);

  const create = async (draft: PlaylistDraft) => {
    if (!token) return;
    await api.createPlaylist(token, draft);
    await reloadPlaylists();
    setCreating(false);
  };

  return (
    <>
      <PageHead
        eyebrow="Your shelves"
        title="Playlists"
        description="Sequences you build yourself, synced with your account. Liked Songs is always first."
      >
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          <IconPlus size={15} />
          New playlist
        </button>
      </PageHead>

      <div className="grid albums-grid">
        {playlists.map((playlist) => (
          <Link key={playlist.id} to={`/playlists/${playlist.id}`} className="album-card">
            <div className="album-art">
              <Cover
                title={playlist.title}
                seed={`playlist-${playlist.id}`}
                size="fluid"
                imageUrl={playlist.imageUrl}
              />
              <span className={`type-badge ${playlist.isDefault ? 'type-default' : 'type-playlist'}`}>
                {playlist.isDefault ? 'Liked' : 'Playlist'}
              </span>
            </div>
            <p className="album-name">{playlist.title}</p>
            <p className="album-artist">{playlist.description || 'Personal playlist'}</p>
            <p className="album-meta">{formatTrackCount(playlist.trackCount)}</p>
          </Link>
        ))}
      </div>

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
