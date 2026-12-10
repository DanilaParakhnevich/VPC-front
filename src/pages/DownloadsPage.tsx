import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { Field, FieldRow, FormActions, FormError, TextField } from '../components/Form';
import { IconDownload, IconPause, IconPlay, IconPlus, IconTrash } from '../components/Icons';
import { Modal } from '../components/Modal';
import { PageHead } from '../components/PageHead';
import { formatBytes, formatEta, formatSpeed } from '../lib/format';
import type { Torrent } from '../types';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'downloading', label: 'Downloading' },
  { value: 'completed', label: 'Completed' },
  { value: 'paused', label: 'Paused' },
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

interface DownloadFormProps {
  onClose: () => void;
  onSubmit: (draft: {
    mode: 'magnet' | 'file';
    magnet: string;
    file: File | null;
    savePath: string;
    category: string;
    paused: boolean;
  }) => Promise<void>;
}

function DownloadForm({ onClose, onSubmit }: DownloadFormProps) {
  const [mode, setMode] = useState<'magnet' | 'file'>('magnet');
  const [magnet, setMagnet] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [savePath, setSavePath] = useState('');
  const [category, setCategory] = useState('');
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onSubmit({ mode, magnet, file, savePath, category, paused });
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

        <FieldRow>
          <TextField
            id="download-category"
            label="Category (optional)"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder="movies"
            maxLength={60}
          />
          <TextField
            id="download-path"
            label="Save path (optional)"
            value={savePath}
            onChange={(event) => setSavePath(event.target.value)}
            placeholder="/downloads"
            maxLength={200}
          />
        </FieldRow>

        <label className="check-row form-check">
          <input
            type="checkbox"
            checked={paused}
            onChange={(event) => setPaused(event.target.checked)}
          />
          <span>Add paused</span>
        </label>

        {error && <FormError>{error}</FormError>}
        <FormActions busy={busy} label="Add download" onCancel={onClose} cancelDisabled={busy} />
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

  const add = async (draft: {
    mode: 'magnet' | 'file';
    magnet: string;
    file: File | null;
    savePath: string;
    category: string;
    paused: boolean;
  }) => {
    if (!token) throw new Error('You are not signed in.');
    const options = { savePath: draft.savePath, category: draft.category, paused: draft.paused };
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
        <IconDownload size={13} /> Files land in the server&apos;s downloads folder. Import them
        into the library afterwards via the usual video upload flow.
      </p>

      {adding && <DownloadForm onClose={() => setAdding(false)} onSubmit={add} />}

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
