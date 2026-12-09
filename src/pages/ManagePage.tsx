import { useState, type FormEvent } from 'react';
import {
  api,
  type BandDraft,
  type CollectionDraft,
  type GenreDraft,
  type MusicianDraft,
  type TrackDraft,
} from '../api';
import { useAuth } from '../auth';
import { Cover } from '../components/Cover';
import { IconPencil, IconPlus, IconTrash } from '../components/Icons';
import { Modal } from '../components/Modal';
import { MultiPicker } from '../components/MultiPicker';
import { PageHead } from '../components/PageHead';
import { Select } from '../components/Select';
import { formatDate, formatDuration } from '../lib/format';
import { probeMediaDuration } from '../lib/media';
import { useLibrary } from '../library';
import type { Band, Collection, CollectionType, Genre, Musician, Track } from '../types';

type Tab = 'tracks' | 'releases' | 'artists' | 'genres' | 'musicians';
type EntityKind = 'track' | 'release' | 'artist' | 'genre' | 'musician';
type Editor = { kind: EntityKind; id?: number } | null;

type DeleteTarget = { kind: EntityKind; id: number; title: string };

const tabLabels: Record<Tab, string> = {
  tracks: 'Tracks',
  releases: 'Releases',
  artists: 'Bands',
  genres: 'Genres',
  musicians: 'Musicians',
};

const newLabel: Record<Tab, string> = {
  tracks: 'Upload track',
  releases: 'New release',
  artists: 'New band',
  genres: 'New genre',
  musicians: 'New musician',
};

const tabToKind: Record<Tab, EntityKind> = {
  tracks: 'track',
  releases: 'release',
  artists: 'artist',
  genres: 'genre',
  musicians: 'musician',
};

const releaseTypeLabel: Record<CollectionType, string> = {
  ALBUM: 'Album',
  SINGLE_OR_EP: 'Single / EP',
  DEMO_ALBUM: 'Demo album',
};

export function ManagePage() {
  const { token } = useAuth();
  const library = useLibrary();
  const { tracks, collections, bands, genres, musicians, collectionById, trackById, albumForTrack, getBands, reload } =
    library;
  const [tab, setTab] = useState<Tab>('tracks');
  const [editor, setEditor] = useState<Editor>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = (next: Editor) => {
    setError(null);
    setEditor(next);
  };

  const confirmDelete = async () => {
    if (!token || !deleting) return;
    setBusy(true);
    setError(null);
    try {
      if (deleting.kind === 'track') await api.deleteTrack(token, deleting.id);
      else if (deleting.kind === 'release') await api.deleteCollection(token, deleting.id);
      else if (deleting.kind === 'artist') await api.deleteBand(token, deleting.id);
      else if (deleting.kind === 'genre') await api.deleteGenre(token, deleting.id);
      else await api.deleteMusician(token, deleting.id);
      await reload();
      setDeleting(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove it from the catalogue.');
    } finally {
      setBusy(false);
    }
  };

  const saveTrack = async (draft: TrackDraft, id?: number) => {
    if (!token) throw new Error('You are not signed in.');
    const existing = id !== undefined ? trackById.get(id) : undefined;
    await api.saveTrack(
      token,
      existing
        ? { ...draft, trackPathId: existing.trackPathId, subtitlePathId: existing.subtitlePathId }
        : draft,
      id,
    );
    await reload();
    setEditor(null);
  };

  const persistRelease = async (draft: CollectionDraft, id?: number) => {
    if (!token) throw new Error('You are not signed in.');
    const releaseId = await api.saveCollection(token, draft, id);
    await reload();
    return releaseId;
  };

  const saveRelease = async (draft: CollectionDraft, id?: number) => {
    await persistRelease(draft, id);
    setEditor(null);
  };

  const addTrackToRelease = async (draft: TrackDraft) => {
    if (!token) throw new Error('You are not signed in.');
    const trackId = await api.saveTrack(token, draft);
    await reload();
    return trackId;
  };

  const saveArtist = async (draft: BandDraft, id?: number) => {
    if (!token) throw new Error('You are not signed in.');
    await api.saveBand(token, draft, id);
    await reload();
    setEditor(null);
  };

  const saveGenre = async (draft: GenreDraft, id?: number) => {
    if (!token) throw new Error('You are not signed in.');
    await api.saveGenre(token, draft, id);
    await reload();
    setEditor(null);
  };

  const saveMusician = async (draft: MusicianDraft, id?: number) => {
    if (!token) throw new Error('You are not signed in.');
    await api.saveMusician(token, draft, id);
    await reload();
    setEditor(null);
  };

  const quickCreateArtist = async (name: string) => {
    if (!token) throw new Error('You are not signed in.');
    const id = await api.saveBand(token, {
      name,
      description: '',
      geo: '',
      imageUrl: '',
      genreIds: [],
      musicianIds: [],
    });
    await reload();
    return id;
  };

  const quickCreateGenre = async (title: string) => {
    if (!token) throw new Error('You are not signed in.');
    const id = await api.saveGenre(token, { title, description: '' });
    await reload();
    return id;
  };

  const quickCreateRelease = async (title: string, collectionType: CollectionType) => {
    if (!token) throw new Error('You are not signed in.');
    const id = await api.saveCollection(token, {
      title,
      description: '',
      imageUrl: '',
      collectionType,
      trackIds: [],
    });
    await reload();
    return id;
  };

  const editingTrack = editor?.kind === 'track' && editor.id ? trackById.get(editor.id) : undefined;
  const editingRelease =
    editor?.kind === 'release' && editor.id ? collectionById.get(editor.id) : undefined;
  const editingArtist = editor?.kind === 'artist' && editor.id ? library.bandById.get(editor.id) : undefined;
  const editingGenre = editor?.kind === 'genre' && editor.id ? library.genreById.get(editor.id) : undefined;
  const editingMusician =
    editor?.kind === 'musician' && editor.id ? library.musicianById.get(editor.id) : undefined;

  return (
    <>
      <PageHead
        eyebrow="Curator tools"
        title="Manage"
        description="A band is the artist on a release; musicians are the people inside it. Upload tracks with a band and a release, and attach the musicians from the band side."
      >
        <button className="btn btn-primary" onClick={() => open({ kind: tabToKind[tab] })}>
          <IconPlus size={15} />
          {newLabel[tab]}
        </button>
      </PageHead>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="tabs" role="tablist" aria-label="Catalog sections">
        {(Object.keys(tabLabels) as Tab[]).map((key) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            className={`tab${tab === key ? ' is-active' : ''}`}
            onClick={() => setTab(key)}
          >
            {tabLabels[key]}
          </button>
        ))}
      </div>

      {tab === 'tracks' && (
        <div className="manage-list">
          <div className="manage-row manage-head">
            <span>Track</span>
            <span>Artist</span>
            <span>Album</span>
            <span />
          </div>
          {tracks.map((track) => {
            const album = albumForTrack(track.id);
            return (
              <div className="manage-row" key={track.id}>
                <div className="manage-main">
                  <Cover
                    title={track.title}
                    seed={`track-${track.id}`}
                    size="sm"
                    imageUrl={album?.imageUrl}
                  />
                  <div className="manage-text">
                    <p className="manage-title">{track.title}</p>
                    <p className="manage-sub">{formatDuration(track.duration)}</p>
                  </div>
                </div>
                <span className="manage-cell">{getBands(track).map((band) => band.name).join(', ')}</span>
                <span className="manage-cell">{album?.title ?? '—'}</span>
                <div className="user-actions">
                  <button className="btn manage-edit" onClick={() => open({ kind: 'track', id: track.id })}>
                    <IconPencil size={13} />
                    Edit
                  </button>
                  <button
                    className="btn manage-edit manage-delete"
                    onClick={() => setDeleting({ kind: 'track', id: track.id, title: track.title })}
                  >
                    <IconTrash size={13} />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'releases' && (
        <div className="manage-list">
          <div className="manage-row manage-head manage-row-release">
            <span>Release</span>
            <span>Type</span>
            <span>Tracks</span>
            <span />
          </div>
          {collections.map((collection) => (
            <div className="manage-row manage-row-release" key={collection.id}>
              <div className="manage-main">
                <Cover
                  title={collection.title}
                  seed={`album-${collection.id}`}
                  size="sm"
                  imageUrl={collection.imageUrl}
                />
                <div className="manage-text">
                  <p className="manage-title">{collection.title}</p>
                  <p className="manage-sub">{describeRelease(collection, trackById, getBands)}</p>
                </div>
              </div>
              <span className="manage-cell">{releaseTypeLabel[collection.collectionType]}</span>
              <span className="manage-cell">{collection.trackIds.length}</span>
              <div className="user-actions">
                <button className="btn manage-edit" onClick={() => open({ kind: 'release', id: collection.id })}>
                  <IconPencil size={13} />
                  Edit
                </button>
                <button
                  className="btn manage-edit manage-delete"
                  onClick={() =>
                    setDeleting({ kind: 'release', id: collection.id, title: collection.title })
                  }
                >
                  <IconTrash size={13} />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'artists' && (
        <div className="manage-list">
          <div className="manage-row manage-row-artist manage-head">
            <span>Band</span>
            <span>Based in</span>
            <span>Genres</span>
            <span />
          </div>
          {bands.map((band) => (
            <div className="manage-row manage-row-artist" key={band.id}>
              <div className="manage-main">
                <Cover
                  title={band.name}
                  seed={`artist-${band.id}`}
                  size="sm"
                  shape="round"
                  imageUrl={band.imageUrl}
                />
                <div className="manage-text">
                  <p className="manage-title">{band.name}</p>
                  <p className="manage-sub">{band.description}</p>
                </div>
              </div>
              <span className="manage-cell">{band.geo ?? '—'}</span>
              <span className="manage-cell">
                {band.genreIds
                  .map((genreId) => library.genreById.get(genreId)?.title)
                  .filter(Boolean)
                  .join(', ') || '—'}
              </span>
              <div className="user-actions">
                <button className="btn manage-edit" onClick={() => open({ kind: 'artist', id: band.id })}>
                  <IconPencil size={13} />
                  Edit
                </button>
                <button
                  className="btn manage-edit manage-delete"
                  onClick={() => setDeleting({ kind: 'artist', id: band.id, title: band.name })}
                >
                  <IconTrash size={13} />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'genres' && (
        <div className="manage-list">
          <div className="manage-row manage-head">
            <span>Genre</span>
            <span>Description</span>
            <span>Artists</span>
            <span />
          </div>
          {genres.map((genre) => (
            <div className="manage-row" key={genre.id}>
              <div className="manage-main">
                <Cover title={genre.title} seed={`genre-${genre.id}`} size="sm" />
                <div className="manage-text">
                  <p className="manage-title">{genre.title}</p>
                </div>
              </div>
              <span className="manage-cell">{genre.description || '—'}</span>
              <span className="manage-cell">
                {bands.filter((band) => band.genreIds.includes(genre.id)).length}
              </span>
              <div className="user-actions">
                <button className="btn manage-edit" onClick={() => open({ kind: 'genre', id: genre.id })}>
                  <IconPencil size={13} />
                  Edit
                </button>
                <button
                  className="btn manage-edit manage-delete"
                  onClick={() => setDeleting({ kind: 'genre', id: genre.id, title: genre.title })}
                >
                  <IconTrash size={13} />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'musicians' && (
        <div className="manage-list">
          <div className="manage-row manage-row-artist manage-head">
            <span>Musician</span>
            <span>Born</span>
            <span>Bands</span>
            <span />
          </div>
          {musicians.map((musician) => (
            <div className="manage-row manage-row-artist" key={musician.id}>
              <div className="manage-main">
                <Cover
                  title={musician.name}
                  seed={`musician-${musician.id}`}
                  size="sm"
                  shape="round"
                  imageUrl={musician.imageUrl}
                />
                <div className="manage-text">
                  <p className="manage-title">{musician.name}</p>
                </div>
              </div>
              <span className="manage-cell">{formatDate(musician.birthDate)}</span>
              <span className="manage-cell">
                {musician.bandIds
                  .map((bandId) => library.bandById.get(bandId)?.name)
                  .filter(Boolean)
                  .join(', ') || '—'}
              </span>
              <div className="user-actions">
                <button
                  className="btn manage-edit"
                  onClick={() => open({ kind: 'musician', id: musician.id })}
                >
                  <IconPencil size={13} />
                  Edit
                </button>
                <button
                  className="btn manage-edit manage-delete"
                  onClick={() =>
                    setDeleting({ kind: 'musician', id: musician.id, title: musician.name })
                  }
                >
                  <IconTrash size={13} />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editor?.kind === 'track' && (
        <TrackForm
          initial={editingTrack}
          currentAlbumId={editingTrack ? albumForTrack(editingTrack.id)?.id : undefined}
          bands={bands}
          genres={library.genres}
          albums={collections}
          onClose={() => setEditor(null)}
          onSubmit={(draft) => saveTrack(draft, editingTrack?.id)}
          onCreateBand={quickCreateArtist}
          onCreateGenre={quickCreateGenre}
          onCreateCollection={quickCreateRelease}
        />
      )}

      {editor?.kind === 'release' && (
        <ReleaseForm
          initial={editingRelease}
          tracks={tracks}
          bands={bands}
          genres={library.genres}
          onClose={() => setEditor(null)}
          onSubmit={(draft, id) => saveRelease(draft, id ?? editingRelease?.id)}
          ensureRelease={persistRelease}
          onCreateTrack={addTrackToRelease}
          onCreateGenre={quickCreateGenre}
        />
      )}

      {editor?.kind === 'artist' && (
        <ArtistForm
          initial={editingArtist}
          genres={library.genres}
          musicians={library.musicians}
          onClose={() => setEditor(null)}
          onSubmit={(draft) => saveArtist(draft, editingArtist?.id)}
          onCreateGenre={quickCreateGenre}
        />
      )}

      {editor?.kind === 'genre' && (
        <GenreForm
          initial={editingGenre}
          onClose={() => setEditor(null)}
          onSubmit={(draft) => saveGenre(draft, editingGenre?.id)}
        />
      )}

      {editor?.kind === 'musician' && (
        <MusicianForm
          initial={editingMusician}
          onClose={() => setEditor(null)}
          onSubmit={(draft) => saveMusician(draft, editingMusician?.id)}
        />
      )}

      {deleting && (
        <Modal
          eyebrow="Remove from catalogue"
          title={`Remove “${deleting.title}”?`}
          onClose={() => setDeleting(null)}
          footer={
            <>
              <button className="btn btn-danger" onClick={confirmDelete} disabled={busy}>
                {busy ? 'Removing…' : 'Delete'}
              </button>
              <button className="btn btn-quiet" onClick={() => setDeleting(null)} disabled={busy}>
                Keep it
              </button>
            </>
          }
        >
          <p className="muted">{describeDeletion(deleting.kind)}</p>
        </Modal>
      )}
    </>
  );
}

function describeDeletion(kind: EntityKind): string {
  switch (kind) {
    case 'track':
      return 'The track, its audio and subtitle files are removed from storage.';
    case 'release':
      return 'The release is removed, but its tracks stay in the catalogue.';
    case 'artist':
      return 'The artist is removed from the catalogue. This cannot be undone.';
    case 'genre':
      return 'The genre is removed from the catalogue and from artists that use it.';
    case 'musician':
      return 'The musician is removed from the catalogue and from artist lineups.';
  }
}

function describeRelease(
  collection: Collection,
  trackById: Map<number, Track>,
  getBands: (track: Track) => Band[],
) {
  const first = trackById.get(collection.trackIds[0]);
  if (!first) return 'No tracks yet';
  const artists = Array.from(new Set(getBands(first).map((band) => band.name))).join(', ');
  return artists || 'No artist yet';
}

function parseDuration(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return seconds > 0 ? seconds : null;
  }
  const match = trimmed.match(/^(\d+):([0-5]?\d)$/);
  if (!match) return null;
  const seconds = Number(match[1]) * 60 + Number(match[2]);
  return seconds > 0 ? seconds : null;
}

interface TrackFormProps {
  initial?: Track;
  currentAlbumId?: number;
  bands: Band[];
  genres: Genre[];
  albums: Collection[];
  onClose: () => void;
  onSubmit: (draft: TrackDraft) => Promise<void>;
  onCreateBand: (name: string) => Promise<number>;
  onCreateGenre: (title: string) => Promise<number>;
  onCreateCollection: (title: string, collectionType: CollectionType) => Promise<number>;
}

function TrackForm({
  initial,
  currentAlbumId,
  bands,
  genres,
  albums,
  onClose,
  onSubmit,
  onCreateBand,
  onCreateGenre,
  onCreateCollection,
}: TrackFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [duration, setDuration] = useState(initial ? formatDuration(initial.duration) : '');
  const [bandId, setBandId] = useState(String(initial?.bandIds[0] ?? bands[0]?.id ?? ''));
  const [genreIds, setGenreIds] = useState<number[]>(initial?.genreIds ?? []);
  const [collectionId, setCollectionId] = useState(String(currentAlbumId ?? albums[0]?.id ?? ''));
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null);
  const [removeSubtitles, setRemoveSubtitles] = useState(false);
  const [artistOpen, setArtistOpen] = useState(false);
  const [artistName, setArtistName] = useState('');
  const [artistBusy, setArtistBusy] = useState(false);
  const [artistError, setArtistError] = useState<string | null>(null);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [releaseTitle, setReleaseTitle] = useState('');
  const [releaseType, setReleaseType] = useState<CollectionType>('ALBUM');
  const [releaseBusy, setReleaseBusy] = useState(false);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const failureText = (cause: unknown, fallback: string) =>
    cause instanceof Error ? cause.message : fallback;

  const addArtist = async () => {
    const name = artistName.trim();
    if (!name || artistBusy) return;
    setArtistBusy(true);
    setArtistError(null);
    try {
      const id = await onCreateBand(name);
      setBandId(String(id));
      setArtistName('');
      setArtistOpen(false);
    } catch (cause) {
      setArtistError(failureText(cause, 'Could not create the band.'));
    } finally {
      setArtistBusy(false);
    }
  };

  const addRelease = async () => {
    const nextTitle = releaseTitle.trim();
    if (!nextTitle || releaseBusy) return;
    setReleaseBusy(true);
    setReleaseError(null);
    try {
      const id = await onCreateCollection(nextTitle, releaseType);
      setCollectionId(String(id));
      setReleaseTitle('');
      setReleaseOpen(false);
    } catch (cause) {
      setReleaseError(failureText(cause, 'Could not create the release.'));
    } finally {
      setReleaseBusy(false);
    }
  };

  const toggleGenre = (genreId: number) =>
    setGenreIds((current) =>
      current.includes(genreId) ? current.filter((id) => id !== genreId) : [...current, genreId],
    );

  const chooseAudio = (file: File | null) => {
    setAudioFile(file);
    setError(null);
    if (!file) return;
    void probeMediaDuration(file).then((seconds) => {
      if (seconds !== null) setDuration(formatDuration(seconds));
      else setError('Could not read that media file. Try another format.');
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const seconds = parseDuration(duration);
    if (!title.trim()) {
      setError('A track needs a title.');
      return;
    }
    if (!bandId) {
      setError('Choose the artist this track belongs to.');
      return;
    }
    if (!collectionId) {
      setError('Choose the release this track belongs to.');
      return;
    }
    if (!seconds) {
      setError('Duration should look like 4:32 (or seconds).');
      return;
    }
    if (!initial && !audioFile) {
      setError('Choose an audio or video file to upload.');
      return;
    }
    if (subtitleFile && !subtitleFile.name.toLowerCase().endsWith('.vtt')) {
      setError('Subtitles must be a .vtt file.');
      return;
    }
    setBusy(true);
    setError(null);
    setUploadProgress(audioFile ? 0 : null);
    try {
      await onSubmit({
        title,
        duration: seconds,
        bandIds: [Number(bandId)],
        genreIds,
        collectionId: collectionId ? Number(collectionId) : null,
        audioFile,
        subtitleFile,
        removeSubtitles: Boolean(initial) && removeSubtitles && !subtitleFile,
        onProgress: audioFile ? (fraction) => setUploadProgress(fraction) : undefined,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the track.');
      setBusy(false);
      setUploadProgress(null);
    }
  };

  return (
    <Modal
      eyebrow={initial ? 'Edit track' : 'Upload track'}
      title={initial ? `Edit “${initial.title}”` : 'Add a track'}
      onClose={onClose}
      wide
    >
      <form className="form-grid" onSubmit={submit}>
        <div className="form-row">
          <div className="field">
            <label htmlFor="track-title">Title</label>
            <input
              id="track-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="So What"
              maxLength={255}
              autoFocus
              required
            />
          </div>
          <div className="field">
            <label htmlFor="track-duration">Duration</label>
            <input
              id="track-duration"
              className="input"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              placeholder="4:32"
              required
            />
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <div className="field-head">
              <label htmlFor="track-artist">Band</label>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setArtistOpen((open) => !open);
                  setArtistError(null);
                }}
              >
                {artistOpen ? 'Cancel' : '+ New band'}
              </button>
            </div>
            <Select
              id="track-artist"
              value={bandId}
              options={bands.map((band) => ({ value: String(band.id), label: band.name }))}
              onChange={setBandId}
              placeholder={bands.length === 0 ? 'Create a band' : 'Choose a band'}
            />
            {artistOpen && (
              <div className="quick-create">
                <input
                  className="input"
                  value={artistName}
                  onChange={(event) => setArtistName(event.target.value)}
                  placeholder="New band name"
                  maxLength={40}
                  autoFocus
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void addArtist();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={artistBusy || !artistName.trim()}
                  onClick={() => void addArtist()}
                >
                  {artistBusy ? 'Adding…' : 'Add'}
                </button>
              </div>
            )}
            {artistError && <span className="form-error">{artistError}</span>}
          </div>
          <div className="field">
            <div className="field-head">
              <label htmlFor="track-album">Release</label>
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setReleaseOpen((open) => !open);
                  setReleaseError(null);
                }}
              >
                {releaseOpen ? 'Cancel' : '+ New release'}
              </button>
            </div>
            <Select
              id="track-album"
              value={collectionId}
              options={albums.map((album) => ({
                value: String(album.id),
                label: `${album.title} · ${releaseTypeLabel[album.collectionType]}`,
              }))}
              onChange={setCollectionId}
              placeholder={albums.length === 0 ? 'Create a release' : 'Choose a release'}
            />
            {releaseOpen && (
              <div className="quick-create">
                <input
                  className="input"
                  value={releaseTitle}
                  onChange={(event) => setReleaseTitle(event.target.value)}
                  placeholder="New release title"
                  maxLength={40}
                  autoFocus
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void addRelease();
                    }
                  }}
                />
                <select
                  className="select quick-select"
                  value={releaseType}
                  onChange={(event) => setReleaseType(event.target.value as CollectionType)}
                  aria-label="Release type"
                >
                  {(Object.keys(releaseTypeLabel) as CollectionType[]).map((type) => (
                    <option key={type} value={type}>
                      {releaseTypeLabel[type]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={releaseBusy || !releaseTitle.trim()}
                  onClick={() => void addRelease()}
                >
                  {releaseBusy ? 'Adding…' : 'Add'}
                </button>
              </div>
            )}
            {releaseError && <span className="form-error">{releaseError}</span>}
            {!releaseOpen && (
              <span className="hint">
                {albums.length === 0
                  ? 'Every track needs a release. Create one right here.'
                  : 'The release can be an album, single/EP or demo album.'}
              </span>
            )}
          </div>
        </div>

        <div className="field">
          <label>Genres</label>
          <MultiPicker
            items={genres.map((genre) => ({ id: genre.id, label: genre.title }))}
            selectedIds={genreIds}
            onToggle={toggleGenre}
            placeholder="Search genres…"
            emptyText="No genres yet — type a title to create the first one."
            onCreate={onCreateGenre}
            createNoun="genre"
            createMaxLength={40}
          />
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="track-file">
              {initial ? 'Replace audio or video (optional)' : 'Audio or video file'}
            </label>
            <input
              id="track-file"
              type="file"
              accept="audio/mpeg,audio/mp4,audio/flac,audio/x-flac,audio/wav,audio/ogg,video/mp4,video/webm,.mp3,.m4a,.flac,.wav,.ogg,.mp4,.webm"
              className="input-file"
              onChange={(event) => chooseAudio(event.target.files?.[0] ?? null)}
              required={!initial}
            />
            <span className="hint">
              {audioFile
                ? `Selected: ${audioFile.name}`
                : initial
                  ? initial.trackPathId
                    ? 'Media is attached. Choose a file only to replace it.'
                    : 'No media attached yet. Choose a file to add playback.'
                  : 'MP3, M4A, FLAC, WAV, OGG, MP4 or WebM. Duration is read from the file.'}
            </span>
          </div>
          <div className="field">
            <label htmlFor="track-subtitles">Text import — subtitles (.vtt, optional)</label>
            <input
              id="track-subtitles"
              type="file"
              accept=".vtt,text/vtt"
              className="input-file"
              onChange={(event) => {
                setSubtitleFile(event.target.files?.[0] ?? null);
                if (event.target.files?.[0]) setRemoveSubtitles(false);
              }}
            />
            <span className="hint">
              {subtitleFile
                ? `Selected: ${subtitleFile.name}`
                : initial?.subtitlePathId
                  ? 'Text is attached. Choose a .vtt only to replace it.'
                  : 'Optional WebVTT text file for the player.'}
            </span>
            {initial?.subtitlePathId && !subtitleFile && (
              <label className="check-row form-check">
                <input
                  type="checkbox"
                  checked={removeSubtitles}
                  onChange={(event) => setRemoveSubtitles(event.target.checked)}
                />
                <span>Remove existing text</span>
              </label>
            )}
          </div>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy
              ? uploadProgress !== null
                ? `Uploading… ${Math.round(uploadProgress * 100)}%`
                : initial
                  ? 'Saving…'
                  : 'Uploading…'
              : initial
                ? 'Save track'
                : 'Upload track'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface ReleaseFormProps {
  initial?: Collection;
  tracks: Track[];
  bands: Band[];
  genres: Genre[];
  onClose: () => void;
  onSubmit: (draft: CollectionDraft, id?: number) => Promise<void>;
  ensureRelease: (draft: CollectionDraft, id?: number) => Promise<number>;
  onCreateTrack: (draft: TrackDraft) => Promise<number>;
  onCreateGenre: (title: string) => Promise<number>;
}

function ReleaseForm({
  initial,
  tracks,
  bands,
  genres,
  onClose,
  onSubmit,
  ensureRelease,
  onCreateTrack,
  onCreateGenre,
}: ReleaseFormProps) {
  const [releaseId, setReleaseId] = useState<number | undefined>(initial?.id);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '');
  const [collectionType, setCollectionType] = useState<CollectionType>(initial?.collectionType ?? 'ALBUM');
  const [trackIds, setTrackIds] = useState<number[]>(initial?.trackIds ?? []);
  const [trackTitle, setTrackTitle] = useState('');
  const [trackDuration, setTrackDuration] = useState('');
  const [trackBandId, setTrackBandId] = useState(String(bands[0]?.id ?? ''));
  const [trackGenreIds, setTrackGenreIds] = useState<number[]>([]);
  const [trackAudio, setTrackAudio] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [addingTrack, setAddingTrack] = useState(false);
  const [addProgress, setAddProgress] = useState<number | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackNotice, setTrackNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const trackItems = tracks.map((track) => {
    const bandName = bands.find((band) => track.bandIds.includes(band.id))?.name ?? 'No band';
    return { id: track.id, label: track.title, meta: `${bandName} · ${formatDuration(track.duration)}` };
  });

  const toggleTrack = (trackId: number) =>
    setTrackIds((current) =>
      current.includes(trackId) ? current.filter((id) => id !== trackId) : [...current, trackId],
    );

  const toggleTrackGenre = (genreId: number) =>
    setTrackGenreIds((current) =>
      current.includes(genreId) ? current.filter((id) => id !== genreId) : [...current, genreId],
    );

  const draftFor = (ids: number[]): CollectionDraft => ({
    title,
    description,
    imageUrl,
    collectionType,
    trackIds: ids,
  });

  const chooseTrackAudio = (file: File | null) => {
    setTrackAudio(file);
    setTrackError(null);
    if (!file) return;
    void probeMediaDuration(file).then((seconds) => {
      if (seconds !== null) setTrackDuration(formatDuration(seconds));
      else setTrackError('Could not read that media file. Try another format.');
    });
  };

  const addTrack = async () => {
    if (addingTrack) return;
    const seconds = parseDuration(trackDuration);
    if (!title.trim()) {
      setTrackError('Give the release a title before adding tracks.');
      return;
    }
    if (!trackTitle.trim()) {
      setTrackError('A track needs a title.');
      return;
    }
    if (!trackBandId) {
      setTrackError('Choose the band this track belongs to.');
      return;
    }
    if (!seconds) {
      setTrackError('Duration should look like 4:32 (or seconds).');
      return;
    }
    if (!trackAudio) {
      setTrackError('Choose an audio file to upload.');
      return;
    }
    setAddingTrack(true);
    setTrackError(null);
    setTrackNotice(null);
    setAddProgress(0);
    try {
      const savedId = releaseId ?? (await ensureRelease(draftFor(trackIds), undefined));
      if (!releaseId) setReleaseId(savedId);
      const createdTitle = trackTitle.trim();
      const trackId = await onCreateTrack({
        title: createdTitle,
        duration: seconds,
        bandIds: [Number(trackBandId)],
        genreIds: trackGenreIds,
        collectionId: savedId,
        audioFile: trackAudio,
        subtitleFile: null,
        removeSubtitles: false,
        onProgress: (fraction) => setAddProgress(fraction),
      });
      const nextIds = [...trackIds, trackId];
      setTrackIds(nextIds);
      setTrackTitle('');
      setTrackDuration('');
      setTrackAudio(null);
      setTrackGenreIds([]);
      setFileKey((key) => key + 1);
      setTrackNotice(`Added “${createdTitle}” to this release.`);
      try {
        await ensureRelease(draftFor(nextIds), savedId);
      } catch {
        setTrackError('The track was added, but the release could not be updated. Save the release to retry.');
      }
    } catch (cause) {
      setTrackError(cause instanceof Error ? cause.message : 'Could not add the track.');
    } finally {
      setAddingTrack(false);
      setAddProgress(null);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('A release needs a title.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ title, description, imageUrl, collectionType, trackIds }, releaseId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the release.');
      setBusy(false);
    }
  };

  return (
    <Modal
      eyebrow={initial ? 'Edit release' : 'Album with an author'}
      title={initial ? `Edit “${initial.title}”` : 'New release'}
      onClose={onClose}
      wide
    >
      <form className="form-grid" onSubmit={submit}>
        <div className="form-row">
          <div className="field">
            <label htmlFor="release-title">Title</label>
            <input
              id="release-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Kind of Blue"
              maxLength={40}
              autoFocus
              required
            />
          </div>
          <div className="field">
            <label htmlFor="release-type">Type</label>
            <Select
              id="release-type"
              value={collectionType}
              options={(Object.keys(releaseTypeLabel) as CollectionType[]).map((type) => ({
                value: type,
                label: releaseTypeLabel[type],
              }))}
              onChange={(next) => setCollectionType(next as CollectionType)}
            />
          </div>
        </div>

        <div className="field">
          <label>Tracks · {trackIds.length} selected</label>
          <MultiPicker
            items={trackItems}
            selectedIds={trackIds}
            onToggle={toggleTrack}
            placeholder="Search tracks…"
            emptyText="No tracks yet — add one below."
          />
          <span className="hint">
            The release takes its band from the attached tracks. Use the section below to upload new
            tracks without leaving this form.
          </span>
        </div>

        <details className="form-more">
          <summary>Add a track to this release</summary>
          <div className="form-grid">
            <div className="form-row">
              <div className="field">
                <label htmlFor="release-track-title">Track title</label>
                <input
                  id="release-track-title"
                  className="input"
                  value={trackTitle}
                  onChange={(event) => setTrackTitle(event.target.value)}
                  placeholder="So What"
                  maxLength={255}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void addTrack();
                    }
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="release-track-duration">Duration</label>
                <input
                  id="release-track-duration"
                  className="input"
                  value={trackDuration}
                  onChange={(event) => setTrackDuration(event.target.value)}
                  placeholder="4:32"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void addTrack();
                    }
                  }}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="field">
                <label htmlFor="release-track-band">Band</label>
                <Select
                  id="release-track-band"
                  value={trackBandId}
                  options={bands.map((band) => ({ value: String(band.id), label: band.name }))}
                  onChange={setTrackBandId}
                  placeholder={bands.length === 0 ? 'Create a band first' : 'Choose a band'}
                />
              </div>
              <div className="field">
                <label htmlFor="release-track-file">Audio or video file</label>
                <input
                  key={fileKey}
                  id="release-track-file"
                  type="file"
                  accept="audio/mpeg,audio/mp4,audio/flac,audio/x-flac,audio/wav,audio/ogg,video/mp4,video/webm,.mp3,.m4a,.flac,.wav,.ogg,.mp4,.webm"
                  className="input-file"
                  onChange={(event) => chooseTrackAudio(event.target.files?.[0] ?? null)}
                />
                <span className="hint">
                  {trackAudio
                    ? `Selected: ${trackAudio.name}`
                    : 'MP3, M4A, FLAC, WAV, OGG, MP4 or WebM. Duration is read from the file.'}
                </span>
              </div>
            </div>

            <div className="field">
              <label>Genres</label>
              <MultiPicker
                items={genres.map((genre) => ({ id: genre.id, label: genre.title }))}
                selectedIds={trackGenreIds}
                onToggle={toggleTrackGenre}
                placeholder="Search genres…"
                emptyText="No genres yet — type a title to create the first one."
                onCreate={onCreateGenre}
                createNoun="genre"
                createMaxLength={40}
              />
            </div>

            {trackError && (
              <p className="form-error" role="alert">
                {trackError}
              </p>
            )}
            {trackNotice && <p className="hint">{trackNotice}</p>}

            <div className="form-actions">
              <button
                type="button"
                className="btn"
                disabled={addingTrack}
                onClick={() => void addTrack()}
              >
                {addingTrack
                  ? addProgress !== null
                    ? `Uploading… ${Math.round(addProgress * 100)}%`
                    : 'Adding…'
                  : 'Add track'}
              </button>
            </div>
          </div>
        </details>

        <details className="form-more">
          <summary>Cover & description (optional)</summary>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="release-description">Description</label>
              <textarea
                id="release-description"
                className="textarea"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What is this record about?"
                maxLength={255}
              />
            </div>
            <div className="field">
              <label htmlFor="release-image">Cover image URL</label>
              <input
                id="release-image"
                type="url"
                className="input"
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
                placeholder="https://…"
                maxLength={255}
              />
            </div>
          </div>
        </details>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : initial || releaseId ? 'Save release' : 'Create release'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface ArtistFormProps {
  initial?: Band;
  genres: Genre[];
  musicians: Musician[];
  onClose: () => void;
  onSubmit: (draft: BandDraft) => Promise<void>;
  onCreateGenre: (title: string) => Promise<number>;
}

function ArtistForm({ initial, genres, musicians, onClose, onSubmit, onCreateGenre }: ArtistFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [geo, setGeo] = useState(initial?.geo ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '');
  const [genreIds, setGenreIds] = useState<number[]>(initial?.genreIds ?? []);
  const [musicianIds, setMusicianIds] = useState<number[]>(initial?.musicianIds ?? []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggleId = (list: number[], id: number) =>
    list.includes(id) ? list.filter((value) => value !== id) : [...list, id];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('A band needs a name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ name, geo, description, imageUrl, genreIds, musicianIds });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the band.');
      setBusy(false);
    }
  };

  return (
    <Modal
      eyebrow={initial ? 'Edit band' : 'New band'}
      title={initial ? `Edit ${initial.name}` : 'Add a band'}
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <div className="form-row">
          <div className="field">
            <label htmlFor="artist-name">Name</label>
            <input
              id="artist-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Miles Davis Quintet"
              maxLength={40}
              autoFocus
              required
            />
          </div>
          <div className="field">
            <label htmlFor="artist-geo">Based in</label>
            <input
              id="artist-geo"
              className="input"
              value={geo}
              onChange={(event) => setGeo(event.target.value)}
              placeholder="New York, US"
              maxLength={40}
            />
          </div>
        </div>

        <div className="field">
          <label>Genres</label>
          <MultiPicker
            items={genres.map((genre) => ({ id: genre.id, label: genre.title }))}
            selectedIds={genreIds}
            onToggle={(id) => setGenreIds((current) => toggleId(current, id))}
            placeholder="Search genres…"
            emptyText="No genres yet — type a title to create one."
            onCreate={onCreateGenre}
            createNoun="genre"
            createMaxLength={40}
          />
        </div>

        <div className="field">
          <label>Members</label>
          <MultiPicker
            items={musicians.map((musician) => ({ id: musician.id, label: musician.name }))}
            selectedIds={musicianIds}
            onToggle={(id) => setMusicianIds((current) => toggleId(current, id))}
            placeholder="Search musicians…"
            emptyText="No musicians yet — add them under Musicians."
          />
        </div>

        <details className="form-more">
          <summary>Description & image (optional)</summary>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="artist-description">Description</label>
              <textarea
                id="artist-description"
                className="textarea"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="A line about the band."
                maxLength={255}
              />
            </div>
            <div className="field">
              <label htmlFor="artist-image">Image URL</label>
              <input
                id="artist-image"
                type="url"
                className="input"
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
                placeholder="https://…"
                maxLength={255}
              />
            </div>
          </div>
        </details>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : initial ? 'Save band' : 'Add band'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface GenreFormProps {
  initial?: Genre;
  onClose: () => void;
  onSubmit: (draft: GenreDraft) => Promise<void>;
}

function GenreForm({ initial, onClose, onSubmit }: GenreFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('A genre needs a title.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ title, description });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the genre.');
      setBusy(false);
    }
  };

  return (
    <Modal
      eyebrow={initial ? 'Edit genre' : 'New genre'}
      title={initial ? `Edit “${initial.title}”` : 'Add a genre'}
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <div className="field">
          <label htmlFor="genre-title">Title</label>
          <input
            id="genre-title"
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Progressive Metal"
            maxLength={40}
            autoFocus
            required
          />
        </div>

        <div className="field">
          <label htmlFor="genre-description">Description</label>
          <textarea
            id="genre-description"
            className="textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="A line about the genre."
            maxLength={255}
          />
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : initial ? 'Save genre' : 'Add genre'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface MusicianFormProps {
  initial?: Musician;
  onClose: () => void;
  onSubmit: (draft: MusicianDraft) => Promise<void>;
}

function MusicianForm({ initial, onClose, onSubmit }: MusicianFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [birthDate, setBirthDate] = useState(initial?.birthDate?.slice(0, 10) ?? '');
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('A musician needs a name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ name, birthDate, imageUrl });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the musician.');
      setBusy(false);
    }
  };

  return (
    <Modal
      eyebrow={initial ? 'Edit musician' : 'New musician'}
      title={initial ? `Edit ${initial.name}` : 'Add a musician'}
      onClose={onClose}
    >
      <form className="form-grid" onSubmit={submit}>
        <div className="form-row">
          <div className="field">
            <label htmlFor="musician-name">Name</label>
            <input
              id="musician-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Mikael Åkerfeldt"
              maxLength={50}
              autoFocus
              required
            />
          </div>
          <div className="field">
            <label htmlFor="musician-birth">Born</label>
            <input
              id="musician-birth"
              type="date"
              className="input"
              value={birthDate}
              onChange={(event) => setBirthDate(event.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="musician-image">Image URL</label>
          <input
            id="musician-image"
            type="url"
            className="input"
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
            placeholder="https://…"
            maxLength={255}
          />
          <span className="hint">Image uploads are not available yet — paste an external URL.</span>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : initial ? 'Save musician' : 'Add musician'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
