import { useMemo, useState, type FormEvent } from 'react';
import { api, type BandDraft, type CollectionDraft, type TrackDraft } from '../api';
import { useAuth } from '../auth';
import { Cover } from '../components/Cover';
import { IconPencil, IconPlus, IconTrash } from '../components/Icons';
import { Modal } from '../components/Modal';
import { PageHead } from '../components/PageHead';
import { Select } from '../components/Select';
import { formatDuration } from '../lib/format';
import { useLibrary } from '../library';
import type { Band, Collection, CollectionType, Genre, Musician, Track } from '../types';

type Tab = 'tracks' | 'releases' | 'artists';
type Editor =
  | { kind: 'track'; id?: number }
  | { kind: 'release'; id?: number }
  | { kind: 'artist'; id?: number }
  | null;

type DeleteTarget = { kind: 'track' | 'release' | 'artist'; id: number; title: string };

const tabLabels: Record<Tab, string> = {
  tracks: 'Tracks',
  releases: 'Releases',
  artists: 'Artists',
};

const releaseTypeLabel: Record<CollectionType, string> = {
  ALBUM: 'Album',
  SINGLE_OR_EP: 'Single / EP',
  DEMO_ALBUM: 'Demo album',
};

export function ManagePage() {
  const { token } = useAuth();
  const library = useLibrary();
  const { tracks, collections, bands, collectionById, trackById, albumForTrack, getBands, reload } = library;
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
      else await api.deleteBand(token, deleting.id);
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
    await api.saveTrack(token, draft, id);
    await reload();
    setEditor(null);
  };

  const saveRelease = async (draft: CollectionDraft, id?: number) => {
    if (!token) throw new Error('You are not signed in.');
    await api.saveCollection(token, draft, id);
    await reload();
    setEditor(null);
  };

  const saveArtist = async (draft: BandDraft, id?: number) => {
    if (!token) throw new Error('You are not signed in.');
    await api.saveBand(token, draft, id);
    await reload();
    setEditor(null);
  };

  const editingTrack = editor?.kind === 'track' && editor.id ? trackById.get(editor.id) : undefined;
  const editingRelease =
    editor?.kind === 'release' && editor.id ? collectionById.get(editor.id) : undefined;
  const editingArtist = editor?.kind === 'artist' && editor.id ? library.bandById.get(editor.id) : undefined;

  return (
    <>
      <PageHead
        eyebrow="Curator tools"
        title="Manage"
        description="Upload music and keep the catalog in shape. Albums take their artist from the tracks on them."
      >
        <button
          className="btn btn-primary"
          onClick={() =>
            open(
              tab === 'tracks'
                ? { kind: 'track' }
                : tab === 'releases'
                  ? { kind: 'release' }
                  : { kind: 'artist' },
            )
          }
        >
          <IconPlus size={15} />
          {tab === 'tracks' ? 'Upload track' : tab === 'releases' ? 'New release' : 'New artist'}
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
                  <Cover title={track.title} seed={`track-${track.id}`} size="sm" />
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
                <Cover title={collection.title} seed={`album-${collection.id}`} size="sm" />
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
            <span>Artist</span>
            <span>Based in</span>
            <span>Genres</span>
            <span />
          </div>
          {bands.map((band) => (
            <div className="manage-row manage-row-artist" key={band.id}>
              <div className="manage-main">
                <Cover title={band.name} seed={`artist-${band.id}`} size="sm" shape="round" />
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

      {editor?.kind === 'track' && (
        <TrackForm
          initial={editingTrack}
          currentAlbumId={editingTrack ? albumForTrack(editingTrack.id)?.id : undefined}
          bands={bands}
          genres={library.genres}
          albums={collections}
          onClose={() => setEditor(null)}
          onSubmit={(draft) => saveTrack(draft, editingTrack?.id)}
        />
      )}

      {editor?.kind === 'release' && (
        <ReleaseForm
          initial={editingRelease}
          tracks={tracks}
          bands={bands}
          onClose={() => setEditor(null)}
          onSubmit={(draft) => saveRelease(draft, editingRelease?.id)}
        />
      )}

      {editor?.kind === 'artist' && (
        <ArtistForm
          initial={editingArtist}
          genres={library.genres}
          musicians={library.musicians}
          onClose={() => setEditor(null)}
          onSubmit={(draft) => saveArtist(draft, editingArtist?.id)}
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
          <p className="muted">
            {deleting.kind === 'track'
              ? 'The track, its audio and subtitle files are removed from storage.'
              : deleting.kind === 'release'
                ? 'The release is removed, but its tracks stay in the catalogue.'
                : 'The artist is removed from the catalogue. This cannot be undone.'}
          </p>
        </Modal>
      )}
    </>
  );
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
}

function TrackForm({ initial, currentAlbumId, bands, genres, albums, onClose, onSubmit }: TrackFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [duration, setDuration] = useState(initial ? formatDuration(initial.duration) : '');
  const [bandId, setBandId] = useState(String(initial?.bandIds[0] ?? bands[0]?.id ?? ''));
  const [genreIds, setGenreIds] = useState<number[]>(initial?.genreIds ?? []);
  const [collectionId, setCollectionId] = useState(String(currentAlbumId ?? ''));
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggleGenre = (genreId: number) =>
    setGenreIds((current) =>
      current.includes(genreId) ? current.filter((id) => id !== genreId) : [...current, genreId],
    );

  const chooseAudio = (file: File | null) => {
    setAudioFile(file);
    setError(null);
    if (!file) return;
    const url = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.src = url;
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration) && probe.duration > 0) {
        setDuration(formatDuration(Math.round(probe.duration)));
      }
      URL.revokeObjectURL(url);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      setError('Could not read that audio file. Try another format.');
    };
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
    if (!seconds) {
      setError('Duration should look like 4:32 (or seconds).');
      return;
    }
    if (!initial) {
      if (!audioFile) {
        setError('Choose an audio file to upload.');
        return;
      }
      if (!subtitleFile) {
        setError('Upload a WebVTT (.vtt) subtitles file with the audio.');
        return;
      }
      if (!subtitleFile.name.toLowerCase().endsWith('.vtt')) {
        setError('Subtitles must be a .vtt file.');
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        title,
        duration: seconds,
        bandIds: [Number(bandId)],
        genreIds,
        collectionId: collectionId ? Number(collectionId) : null,
        audioFile,
        subtitleFile,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the track.');
      setBusy(false);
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
            <label htmlFor="track-artist">Artist</label>
            <Select
              id="track-artist"
              value={bandId}
              options={bands.map((band) => ({ value: String(band.id), label: band.name }))}
              onChange={setBandId}
              placeholder="Choose an artist"
            />
          </div>
          <div className="field">
            <label htmlFor="track-album">Album</label>
            <Select
              id="track-album"
              value={collectionId}
              options={[
                { value: '', label: 'No album (standalone)' },
                ...albums.map((album) => ({ value: String(album.id), label: album.title })),
              ]}
              onChange={setCollectionId}
            />
          </div>
        </div>

        <div className="field">
          <label>Genres</label>
          <div className="chips form-chips">
            {genres.map((genre) => (
              <button
                type="button"
                key={genre.id}
                className={`chip${genreIds.includes(genre.id) ? ' is-active' : ''}`}
                onClick={() => toggleGenre(genre.id)}
              >
                {genre.title}
              </button>
            ))}
          </div>
        </div>

        {!initial && (
          <div className="form-row">
            <div className="field">
              <label htmlFor="track-file">Audio file</label>
              <input
                id="track-file"
                type="file"
                accept="audio/mpeg,audio/mp4,audio/flac,audio/x-flac,audio/wav,audio/ogg,.mp3,.m4a,.flac,.wav,.ogg"
                className="input-file"
                onChange={(event) => chooseAudio(event.target.files?.[0] ?? null)}
                required
              />
              <span className="hint">
                {audioFile
                  ? `Selected: ${audioFile.name}`
                  : 'MP3, M4A, FLAC, WAV or OGG. Duration is read from the file.'}
              </span>
            </div>
            <div className="field">
              <label htmlFor="track-subtitles">Subtitles (.vtt)</label>
              <input
                id="track-subtitles"
                type="file"
                accept=".vtt,text/vtt"
                className="input-file"
                onChange={(event) => setSubtitleFile(event.target.files?.[0] ?? null)}
                required
              />
              <span className="hint">
                {subtitleFile ? `Selected: ${subtitleFile.name}` : 'Required WebVTT file for the player.'}
              </span>
            </div>
          </div>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy
              ? initial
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
  onClose: () => void;
  onSubmit: (draft: CollectionDraft) => Promise<void>;
}

function ReleaseForm({ initial, tracks, bands, onClose, onSubmit }: ReleaseFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [collectionType, setCollectionType] = useState<CollectionType>(initial?.collectionType ?? 'ALBUM');
  const [trackIds, setTrackIds] = useState<number[]>(initial?.trackIds ?? []);
  const [artistFilter, setArtistFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const artists = useMemo(() => {
    const seen = new Set<number>();
    for (const track of tracks) {
      for (const bandId of track.bandIds) seen.add(bandId);
    }
    return Array.from(seen);
  }, [tracks]);

  const visibleTracks = tracks.filter(
    (track) => !artistFilter || track.bandIds.includes(Number(artistFilter)),
  );

  const toggleTrack = (trackId: number) =>
    setTrackIds((current) =>
      current.includes(trackId) ? current.filter((id) => id !== trackId) : [...current, trackId],
    );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError('A release needs a title.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ title, description, collectionType, trackIds });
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
          <label htmlFor="release-description">Description</label>
          <textarea
            id="release-description"
            className="textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is this record about?"
            maxLength={300}
          />
        </div>

        <div className="field">
          <label htmlFor="release-artist">Author</label>
          <Select
            id="release-artist"
            value={artistFilter}
            options={[
              { value: '', label: 'All artists' },
              ...artists.map((bandId) => ({
                value: String(bandId),
                label: bands.find((band) => band.id === bandId)?.name ?? `Artist #${bandId}`,
              })),
            ]}
            onChange={setArtistFilter}
          />
          <span className="hint">
            Pick the author, then attach their tracks. The release takes its artist from the tracks.
          </span>
        </div>

        <div className="field">
          <label>Tracks · {trackIds.length} selected</label>
          <div className="check-list">
            {visibleTracks.map((track) => (
              <label key={track.id} className="check-row">
                <input
                  type="checkbox"
                  checked={trackIds.includes(track.id)}
                  onChange={() => toggleTrack(track.id)}
                />
                <span className="check-title">{track.title}</span>
                <span className="check-meta">{formatDuration(track.duration)}</span>
              </label>
            ))}
            {visibleTracks.length === 0 && <p className="muted">No tracks for this artist yet.</p>}
          </div>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : initial ? 'Save release' : 'Create release'}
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
}

function ArtistForm({ initial, genres, musicians, onClose, onSubmit }: ArtistFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [geo, setGeo] = useState(initial?.geo ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [genreIds, setGenreIds] = useState<number[]>(initial?.genreIds ?? []);
  const [musicianIds, setMusicianIds] = useState<number[]>(initial?.musicianIds ?? []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggle = (id: number, current: number[], apply: (next: number[]) => void) =>
    apply(current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('An artist needs a name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ name, geo, description, genreIds, musicianIds });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the artist.');
      setBusy(false);
    }
  };

  return (
    <Modal
      eyebrow={initial ? 'Edit artist' : 'New artist'}
      title={initial ? `Edit ${initial.name}` : 'Add an artist'}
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
              placeholder="Miles Davis"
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
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="artist-description">Description</label>
          <textarea
            id="artist-description"
            className="textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="A line about the artist."
            maxLength={300}
          />
        </div>

        <div className="field">
          <label>Genres</label>
          <div className="chips form-chips">
            {genres.map((genre) => (
              <button
                type="button"
                key={genre.id}
                className={`chip${genreIds.includes(genre.id) ? ' is-active' : ''}`}
                onClick={() => toggle(genre.id, genreIds, setGenreIds)}
              >
                {genre.title}
              </button>
            ))}
            {genres.length === 0 && <p className="muted">No genres in the catalogue yet.</p>}
          </div>
        </div>

        <div className="field">
          <label>Members</label>
          <div className="chips form-chips">
            {musicians.map((musician) => (
              <button
                type="button"
                key={musician.id}
                className={`chip${musicianIds.includes(musician.id) ? ' is-active' : ''}`}
                onClick={() => toggle(musician.id, musicianIds, setMusicianIds)}
              >
                {musician.name}
              </button>
            ))}
            {musicians.length === 0 && <p className="muted">No musicians in the catalogue yet.</p>}
          </div>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : initial ? 'Save artist' : 'Add artist'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
