import { memo, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { api } from '../api';
import {
  filesFromDataTransfer,
  formatBytes,
  lyricsToVtt,
  scanFiles,
  type BulkEntry,
} from '../lib/bulk';
import { probeMediaDuration } from '../lib/subtitles';
import type { Band, Collection, Genre } from '../types';
import { Modal } from './Modal';
import { MultiPicker } from './MultiPicker';
import { Select } from './Select';

type RowState = 'queued' | 'running' | 'done' | 'error';

interface RowStatus {
  state: RowState;
  progress: number;
  error?: string;
}

interface BulkUploadModalProps {
  token: string;
  bands: Band[];
  genres: Genre[];
  albums: Collection[];
  onClose: () => void;
  onFinished: () => Promise<void>;
}

const ACCEPT =
  'audio/mpeg,audio/mp4,audio/flac,audio/x-flac,audio/wav,audio/ogg,video/mp4,video/webm,' +
  '.mp3,.m4a,.flac,.wav,.ogg,.mp4,.webm,.vtt,.lrc,.txt';

const CONCURRENCY_OPTIONS = ['2', '4', '6', '8'].map((value) => ({
  value,
  label: `${value} at a time`,
}));

const STATE_LABEL: Record<RowState, string> = {
  queued: 'Queued',
  running: 'Uploading',
  done: 'Done',
  error: 'Failed',
};

const IDLE: RowStatus = { state: 'queued', progress: 0 };

const BulkRow = memo(function BulkRow({ entry, status }: { entry: BulkEntry; status: RowStatus }) {
  return (
    <div className={`bulk-row is-${status.state}`}>
      <div className="bulk-row-text">
        <p className="bulk-row-title">{entry.title}</p>
        <p className="bulk-row-meta">
          {entry.audio.name} · {formatBytes(entry.audio.size)}
          {entry.lyrics ? ` · text: ${entry.lyrics.name}` : ' · no text'}
        </p>
        {status.state === 'running' && (
          <div className="bulk-bar">
            <span style={{ width: `${Math.round(status.progress * 100)}%` }} />
          </div>
        )}
        {status.state === 'error' && status.error && <p className="bulk-row-error">{status.error}</p>}
      </div>
      <span className="bulk-state">{STATE_LABEL[status.state]}</span>
    </div>
  );
});

export function BulkUploadModal({ token, bands, genres, albums, onClose, onFinished }: BulkUploadModalProps) {
  const [bandId, setBandId] = useState(String(bands[0]?.id ?? ''));
  const [collectionId, setCollectionId] = useState(String(albums[0]?.id ?? ''));
  const [genreIds, setGenreIds] = useState<number[]>([]);
  const [entries, setEntries] = useState<BulkEntry[]>([]);
  const [statuses, setStatuses] = useState<Record<string, RowStatus>>({});
  const [concurrency, setConcurrency] = useState(4);
  const [running, setRunning] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [over, setOver] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stopRef = useRef(false);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const toggleGenre = (genreId: number) =>
    setGenreIds((current) =>
      current.includes(genreId) ? current.filter((id) => id !== genreId) : [...current, genreId],
    );

  const addFiles = (files: File[]) => {
    if (!files.length) return;
    const scan = scanFiles(files);
    const known = new Set(entries.map((entry) => entry.id));
    const fresh = scan.entries.filter((entry) => !known.has(entry.id));
    if (!fresh.length) {
      setNotice(
        scan.entries.length
          ? 'Those files are already in the queue.'
          : 'No audio files found. Supported: MP3, M4A, FLAC, WAV, OGG, MP4, WebM.',
      );
      return;
    }
    setEntries((prev) => [...prev, ...fresh]);
    setStatuses((prev) => {
      const next = { ...prev };
      for (const entry of fresh) next[entry.id] ??= IDLE;
      return next;
    });
    const parts = [`Added ${fresh.length} track${fresh.length === 1 ? '' : 's'}`];
    if (scan.lyricsMatched) parts.push(`${scan.lyricsMatched} with text`);
    if (scan.ignored.length) parts.push(`${scan.ignored.length} ignored`);
    const duplicates = scan.entries.length - fresh.length;
    if (duplicates > 0) parts.push(`${duplicates} already queued`);
    setNotice(parts.join(' · '));
    setError(null);
  };

  const pickFiles = (event: ChangeEvent<HTMLInputElement>) => {
    addFiles(Array.from(event.target.files ?? []));
    event.target.value = '';
  };

  const onDrop = async (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    if (running) return;
    addFiles(await filesFromDataTransfer(event.dataTransfer));
  };

  const counts = useMemo(() => {
    let done = 0;
    let failed = 0;
    let active = 0;
    for (const entry of entries) {
      const state = statuses[entry.id]?.state;
      if (state === 'done') done += 1;
      else if (state === 'error') failed += 1;
      else if (state === 'running') active += 1;
    }
    return { total: entries.length, done, failed, active, pending: entries.length - done };
  }, [entries, statuses]);

  const percent = counts.total ? Math.round(((counts.done + counts.failed) / counts.total) * 100) : 0;

  const start = async () => {
    if (running) return;
    const band = Number(bandId);
    const collection = Number(collectionId);
    if (!band) {
      setError('Choose the band for this batch.');
      return;
    }
    if (!collection) {
      setError('Choose the release for this batch.');
      return;
    }
    if (!entries.length) {
      setError('Add audio files first.');
      return;
    }
    const targets = entries.filter((entry) => statuses[entry.id]?.state !== 'done');
    if (!targets.length) {
      setError('Everything in the queue is already uploaded.');
      return;
    }

    setError(null);
    setNotice(null);
    setRunning(true);
    setStopping(false);
    stopRef.current = false;
    setStatuses((prev) => {
      const next = { ...prev };
      for (const entry of targets) next[entry.id] = IDLE;
      return next;
    });

    let cursor = 0;
    const worker = async () => {
      while (!stopRef.current) {
        const index = cursor;
        cursor += 1;
        if (index >= targets.length) return;
        const entry = targets[index];
        setStatuses((prev) => ({ ...prev, [entry.id]: { state: 'running', progress: 0 } }));
        try {
          const subtitleText = entry.lyrics ? await lyricsToVtt(entry.lyrics, entry.audio) : null;
          const probed = await probeMediaDuration(entry.audio);
          await api.saveTrack(token, {
            title: entry.title,
            bandIds: [band],
            genreIds,
            collectionId: collection,
            audioFile: entry.audio,
            subtitleText,
            durationSeconds: probed && probed > 0 ? probed : null,
            onProgress: (fraction) =>
              setStatuses((prev) =>
                prev[entry.id]?.state === 'running'
                  ? { ...prev, [entry.id]: { state: 'running', progress: fraction } }
                  : prev,
              ),
          });
          setStatuses((prev) => ({ ...prev, [entry.id]: { state: 'done', progress: 1 } }));
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : 'Upload failed.';
          setStatuses((prev) => ({
            ...prev,
            [entry.id]: { state: 'error', progress: 0, error: message },
          }));
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, worker));
    setRunning(false);
    setStopping(false);
    await onFinished().catch(() => undefined);
  };

  const stop = () => {
    stopRef.current = true;
    setStopping(true);
  };

  const clear = () => {
    setEntries([]);
    setStatuses({});
    setNotice(null);
    setError(null);
  };

  return (
    <Modal
      eyebrow="Bulk upload"
      title="Upload a folder of tracks"
      onClose={running ? () => undefined : onClose}
      wide
    >
      <div className="form-grid">
        <div className="form-row">
          <div className="field">
            <label htmlFor="bulk-band">Band for this batch</label>
            <Select
              id="bulk-band"
              value={bandId}
              options={bands.map((band) => ({ value: String(band.id), label: band.name }))}
              onChange={setBandId}
              placeholder={bands.length ? 'Choose a band' : 'Create a band first'}
              disabled={running || !bands.length}
            />
          </div>
          <div className="field">
            <label htmlFor="bulk-release">Release for this batch</label>
            <Select
              id="bulk-release"
              value={collectionId}
              options={albums.map((album) => ({ value: String(album.id), label: album.title }))}
              onChange={setCollectionId}
              placeholder={albums.length ? 'Choose a release' : 'Create a release first'}
              disabled={running || !albums.length}
            />
          </div>
        </div>

        <div className="field">
          <label>Genres</label>
          <MultiPicker
            items={genres.map((genre) => ({ id: genre.id, label: genre.title }))}
            selectedIds={genreIds}
            onToggle={toggleGenre}
            placeholder="Search genres…"
            emptyText="No genres yet — add them in the Genres tab."
          />
        </div>

        <div
          className={`bulk-drop${over ? ' is-over' : ''}`}
          onDragOver={(event) => {
            event.preventDefault();
            if (!running) setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => void onDrop(event)}
        >
          <p className="bulk-drop-title">Drop a folder or audio files here</p>
          <p className="hint">
            Text files (.vtt, .lrc, .txt) attach automatically when they share the audio file name,
            for example <code>07 Deliverance.mp3</code> + <code>07 Deliverance.lrc</code>.
          </p>
          <div className="bulk-drop-actions">
            <button
              type="button"
              className="btn btn-quiet"
              disabled={running}
              onClick={() => filesInputRef.current?.click()}
            >
              Choose files
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              disabled={running}
              onClick={() => folderInputRef.current?.click()}
            >
              Choose folder
            </button>
          </div>
          <input
            ref={filesInputRef}
            type="file"
            multiple
            accept={ACCEPT}
            hidden
            onChange={pickFiles}
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            hidden
            {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
            onChange={pickFiles}
          />
        </div>

        {notice && <p className="hint">{notice}</p>}

        {entries.length > 0 && (
          <>
            <div className="bulk-summary">
              <div className="bulk-summary-head">
                <span>
                  {counts.total} tracks · {counts.done} done
                  {counts.failed ? ` · ${counts.failed} failed` : ''}
                  {counts.active ? ` · ${counts.active} uploading` : ''}
                </span>
                <span>{percent}%</span>
              </div>
              <div className="bulk-bar">
                <span style={{ width: `${percent}%` }} />
              </div>
            </div>
            <div className="bulk-queue" aria-label="Upload queue">
              {entries.map((entry) => (
                <BulkRow key={entry.id} entry={entry} status={statuses[entry.id] ?? IDLE} />
              ))}
            </div>
          </>
        )}

        <div className="field">
          <label htmlFor="bulk-concurrency">Parallel uploads</label>
          <Select
            id="bulk-concurrency"
            value={String(concurrency)}
            options={CONCURRENCY_OPTIONS}
            onChange={(next) => setConcurrency(Number(next))}
            disabled={running}
          />
          <span className="hint">4 is a safe default; raise it only on a fast connection.</span>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          {running ? (
            <button type="button" className="btn btn-quiet" disabled={stopping} onClick={stop}>
              {stopping ? 'Stopping…' : 'Stop after current files'}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!counts.pending}
              onClick={() => void start()}
            >
              {counts.done ? `Upload remaining (${counts.pending})` : `Upload ${counts.total || ''} tracks`}
            </button>
          )}
          {!running && entries.length > 0 && (
            <button type="button" className="btn btn-quiet" onClick={clear}>
              Clear
            </button>
          )}
          <button type="button" className="btn btn-quiet" disabled={running} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
