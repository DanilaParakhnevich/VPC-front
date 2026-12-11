import { useState, type FormEvent, type ReactNode } from 'react';
import {
  api,
  type BandDraft,
  type CollectionDraft,
  type GenreDraft,
  type MusicianDraft,
  type TrackDraft,
} from '../api';
import { useAuth } from '../auth';
import { ActionMenu } from '../components/ActionMenu';
import { BulkUploadModal } from '../components/BulkUploadModal';
import { Cover } from '../components/Cover';
import {
  Field,
  FieldRow,
  FormActions,
  FormError,
  FormMore,
  SelectField,
  TextAreaField,
  TextField,
} from '../components/Form';
import { IconPlus } from '../components/Icons';
import { ImageField } from '../components/ImageField';
import { Modal } from '../components/Modal';
import { MultiPicker } from '../components/MultiPicker';
import { PageHead } from '../components/PageHead';
import { Select, type SelectOption } from '../components/Select';
import { collectionTypeLabel, collectionTypeShort } from '../lib/collections';
import { formatDate, formatDuration } from '../lib/format';
import { buildSubtitleVtt, hasTimedText, probeMediaDuration } from '../lib/subtitles';
import { autoLyrics } from '../lib/lyrics';
import { useLibrary } from '../library';
import type { Band, Collection, CollectionType, Genre, Musician, Track } from '../types';

type Tab = 'tracks' | 'releases' | 'artists' | 'genres' | 'musicians';
type EntityKind = 'track' | 'release' | 'artist' | 'genre' | 'musician';
type Editor = { kind: EntityKind; id?: number } | null;

const ASR_LANGUAGE_OPTIONS = [
  { value: '', label: 'Auto-detect' },
  { value: 'ru', label: 'Russian' },
  { value: 'en', label: 'English' },
];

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

export function ManagePage() {
  const { token } = useAuth();
  const library = useLibrary();
  const { tracks, collections, bands, genres, musicians, collectionById, trackById, albumForTrack, getBands, reload } =
    library;
  const [tab, setTab] = useState<Tab>('tracks');
  const [editor, setEditor] = useState<Editor>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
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
        {tab === 'tracks' && (
          <button className="btn btn-quiet" onClick={() => setBulkOpen(true)}>
            Bulk upload
          </button>
        )}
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
        <div className="manage-list manage-list-actions">
          <div className="manage-row manage-head">
            <span>Track</span>
            <span>Bands</span>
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
                <span className="manage-cell">
                  {album ? `${album.title} · ${collectionTypeShort[album.collectionType]}` : '—'}
                </span>
                <ActionMenu
                  label={track.title}
                  onEdit={() => open({ kind: 'track', id: track.id })}
                  onDelete={() => setDeleting({ kind: 'track', id: track.id, title: track.title })}
                />
              </div>
            );
          })}
        </div>
      )}

      {tab === 'releases' && (
        <div className="manage-list manage-list-releases manage-list-actions">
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
              <span className="manage-cell">{collectionTypeLabel[collection.collectionType]}</span>
              <span className="manage-cell">{collection.trackIds.length}</span>
              <ActionMenu
                label={collection.title}
                onEdit={() => open({ kind: 'release', id: collection.id })}
                onDelete={() => setDeleting({ kind: 'release', id: collection.id, title: collection.title })}
              />
            </div>
          ))}
        </div>
      )}

      {tab === 'artists' && (
        <div className="manage-list manage-list-actions">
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
              <ActionMenu
                label={band.name}
                onEdit={() => open({ kind: 'artist', id: band.id })}
                onDelete={() => setDeleting({ kind: 'artist', id: band.id, title: band.name })}
              />
            </div>
          ))}
        </div>
      )}

      {tab === 'genres' && (
        <div className="manage-list manage-list-actions">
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
              <ActionMenu
                label={genre.title}
                onEdit={() => open({ kind: 'genre', id: genre.id })}
                onDelete={() => setDeleting({ kind: 'genre', id: genre.id, title: genre.title })}
              />
            </div>
          ))}
        </div>
      )}

      {tab === 'musicians' && (
        <div className="manage-list manage-list-actions">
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
              <ActionMenu
                label={musician.name}
                onEdit={() => open({ kind: 'musician', id: musician.id })}
                onDelete={() => setDeleting({ kind: 'musician', id: musician.id, title: musician.name })}
              />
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
          onCreateBand={quickCreateArtist}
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

      {bulkOpen && token && (
        <BulkUploadModal
          token={token}
          bands={bands}
          genres={genres}
          albums={collections}
          onClose={() => setBulkOpen(false)}
          onFinished={reload}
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
  const { token } = useAuth();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [bandId, setBandId] = useState(String(initial?.bandIds[0] ?? bands[0]?.id ?? ''));
  const [genreIds, setGenreIds] = useState<number[]>(initial?.genreIds ?? []);
  const [collectionId, setCollectionId] = useState(String(currentAlbumId ?? albums[0]?.id ?? ''));
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null);
  const [lyricsLookup, setLyricsLookup] = useState(true);
  const [lyricsAsr, setLyricsAsr] = useState(false);
  const [lyricsAsrLanguage, setLyricsAsrLanguage] = useState('');
  const [lyricsStage, setLyricsStage] = useState<string | null>(null);
  const [removeSubtitles, setRemoveSubtitles] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const toggleGenre = (genreId: number) =>
    setGenreIds((current) =>
      current.includes(genreId) ? current.filter((id) => id !== genreId) : [...current, genreId],
    );

  const chooseAudio = (file: File | null) => {
    setAudioFile(file);
    setError(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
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
      let resolvedSubtitle = subtitleFile;
      if (!subtitleFile && audioFile && !initial?.subtitlePathId) {
        const bandName = bands.find((band) => String(band.id) === bandId)?.name ?? null;
        const auto = await autoLyrics({
          audio: audioFile,
          artist: bandName,
          title,
          online: lyricsLookup,
          asr: lyricsAsr,
          asrLanguage: lyricsAsrLanguage,
          token,
          onStage: setLyricsStage,
        });
        if (auto.warning) throw new Error(`Lyrics: ${auto.warning} Uncheck ASR to upload without text.`);
        if (auto.vtt) resolvedSubtitle = new File([auto.vtt], 'lyrics.vtt', { type: 'text/vtt' });
      }
      await onSubmit({
        title,
        bandIds: [Number(bandId)],
        genreIds,
        collectionId: collectionId ? Number(collectionId) : null,
        audioFile,
        subtitleFile: resolvedSubtitle,
        removeSubtitles: Boolean(initial) && removeSubtitles && !resolvedSubtitle,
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
        <TrackFields
          idPrefix="track"
          title={title}
          onTitleChange={setTitle}
          autoFocus
          bands={bands}
          bandId={bandId}
          onBandChange={setBandId}
          onCreateBand={onCreateBand}
          genres={genres}
          genreIds={genreIds}
          onToggleGenre={toggleGenre}
          onCreateGenre={onCreateGenre}
          release={{
            mode: 'select',
            value: collectionId,
            options: albums.map((album) => ({
              value: String(album.id),
              label: `${album.title} · ${collectionTypeLabel[album.collectionType]}`,
            })),
            onChange: setCollectionId,
            placeholder: albums.length === 0 ? 'Create a release' : 'Choose a release',
            onCreate: onCreateCollection,
            hint:
              albums.length === 0
                ? 'Every track needs a release. Create one right here.'
                : 'The release can be an album, single/EP or demo album.',
          }}
          mediaLabel={initial ? 'Replace audio or video (optional)' : 'Audio or video file'}
          mediaRequired={!initial}
          audio={audioFile}
          onAudioChange={chooseAudio}
          mediaHint={
            audioFile
              ? `Selected: ${audioFile.name}`
              : initial
                ? initial.trackPathId
                  ? 'Media is attached. Choose a file only to replace it.'
                  : 'No media attached yet. Choose a file to add playback.'
                : 'MP3, M4A, FLAC, WAV, OGG, MP4 or WebM. WAV is converted to FLAC (lossless) in the background.'
          }
          subtitle={subtitleFile}
          onSubtitleChange={(file) => {
            setSubtitleFile(file);
            if (file) setRemoveSubtitles(false);
          }}
          subtitleHint={
            subtitleFile
              ? `Selected: ${subtitleFile.name}`
              : initial?.subtitlePathId
                ? 'Text is attached. Choose a .vtt only to replace it.'
                : 'Optional WebVTT text file for the player.'
          }
          hasExistingSubtitles={Boolean(initial?.subtitlePathId)}
          removeSubtitles={removeSubtitles}
          onRemoveSubtitlesChange={setRemoveSubtitles}
        />

        {(!initial || audioFile) && !initial?.subtitlePathId && (
          <>
            <label className="check-row form-check">
              <input
                type="checkbox"
                checked={lyricsLookup}
                disabled={busy}
                onChange={(event) => setLyricsLookup(event.target.checked)}
              />
              <span>
                Look up missing lyrics online (LRCLIB)
                <span className="hint">Used only when no .vtt is selected.</span>
              </span>
            </label>

            <label className="check-row form-check">
              <input
                type="checkbox"
                checked={lyricsAsr}
                disabled={busy}
                onChange={(event) => setLyricsAsr(event.target.checked)}
              />
              <span>
                Transcribe missing lyrics with ASR
                <span className="hint">
                  Runs on CPU and can take a few minutes per song. Used when nothing above found text.
                </span>
              </span>
            </label>

            {lyricsAsr && (
              <SelectField
                id="track-asr-language"
                label="Spoken language"
                value={lyricsAsrLanguage}
                options={ASR_LANGUAGE_OPTIONS}
                onChange={setLyricsAsrLanguage}
                hint="Pick the language when auto-detect gets it wrong on short songs."
                disabled={busy}
              />
            )}

            {lyricsStage && <p className="hint">{lyricsStage}</p>}
          </>
        )}

        {error && <FormError>{error}</FormError>}

        <FormActions
          label={initial ? 'Save track' : 'Upload track'}
          busy={busy}
          busyLabel={
            uploadProgress !== null
              ? `Uploading… ${Math.round(uploadProgress * 100)}%`
              : initial
                ? 'Saving…'
                : 'Uploading…'
          }
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
}

interface TrackReleaseSelect {
  mode: 'select';
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder: string;
  onCreate?: (title: string, collectionType: CollectionType) => Promise<number>;
  hint: string;
}

interface TrackReleaseFixed {
  mode: 'fixed';
  label: string;
  hint?: string;
}

interface TrackFieldsProps {
  idPrefix: string;
  title: string;
  onTitleChange: (value: string) => void;
  onTitleEnter?: () => void;
  titleRequired?: boolean;
  autoFocus?: boolean;
  bands: Band[];
  bandId: string;
  onBandChange: (value: string) => void;
  onCreateBand?: (name: string) => Promise<number>;
  genres: Genre[];
  genreIds: number[];
  onToggleGenre: (id: number) => void;
  onCreateGenre?: (title: string) => Promise<number>;
  release: TrackReleaseSelect | TrackReleaseFixed;
  mediaLabel: string;
  mediaRequired?: boolean;
  audio: File | null;
  onAudioChange: (file: File | null) => void;
  mediaHint: ReactNode;
  subtitle: File | null;
  onSubtitleChange: (file: File | null) => void;
  subtitleHint: ReactNode;
  hasExistingSubtitles?: boolean;
  removeSubtitles?: boolean;
  onRemoveSubtitlesChange?: (checked: boolean) => void;
  fileKey?: number;
}

function TrackFields({
  idPrefix,
  title,
  onTitleChange,
  onTitleEnter,
  titleRequired = true,
  autoFocus,
  bands,
  bandId,
  onBandChange,
  onCreateBand,
  genres,
  genreIds,
  onToggleGenre,
  onCreateGenre,
  release,
  mediaLabel,
  mediaRequired,
  audio,
  onAudioChange,
  mediaHint,
  subtitle,
  onSubtitleChange,
  subtitleHint,
  hasExistingSubtitles,
  removeSubtitles,
  onRemoveSubtitlesChange,
  fileKey,
}: TrackFieldsProps) {
  const uid = (part: string) => `${idPrefix}-${part}`;
  const [bandOpen, setBandOpen] = useState(false);
  const [bandName, setBandName] = useState('');
  const [bandBusy, setBandBusy] = useState(false);
  const [bandError, setBandError] = useState<string | null>(null);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [releaseTitle, setReleaseTitle] = useState('');
  const [releaseType, setReleaseType] = useState<CollectionType>('ALBUM');
  const [releaseBusy, setReleaseBusy] = useState(false);
  const [releaseError, setReleaseError] = useState<string | null>(null);

  const failureText = (cause: unknown, fallback: string) =>
    cause instanceof Error ? cause.message : fallback;

  const addBand = async () => {
    if (!onCreateBand) return;
    const name = bandName.trim();
    if (!name || bandBusy) return;
    setBandBusy(true);
    setBandError(null);
    try {
      const id = await onCreateBand(name);
      onBandChange(String(id));
      setBandName('');
      setBandOpen(false);
    } catch (cause) {
      setBandError(failureText(cause, 'Could not create the band.'));
    } finally {
      setBandBusy(false);
    }
  };

  const addRelease = async () => {
    if (release.mode !== 'select' || !release.onCreate) return;
    const nextTitle = releaseTitle.trim();
    if (!nextTitle || releaseBusy) return;
    setReleaseBusy(true);
    setReleaseError(null);
    try {
      const id = await release.onCreate(nextTitle, releaseType);
      release.onChange(String(id));
      setReleaseTitle('');
      setReleaseOpen(false);
    } catch (cause) {
      setReleaseError(failureText(cause, 'Could not create the release.'));
    } finally {
      setReleaseBusy(false);
    }
  };

  return (
    <>
      <TextField
        id={uid('title')}
        label="Title"
        value={title}
        onChange={(event) => onTitleChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && onTitleEnter) {
            event.preventDefault();
            onTitleEnter();
          }
        }}
        placeholder="So What"
        maxLength={255}
        autoFocus={autoFocus}
        required={titleRequired}
      />

      <FieldRow>
        <Field
          label="Band"
          htmlFor={uid('band')}
          action={
            onCreateBand && (
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setBandOpen((open) => !open);
                  setBandError(null);
                }}
              >
                {bandOpen ? 'Cancel' : '+ New band'}
              </button>
            )
          }
          error={bandError ?? undefined}
        >
          <Select
            id={uid('band')}
            value={bandId}
            options={bands.map((band) => ({ value: String(band.id), label: band.name }))}
            onChange={onBandChange}
            placeholder={bands.length === 0 ? 'Create a band' : 'Choose a band'}
          />
          {onCreateBand && bandOpen && (
            <div className="quick-create">
              <input
                className="input"
                value={bandName}
                onChange={(event) => setBandName(event.target.value)}
                placeholder="New band name"
                maxLength={40}
                autoFocus
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void addBand();
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-quiet"
                disabled={bandBusy || !bandName.trim()}
                onClick={() => void addBand()}
              >
                {bandBusy ? 'Adding…' : 'Add'}
              </button>
            </div>
          )}
        </Field>

        {release.mode === 'select' ? (
          <Field
            label="Release"
            htmlFor={uid('release')}
            action={
              release.onCreate && (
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
              )
            }
            error={releaseError ?? undefined}
            hint={release.onCreate && releaseOpen ? undefined : release.hint}
          >
            <Select
              id={uid('release')}
              value={release.value}
              options={release.options}
              onChange={release.onChange}
              placeholder={release.placeholder}
            />
            {release.onCreate && releaseOpen && (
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
                  {(Object.keys(collectionTypeLabel) as CollectionType[]).map((type) => (
                    <option key={type} value={type}>
                      {collectionTypeLabel[type]}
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
          </Field>
        ) : (
          <Field label="Release" htmlFor={uid('release')} hint={release.hint}>
            <Select
              id={uid('release')}
              value="current"
              options={[{ value: 'current', label: release.label }]}
              onChange={() => {}}
              disabled
            />
          </Field>
        )}
      </FieldRow>

      <Field label="Genres">
        <MultiPicker
          items={genres.map((genre) => ({ id: genre.id, label: genre.title }))}
          selectedIds={genreIds}
          onToggle={onToggleGenre}
          placeholder="Search genres…"
          emptyText="No genres yet — type a title to create the first one."
          onCreate={onCreateGenre}
          createNoun="genre"
          createMaxLength={40}
        />
      </Field>

      <FieldRow>
        <Field label={mediaLabel} htmlFor={uid('media')} hint={mediaHint}>
          <input
            key={fileKey === undefined ? undefined : `${fileKey}-media`}
            id={uid('media')}
            type="file"
            accept="audio/mpeg,audio/mp4,audio/flac,audio/x-flac,audio/wav,audio/ogg,video/mp4,video/webm,.mp3,.m4a,.flac,.wav,.ogg,.mp4,.webm"
            className="input-file"
            onChange={(event) => onAudioChange(event.target.files?.[0] ?? null)}
            required={mediaRequired}
          />
        </Field>
        <Field
          label="Text import — subtitles (.vtt, optional)"
          htmlFor={uid('subtitles')}
          hint={subtitleHint}
          footer={
            hasExistingSubtitles && !subtitle && onRemoveSubtitlesChange ? (
              <label className="check-row form-check">
                <input
                  type="checkbox"
                  checked={removeSubtitles}
                  onChange={(event) => onRemoveSubtitlesChange(event.target.checked)}
                />
                <span>Remove existing text</span>
              </label>
            ) : undefined
          }
        >
          <input
            key={fileKey === undefined ? undefined : `${fileKey}-subtitles`}
            id={uid('subtitles')}
            type="file"
            accept=".vtt,text/vtt"
            className="input-file"
            onChange={(event) => onSubtitleChange(event.target.files?.[0] ?? null)}
          />
        </Field>
      </FieldRow>
    </>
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
  onCreateBand: (name: string) => Promise<number>;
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
  onCreateBand,
  onCreateGenre,
}: ReleaseFormProps) {
  const { token } = useAuth();
  const [releaseId, setReleaseId] = useState<number | undefined>(initial?.id);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '');
  const [collectionType, setCollectionType] = useState<CollectionType>(initial?.collectionType ?? 'ALBUM');
  const [trackIds, setTrackIds] = useState<number[]>(initial?.trackIds ?? []);
  const [trackTitle, setTrackTitle] = useState('');
  const [trackBandId, setTrackBandId] = useState(String(bands[0]?.id ?? ''));
  const [trackGenreIds, setTrackGenreIds] = useState<number[]>([]);
  const [trackAudio, setTrackAudio] = useState<File | null>(null);
  const [trackSubtitle, setTrackSubtitle] = useState<File | null>(null);
  const [trackText, setTrackText] = useState('');
  const [lyricsLookup, setLyricsLookup] = useState(true);
  const [lyricsAsr, setLyricsAsr] = useState(false);
  const [lyricsAsrLanguage, setLyricsAsrLanguage] = useState('');
  const [lyricsStage, setLyricsStage] = useState<string | null>(null);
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
  };

  const addTrack = async () => {
    if (addingTrack) return;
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
    if (!trackAudio) {
      setTrackError('Choose an audio file to upload.');
      return;
    }
    if (trackSubtitle && !trackSubtitle.name.toLowerCase().endsWith('.vtt')) {
      setTrackError('Subtitles must be a .vtt file.');
      return;
    }
    setAddingTrack(true);
    setTrackError(null);
    setTrackNotice(null);
    setAddProgress(0);
    try {
      const bandName = bands.find((band) => String(band.id) === trackBandId)?.name ?? null;
      let lyricSubtitle: File | null = trackSubtitle;
      let lyricsWarning: string | null = null;
      let lyricsMissed = false;
      const lyricText = trackText.trim();
      if (lyricText) {
        const duration = hasTimedText(lyricText) ? null : await probeMediaDuration(trackAudio);
        const vtt = buildSubtitleVtt(lyricText, duration);
        if (!vtt) throw new Error('The lyrics text is empty.');
        lyricSubtitle = new File([vtt], 'lyrics.vtt', { type: 'text/vtt' });
      } else if (!trackSubtitle) {
        const auto = await autoLyrics({
          audio: trackAudio,
          artist: bandName,
          title: trackTitle.trim(),
          online: lyricsLookup,
          asr: lyricsAsr,
          asrLanguage: lyricsAsrLanguage,
          token,
          onStage: setLyricsStage,
        });
        lyricsWarning = auto.warning;
        lyricsMissed = !auto.vtt && !auto.warning && (lyricsLookup || lyricsAsr);
        if (auto.vtt) lyricSubtitle = new File([auto.vtt], 'lyrics.vtt', { type: 'text/vtt' });
      }
      const savedId = releaseId ?? (await ensureRelease(draftFor(trackIds), undefined));
      if (!releaseId) setReleaseId(savedId);
      const createdTitle = trackTitle.trim();
      const trackId = await onCreateTrack({
        title: createdTitle,
        bandIds: [Number(trackBandId)],
        genreIds: trackGenreIds,
        collectionId: savedId,
        audioFile: trackAudio,
        subtitleFile: lyricSubtitle,
        removeSubtitles: false,
        onProgress: (fraction) => setAddProgress(fraction),
      });
      const nextIds = [...trackIds, trackId];
      setTrackIds(nextIds);
      setTrackTitle('');
      setTrackAudio(null);
      setTrackSubtitle(null);
      setTrackText('');
      setTrackGenreIds([]);
      setFileKey((key) => key + 1);
      setTrackNotice(
        lyricsWarning
          ? `Added “${createdTitle}” without lyrics: ${lyricsWarning}`
          : lyricsMissed
            ? `Added “${createdTitle}” — lyrics were not found. You can paste them later.`
            : `Added “${createdTitle}” to this release.`,
      );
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
        <FieldRow>
          <TextField
            id="release-title"
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Kind of Blue"
            maxLength={40}
            autoFocus
            required
          />
          <SelectField
            id="release-type"
            label="Type"
            value={collectionType}
            options={(Object.keys(collectionTypeLabel) as CollectionType[]).map((type) => ({
              value: type,
              label: collectionTypeLabel[type],
            }))}
            onChange={(next) => setCollectionType(next as CollectionType)}
          />
        </FieldRow>

        <Field
          label={`Tracks · ${trackIds.length} selected`}
          hint="The release takes its band from the attached tracks. Use the section below to upload new tracks without leaving this form."
        >
          <MultiPicker
            items={trackItems}
            selectedIds={trackIds}
            onToggle={toggleTrack}
            placeholder="Search tracks…"
            emptyText="No tracks yet — add one below."
          />
        </Field>

        <FormMore summary="Add a track to this release">
          <TrackFields
            idPrefix="release-track"
            title={trackTitle}
            onTitleChange={setTrackTitle}
            onTitleEnter={() => void addTrack()}
            titleRequired={false}
            bands={bands}
            bandId={trackBandId}
            onBandChange={setTrackBandId}
            onCreateBand={onCreateBand}
            genres={genres}
            genreIds={trackGenreIds}
            onToggleGenre={toggleTrackGenre}
            onCreateGenre={onCreateGenre}
            release={{
              mode: 'fixed',
              label: title.trim() || 'This release',
              hint: 'New tracks are added to this release.',
            }}
            mediaLabel="Audio or video file"
            audio={trackAudio}
            onAudioChange={chooseTrackAudio}
            mediaHint={
              trackAudio
                ? `Selected: ${trackAudio.name}`
                : 'MP3, M4A, FLAC, WAV, OGG, MP4 or WebM. WAV is converted to FLAC (lossless) in the background.'
            }
            subtitle={trackSubtitle}
            onSubtitleChange={setTrackSubtitle}
            subtitleHint={
              trackSubtitle
                ? `Selected: ${trackSubtitle.name}`
                : 'Optional WebVTT text file for the player.'
            }
            fileKey={fileKey}
          />

          <TextAreaField
            id="release-track-text"
            label="Lyrics / subtitles text (optional)"
            rows={4}
            value={trackText}
            onChange={(event) => setTrackText(event.target.value)}
            placeholder={'Song text, WebVTT or LRC, e.g. [00:12.50] first line'}
            hint="Plain lines are spread evenly across the uploaded track. WebVTT and LRC keep their own timings."
          />

          <label className="check-row form-check">
            <input
              type="checkbox"
              checked={lyricsLookup}
              disabled={addingTrack}
              onChange={(event) => setLyricsLookup(event.target.checked)}
            />
            <span>
              Look up missing lyrics online (LRCLIB)
              <span className="hint">
                Used only when no text is pasted and no .vtt is selected.
              </span>
            </span>
          </label>

          <label className="check-row form-check">
            <input
              type="checkbox"
              checked={lyricsAsr}
              disabled={addingTrack}
              onChange={(event) => setLyricsAsr(event.target.checked)}
            />
            <span>
              Transcribe missing lyrics with ASR
              <span className="hint">
                Runs on CPU and can take a few minutes per song. Used when nothing above found text.
              </span>
            </span>
          </label>

          {lyricsAsr && (
            <SelectField
              id="release-track-asr-language"
              label="Spoken language"
              value={lyricsAsrLanguage}
              options={ASR_LANGUAGE_OPTIONS}
              onChange={setLyricsAsrLanguage}
              hint="Pick the language when auto-detect gets it wrong on short songs."
              disabled={addingTrack}
            />
          )}

          {lyricsStage && <p className="hint">{lyricsStage}</p>}

          {trackError && <FormError>{trackError}</FormError>}
          {trackNotice && <p className="hint">{trackNotice}</p>}

          <FormActions
            type="button"
            variant="default"
            label="Add track"
            busy={addingTrack}
            busyLabel={
              addProgress !== null ? `Uploading… ${Math.round(addProgress * 100)}%` : 'Adding…'
            }
            onClick={() => void addTrack()}
          />
        </FormMore>

        <FormMore summary="Cover & description (optional)">
          <TextAreaField
            id="release-description"
            label="Description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is this record about?"
            maxLength={255}
          />
          <Field label="Cover image">
            <ImageField value={imageUrl} onChange={setImageUrl} title={title} />
          </Field>
        </FormMore>

        {error && <FormError>{error}</FormError>}

        <FormActions
          label={initial || releaseId ? 'Save release' : 'Create release'}
          busy={busy}
          onCancel={onClose}
        />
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
        <FieldRow>
          <TextField
            id="artist-name"
            label="Name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Miles Davis Quintet"
            maxLength={40}
            autoFocus
            required
          />
          <TextField
            id="artist-geo"
            label="Based in"
            value={geo}
            onChange={(event) => setGeo(event.target.value)}
            placeholder="New York, US"
            maxLength={40}
          />
        </FieldRow>

        <Field label="Genres">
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
        </Field>

        <Field label="Members">
          <MultiPicker
            items={musicians.map((musician) => ({ id: musician.id, label: musician.name }))}
            selectedIds={musicianIds}
            onToggle={(id) => setMusicianIds((current) => toggleId(current, id))}
            placeholder="Search musicians…"
            emptyText="No musicians yet — add them under Musicians."
          />
        </Field>

        <Field label="Image (optional)">
          <ImageField value={imageUrl} onChange={setImageUrl} title={name} shape="round" preset="avatar" />
        </Field>

        <FormMore summary="Description (optional)">
          <TextAreaField
            id="artist-description"
            label="Description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="A line about the band."
            maxLength={255}
          />
        </FormMore>

        {error && <FormError>{error}</FormError>}

        <FormActions
          label={initial ? 'Save band' : 'Add band'}
          busy={busy}
          onCancel={onClose}
        />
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
        <TextField
          id="genre-title"
          label="Title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Progressive Metal"
          maxLength={40}
          autoFocus
          required
        />

        <TextAreaField
          id="genre-description"
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="A line about the genre."
          maxLength={255}
        />

        {error && <FormError>{error}</FormError>}

        <FormActions
          label={initial ? 'Save genre' : 'Add genre'}
          busy={busy}
          onCancel={onClose}
        />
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
        <FieldRow>
          <TextField
            id="musician-name"
            label="Name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Mikael Åkerfeldt"
            maxLength={50}
            autoFocus
            required
          />
          <TextField
            id="musician-birth"
            type="date"
            label="Born"
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
          />
        </FieldRow>

        <Field label="Image">
          <ImageField value={imageUrl} onChange={setImageUrl} title={name} shape="round" preset="avatar" />
        </Field>

        {error && <FormError>{error}</FormError>}

        <FormActions
          label={initial ? 'Save musician' : 'Add musician'}
          busy={busy}
          onCancel={onClose}
        />
      </form>
    </Modal>
  );
}
