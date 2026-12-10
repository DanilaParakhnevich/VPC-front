import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Field, FieldRow, FormActions, FormError, TextField } from '../components/Form';
import { IconDownload, IconPause, IconPlay, IconPlus, IconTrash, IconVideo } from '../components/Icons';
import { Modal } from '../components/Modal';
import { PageHead } from '../components/PageHead';
import { Select } from '../components/Select';
import { formatBytes, formatEta, formatSpeed } from '../lib/format';
import { parseVideoName } from '../lib/videoNames';
import type { Series, Torrent } from '../types';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'downloading', label: 'Downloading' },
  { value: 'completed', label: 'Completed' },
  { value: 'paused', label: 'Paused' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'stalled', label: 'Stalled' },
  { value: 'errored', label: 'Errored' },
] as const;

type Filter = (typeof FILTERS)[number]['value'];

function isPaused(torrent: Torrent): boolean {
  return /paused|stopped/i.test(torrent.state);
}

function isComplete(torrent: Torrent): boolean {
  return torrent.progress >= 1 || /uploading|stalledUP|queuedUP|pausedUP|stoppedUP/i.test(torrent.state);
}

function stateLabel(torrent: Torrent): string {
  if (torrent.progress >= 1) return 'Completed';
  return torrent.state.replace(/([a-z])([A-Z])/g, '$1 $2');
}

interface DownloadDraft {
  mode: 'magnet' | 'file';
  magnet: string;
  file: File | null;
  paused: boolean;
}

interface DownloadFormProps {
  onClose: () => void;
  onSubmit: (draft: DownloadDraft) => Promise<void>;
}

function DownloadForm({ onClose, onSubmit }: DownloadFormProps) {
  const [mode, setMode] = useState<'magnet' | 'file'>('magnet');
  const [magnet, setMagnet] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onSubmit({ mode, magnet, file, paused });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not add the torrent.');
      setBusy(false);
    }
  };

  return (
    <Modal title="Add a download" eyebrow="Torrent" onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <div className="chips">
          <button
            type="button"
            className={`chip${mode === 'magnet' ? ' is-active' : ''}`}
            onClick={() => setMode('magnet')}
          >
            Magnet link
          </button>
          <button
            type="button"
            className={`chip${mode === 'file' ? ' is-active' : ''}`}
            onClick={() => setMode('file')}
          >
            .torrent file
          </button>
        </div>

        {mode === 'magnet' ? (
          <Field label="Magnet link" htmlFor="download-magnet">
            <textarea
              id="download-magnet"
              className="textarea"
              rows={3}
              value={magnet}
              onChange={(event) => setMagnet(event.target.value)}
              placeholder="magnet:?xt=urn:btih:…"
              required
            />
          </Field>
        ) : (
          <Field
            label="Torrent file"
            htmlFor="download-file"
            hint={file ? `Selected: ${file.name}` : 'A .torrent file from your disk.'}
          >
            <input
              id="download-file"
              type="file"
              accept=".torrent,application/x-bittorrent"
              className="input-file"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              required
            />
          </Field>
        )}

        <label className="check-row form-check">
          <input
            type="checkbox"
            checked={paused}
            onChange={(event) => setPaused(event.target.checked)}
          />
          <span>Add paused</span>
        </label>

        <p className="hint">
          Files land in the server&apos;s downloads folder. Once a torrent finishes, add it to
          the library from this page.
        </p>

        {error && <FormError>{error}</FormError>}
        <FormActions busy={busy} label="Add download" onCancel={onClose} cancelDisabled={busy} />
      </form>
    </Modal>
  );
}

type ImportStage = 'importing' | 'creating' | null;

interface ImportFormProps {
  torrent: Torrent;
  onClose: () => void;
}

function ImportTorrentForm({ torrent, onClose }: ImportFormProps) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const parsed = useMemo(() => parseVideoName(torrent.name), [torrent.name]);
  const [mode, setMode] = useState<'movie' | 'episode'>(parsed.isEpisode ? 'episode' : 'movie');
  const [title, setTitle] = useState(parsed.title);
  const [year, setYear] = useState(parsed.year ? String(parsed.year) : '');
  const [seriesList, setSeriesList] = useState<Series[]>([]);
  const [seriesId, setSeriesId] = useState('new');
  const [seriesTitle, setSeriesTitle] = useState(parsed.title);
  const [seasonNumber, setSeasonNumber] = useState(parsed.season ? String(parsed.season) : '1');
  const [episodeNumber, setEpisodeNumber] = useState(parsed.episode ? String(parsed.episode) : '1');
  const [episodeTitle, setEpisodeTitle] = useState(parsed.episodeTitle ?? '');
  const [stage, setStage] = useState<ImportStage>(null);
  const [error, setError] = useState<string | null>(null);
  const importedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api
      .getSeriesList(token)
      .then((list) => setSeriesList(list))
      .catch(() => undefined);
  }, [token]);

  const seriesOptions = [
    { value: 'new', label: 'Create a new series' },
    ...seriesList.map((entry) => ({ value: String(entry.id), label: entry.title })),
  ];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) {
      setError('You are not signed in.');
      return;
    }
    setError(null);

    const releaseYear = year.trim() ? Number(year) : null;
    const season = Number(seasonNumber);
    const episode = Number(episodeNumber);

    if (mode === 'movie' && title.trim().length === 0) {
      setError('A film needs a title.');
      return;
    }
    if (mode === 'episode') {
      if (seriesId === 'new' && seriesTitle.trim().length === 0) {
        setError('A series needs a title.');
        return;
      }
      if (!Number.isInteger(season) || season < 1 || !Number.isInteger(episode) || episode < 1) {
        setError('Season and episode numbers must be 1 or higher.');
        return;
      }
    }

    try {
      let videoKey = importedKeyRef.current;
      if (!videoKey) {
        setStage('importing');
        const imported = await api.importDownload(token, torrent.hash);
        videoKey = imported.videoKey;
        importedKeyRef.current = videoKey;
      }
      setStage('creating');

      if (mode === 'movie') {
        const movie = await api.createMovie(token, {
          title: title.trim(),
          description: '',
          releaseYear,
          posterUrl: '',
          backdropUrl: '',
        });
        try {
          await api.attachMovieMedia(token, movie.id, { videoKey });
        } catch (cause) {
          await api.deleteMovie(token, movie.id).catch(() => undefined);
          throw cause;
        }
        navigate(`/videos/movies/${movie.id}`);
      } else {
        let targetSeriesId: number;
        if (seriesId === 'new') {
          const created = await api.createSeries(token, {
            title: seriesTitle.trim(),
            description: '',
            startYear: releaseYear,
            endYear: null,
            posterUrl: '',
            backdropUrl: '',
          });
          targetSeriesId = created.id;
        } else {
          targetSeriesId = Number(seriesId);
        }
        const seasons = await api.getSeasons(token, targetSeriesId);
        let seasonRecord = seasons.find((entry) => entry.number === season);
        if (!seasonRecord) {
          seasonRecord = await api.createSeason(token, {
            seriesId: targetSeriesId,
            number: season,
            title: '',
            posterUrl: '',
          });
        }
        const created = await api.createEpisode(token, {
          seasonId: seasonRecord.id,
          number: episode,
          title: episodeTitle.trim() || `Episode ${episodeNumber}`,
          description: '',
        });
        try {
          await api.attachEpisodeMedia(token, created.id, { videoKey });
        } catch (cause) {
          await api.deleteEpisode(token, created.id).catch(() => undefined);
          throw cause;
        }
        navigate(`/videos/series/${targetSeriesId}`);
      }
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not import the download.');
      setStage(null);
    }
  };

  return (
    <Modal title="Add to library" eyebrow="Download" onClose={stage ? () => undefined : onClose}>
      <form className="form-grid" onSubmit={submit}>
        <p className="hint">{torrent.name}</p>

        <div className="chips">
          <button
            type="button"
            className={`chip${mode === 'movie' ? ' is-active' : ''}`}
            onClick={() => setMode('movie')}
            disabled={stage !== null}
          >
            Film
          </button>
          <button
            type="button"
            className={`chip${mode === 'episode' ? ' is-active' : ''}`}
            onClick={() => setMode('episode')}
            disabled={stage !== null}
          >
            Episode
          </button>
        </div>

        {mode === 'movie' ? (
          <FieldRow>
            <TextField
              id="import-title"
              label="Title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              required
            />
            <TextField
              id="import-year"
              type="number"
              label="Release year"
              value={year}
              onChange={(event) => setYear(event.target.value)}
              min={1880}
              max={2100}
              placeholder="2014"
            />
          </FieldRow>
        ) : (
          <>
            <Field label="Series" htmlFor="import-series">
              <Select
                id="import-series"
                value={seriesId}
                options={seriesOptions}
                onChange={setSeriesId}
                disabled={stage !== null}
              />
            </Field>
            {seriesId === 'new' ? (
              <TextField
                id="import-series-title"
                label="Series title"
                value={seriesTitle}
                onChange={(event) => setSeriesTitle(event.target.value)}
                maxLength={120}
                required
              />
            ) : null}
            <FieldRow>
              <TextField
                id="import-season"
                type="number"
                label="Season"
                value={seasonNumber}
                onChange={(event) => setSeasonNumber(event.target.value)}
                min={1}
                max={100}
                required
              />
              <TextField
                id="import-episode"
                type="number"
                label="Episode"
                value={episodeNumber}
                onChange={(event) => setEpisodeNumber(event.target.value)}
                min={1}
                max={1000}
                required
              />
            </FieldRow>
            <TextField
              id="import-episode-title"
              label="Episode title"
              value={episodeTitle}
              onChange={(event) => setEpisodeTitle(event.target.value)}
              placeholder={`Episode ${episodeNumber}`}
              maxLength={120}
            />
          </>
        )}

        <p className="hint">
          The file is copied from the server into storage; a large release can take a minute,
          then it is probed and packaged like a normal upload.
        </p>

        {error && <FormError>{error}</FormError>}
        <FormActions
          busy={stage !== null}
          busyLabel={stage === 'importing' ? 'Copying the file…' : 'Creating the entry…'}
          label="Add to library"
          onCancel={onClose}
          cancelDisabled={stage !== null}
        />
      </form>
    </Modal>
  );
}

export function DownloadsPage() {
  const { token } = useAuth();
  const [filter, setFilter] = useState<Filter>('all');
  const [torrents, setTorrents] = useState<Torrent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyHash, setBusyHash] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState<Torrent | null>(null);
  const [deleting, setDeleting] = useState<Torrent | null>(null);
  const [deleteFiles, setDeleteFiles] = useState(false);
  const filterRef = useRef(filter);
  filterRef.current = filter;

  const load = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (!silent) setLoading(true);
      try {
        const next = await api.getDownloads(token, filterRef.current);
        setTorrents(next);
        setError(null);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not load the downloads.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(true), 5_000);
    return () => window.clearInterval(timer);
  }, [load, filter]);

  const add = async (draft: DownloadDraft) => {
    if (!token) throw new Error('You are not signed in.');
    const options = { paused: draft.paused };
    if (draft.mode === 'magnet') {
      await api.addMagnet(token, { ...options, magnet: draft.magnet });
    } else {
      if (!draft.file) throw new Error('Pick a .torrent file.');
      await api.addTorrentFile(token, draft.file, options);
    }
    setAdding(false);
    await load(true);
  };

  const togglePause = async (torrent: Torrent) => {
    if (!token) return;
    setBusyHash(torrent.hash);
    try {
      if (isPaused(torrent)) await api.resumeDownload(token, torrent.hash);
      else await api.pauseDownload(token, torrent.hash);
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not change the torrent state.');
    } finally {
      setBusyHash(null);
    }
  };

  const remove = async () => {
    if (!token || !deleting) return;
    setBusyHash(deleting.hash);
    try {
      await api.deleteDownload(token, deleting.hash, deleteFiles);
      setDeleting(null);
      await load(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove the torrent.');
    } finally {
      setBusyHash(null);
    }
  };

  return (
    <>
      <PageHead eyebrow="Server downloads" title="Downloads">
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          <IconPlus size={15} />
          Add torrent
        </button>
      </PageHead>

      <div className="chips downloads-filters">
        {FILTERS.map((entry) => (
          <button
            key={entry.value}
            type="button"
            className={`chip${filter === entry.value ? ' is-active' : ''}`}
            onClick={() => setFilter(entry.value)}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="placeholder-panel">
          <p className="form-error">{error}</p>
          <button className="btn" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {loading && <p className="muted">Loading downloads…</p>}

      {!loading && !error && torrents.length === 0 && (
        <p className="empty">Nothing here. Add a magnet link or a .torrent file to start downloading.</p>
      )}

      <div className="download-list">
        {torrents.map((torrent) => {
          const complete = isComplete(torrent);
          const paused = isPaused(torrent);
          const stateClass = complete
            ? 'is-done'
            : paused
              ? 'is-paused'
              : /error|missing/i.test(torrent.state)
                ? 'is-error'
                : 'is-active';
          return (
            <article className={`download-row ${stateClass}`} key={torrent.hash}>
              <div className="download-main">
                <div className="download-head">
                  <p className="download-name">{torrent.name}</p>
                  <span className="download-state">{stateLabel(torrent)}</span>
                </div>
                <div
                  className="download-bar"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(torrent.progress * 100)}
                >
                  <span style={{ width: `${Math.round(torrent.progress * 100)}%` }} />
                </div>
                <p className="download-meta">
                  {Math.round(torrent.progress * 100)}% · {formatBytes(torrent.downloaded)} of{' '}
                  {formatBytes(torrent.totalSize)} · ↓ {formatSpeed(torrent.downloadSpeed)} · ↑{' '}
                  {formatSpeed(torrent.uploadSpeed)} · ETA {formatEta(torrent.eta)} · {torrent.seeds}{' '}
                  seeds / {torrent.leechers} peers
                  {torrent.category ? ` · ${torrent.category}` : ''}
                </p>
              </div>
              <div className="download-actions">
                {complete && (
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => setImporting(torrent)}
                    disabled={busyHash === torrent.hash}
                  >
                    <IconVideo size={13} />
                    Add to library
                  </button>
                )}
                {!complete && (
                  <button
                    type="button"
                    className="btn btn-quiet btn-small"
                    onClick={() => void togglePause(torrent)}
                    disabled={busyHash === torrent.hash}
                  >
                    {paused ? <IconPlay size={13} /> : <IconPause size={13} />}
                    {paused ? 'Resume' : 'Pause'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-quiet btn-small"
                  onClick={() => {
                    setDeleteFiles(false);
                    setDeleting(torrent);
                  }}
                  disabled={busyHash === torrent.hash}
                >
                  <IconTrash size={13} />
                  Remove
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <p className="hint downloads-hint">
        <IconDownload size={13} /> Finished downloads can be added to the film or episode
        library right here — the file is probed and packaged exactly like a normal upload.
      </p>

      {adding && <DownloadForm onClose={() => setAdding(false)} onSubmit={add} />}

      {importing && <ImportTorrentForm torrent={importing} onClose={() => setImporting(null)} />}

      {deleting && (
        <Modal
          title={`Remove “${deleting.name}”?`}
          eyebrow="Download"
          onClose={() => setDeleting(null)}
          footer={
            <>
              <button className="btn btn-danger" onClick={() => void remove()} disabled={busyHash === deleting.hash}>
                {busyHash === deleting.hash ? 'Removing…' : 'Remove torrent'}
              </button>
              <button className="btn btn-quiet" onClick={() => setDeleting(null)}>
                Keep it
              </button>
            </>
          }
        >
          <label className="check-row form-check">
            <input
              type="checkbox"
              checked={deleteFiles}
              onChange={(event) => setDeleteFiles(event.target.checked)}
            />
            <span>Delete the downloaded files from disk as well</span>
          </label>
        </Modal>
      )}
    </>
  );
}
