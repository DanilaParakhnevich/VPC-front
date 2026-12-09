import { memo, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { api } from '../api';
import {
  filesFromDataTransfer,
  formatBytes,
  lyricsLabel,
  resolveEntryLyrics,
  scanFiles,
  type BulkEntry,
} from '../lib/bulk';
import { readFileTags } from '../lib/lyrics';
import { probeMediaDuration } from '../lib/subtitles';
import type { Band, Collection, Genre } from '../types';
import { Modal } from './Modal';
import { MultiPicker } from './MultiPicker';
import { Select } from './Select';

type RowState = 'queued' | 'running' | 'transcribing' | 'done' | 'error';

interface RowStatus {
  state: RowState;
  progress: number;
  error?: string;
  warning?: string;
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
  transcribing: 'Transcribing',
  done: 'Done',
  error: 'Failed',
};

const ASR_LANGUAGE_OPTIONS = [
  { value: '', label: 'Auto-detect' },
  { value: 'ru', label: 'Russian' },
  { value: 'en', label: 'English' },
];

const IDLE: RowStatus = { state: 'queued', progress: 0 };

interface BulkRowProps {
  entry: BulkEntry;
  status: RowStatus;
  editing: boolean;
  editText: string;
  canEdit: boolean;
  onEdit: () => void;
  onEditText: (value: string) => void;
  onSave: () => void;
  onRemove: () => void;
  onCancel: () => void;
}

const BulkRow = memo(function BulkRow({
  entry,
  status,
  editing,
  editText,
  canEdit,
  onEdit,
  onEditText,
  onSave,
  onRemove,
  onCancel,
}: BulkRowProps) {
  return (
    <div className={`bulk-row is-${status.state}`}>
      <div className="bulk-row-text">
        <div className="bulk-row-head">
          <p className="bulk-row-title">{entry.title}</p>
          {canEdit && !editing && (
            <button type="button" className="link-btn" onClick={onEdit}>
              Lyrics
            </button>
          )}
        </div>
        <p className="bulk-row-meta">
          {entry.audio.name} · {formatBytes(entry.audio.size)} · {lyricsLabel(entry)}
        </p>
        {(status.state === 'running' || status.state === 'transcribing') && (
          <div className="bulk-bar">
            <span style={{ width: `${Math.round(status.progress * 100)}%` }} />
          </div>
        )}
        {status.state === 'error' && status.error && <p className="bulk-row-error">{status.error}</p>}
        {status.warning && <p className="bulk-row-warning">{status.warning}</p>}
        {editing && (
          <div className="bulk-editor">
            <textarea
              value={editText}
              rows={6}
              spellCheck={false}
              placeholder="Paste LRC, WebVTT or plain lyrics…"
              onChange={(event) => onEditText(event.target.value)}
            />
            <div className="bulk-editor-actions">
              <button type="button" className="btn btn-primary" onClick={onSave}>
                Save
              </button>
              <button type="button" className="btn btn-quiet" onClick={onRemove}>
                Remove text
              </button>
              <button type="button" className="btn btn-quiet" onClick={onCancel}>
                Cancel
              </button>
            </div>
          </div>
        )}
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
  const [lookupOnline, setLookupOnline] = useState(true);
  const [asrEnabled, setAsrEnabled] = useState(false);
  const [asrLanguage, setAsrLanguage] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const stopRef = useRef(false);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const toggleGenre = (genreId: number) =>
    setGenreIds((current) =>
      current.includes(genreId) ? current.filter((id) => id !== genreId) : [...current, genreId],
    );

  const enrichTags = async (fresh: BulkEntry[]) => {
    const targets = fresh.filter((entry) => !entry.lyrics);
    if (!targets.length) return;
    let cursor = 0;
    let tagged = 0;
    const worker = async () => {
      while (cursor < targets.length) {
        const entry = targets[cursor];
        cursor += 1;
        const tags = await readFileTags(entry.audio);
        if (!tags.title && !tags.lyrics) continue;
        if (tags.lyrics) tagged += 1;
        setEntries((prev) =>
          prev.map((current) =>
            current.id === entry.id
              ? {
                  ...current,
                  title: tags.title ?? current.title,
                  lyricsText: current.lyricsTouched ? current.lyricsText : current.lyricsText ?? tags.lyrics,
                  lyricsOrigin: current.lyricsTouched
                    ? current.lyricsOrigin
                    : current.lyricsText
                      ? current.lyricsOrigin
                      : tags.lyrics
                        ? 'tag'
                        : current.lyricsOrigin,
                }
              : current,
          ),
        );
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, targets.length) }, worker));
    if (tagged > 0) setNotice(`Found lyrics in ${tagged} file tag${tagged === 1 ? '' : 's'}.`);
  };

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
    if (scan.lyricsMatched) parts.push(`${scan.lyricsMatched} with sidecar text`);
    if (scan.ignored.length) parts.push(`${scan.ignored.length} ignored`);
    const duplicates = scan.entries.length - fresh.length;
    if (duplicates > 0) parts.push(`${duplicates} already queued`);
    setNotice(parts.join(' · '));
    setError(null);
    void enrichTags(fresh);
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
      else if (state === 'running' || state === 'transcribing') active += 1;
    }
    const withText = entries.filter((entry) => entry.lyrics || entry.lyricsText).length;
    return { total: entries.length, done, failed, active, pending: entries.length - done, withText };
  }, [entries, statuses]);

  const percent = counts.total ? Math.round(((counts.done + counts.failed) / counts.total) * 100) : 0;

  const startEdit = async (entry: BulkEntry) => {
    if (running) return;
    setEditingId(entry.id);
    setEditText(entry.lyricsText ?? '');
    if (!entry.lyricsText && entry.lyrics) {
      const text = await entry.lyrics.text().catch(() => '');
      setEditText(text);
    }
  };

  const saveEdit = (entry: BulkEntry) => {
    const text = editText.trim();
    setEntries((prev) =>
      prev.map((current) =>
        current.id === entry.id
          ? { ...current, lyricsText: text || null, lyricsOrigin: text ? 'manual' : null, lyricsTouched: true }
          : current,
      ),
    );
    setEditingId(null);
  };

  const removeLyrics = (entry: BulkEntry) => {
    setEntries((prev) =>
      prev.map((current) =>
        current.id === entry.id
          ? { ...current, lyrics: null, lyricsText: null, lyricsOrigin: null, lyricsTouched: true }
          : current,
      ),
    );
    setEditingId(null);
  };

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

    const bandName = bands.find((item) => item.id === band)?.name ?? null;
    let cursor = 0;
    const worker = async () => {
      while (!stopRef.current) {
        const index = cursor;
        cursor += 1;
        if (index >= targets.length) return;
        const entry = targets[index];
        setStatuses((prev) => ({ ...prev, [entry.id]: { state: 'running', progress: 0 } }));
        try {
          const probed =
            entry.durationSeconds && entry.durationSeconds > 0
              ? entry.durationSeconds
              : await probeMediaDuration(entry.audio);
          if (probed) {
            entry.durationSeconds = probed;
            setEntries((prev) =>
              prev.map((current) =>
                current.id === entry.id && current.durationSeconds !== probed
                  ? { ...current, durationSeconds: probed }
                  : current,
              ),
            );
          }

          const resolved = await resolveEntryLyrics(entry, probed, {
            artist: bandName,
            online: lookupOnline,
          });
          if (resolved.origin === 'lrclib' && resolved.text) {
            entry.lyricsText = resolved.text;
            entry.lyricsOrigin = 'lrclib';
            setEntries((prev) =>
              prev.map((current) =>
                current.id === entry.id
                  ? { ...current, lyricsText: resolved.text, lyricsOrigin: 'lrclib' }
                  : current,
              ),
            );
          }

          let subtitleVtt = resolved.vtt;
          let warning: string | undefined;
          if (!subtitleVtt && asrEnabled) {
            setStatuses((prev) => ({
              ...prev,
              [entry.id]: { state: 'transcribing', progress: 0 },
            }));
            try {
              const asr = await api.transcribe(token, entry.audio, {
                language: asrLanguage || undefined,
                durationSeconds: probed,
                onProgress: (fraction) =>
                  setStatuses((prev) =>
                    prev[entry.id]?.state === 'transcribing'
                      ? { ...prev, [entry.id]: { state: 'transcribing', progress: fraction } }
                      : prev,
                  ),
              });
              subtitleVtt = asr.vtt;
              const asrText = asr.lrc ?? asr.text;
              if (asrText) {
                entry.lyricsText = asrText;
                entry.lyricsOrigin = 'asr';
                setEntries((prev) =>
                  prev.map((current) =>
                    current.id === entry.id
                      ? { ...current, lyricsText: asrText, lyricsOrigin: 'asr' }
                      : current,
                  ),
                );
              }
            } catch (cause) {
              warning = cause instanceof Error ? cause.message : 'Transcription failed.';
            }
          }

          if (warning) {
            setStatuses((prev) => ({
              ...prev,
              [entry.id]: { state: 'running', progress: 0, warning },
            }));
          } else {
            setStatuses((prev) => ({ ...prev, [entry.id]: { state: 'running', progress: 0 } }));
          }

          await api.saveTrack(token, {
            title: entry.title,
            bandIds: [band],
            genreIds,
            collectionId: collection,
            audioFile: entry.audio,
            subtitleText: subtitleVtt,
            durationSeconds: probed && probed > 0 ? probed : null,
            onProgress: (fraction) =>
              setStatuses((prev) =>
                prev[entry.id]?.state === 'running'
                  ? { ...prev, [entry.id]: { state: 'running', progress: fraction, warning } }
                  : prev,
              ),
          });
          setStatuses((prev) => ({ ...prev, [entry.id]: { state: 'done', progress: 1, warning } }));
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
    setEditingId(null);
    setEditText('');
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
            Lyrics are taken from a sidecar <code>.vtt</code>/<code>.lrc</code>/<code>.txt</code> with the same
            name, then from the file tags, then from LRCLIB or ASR when enabled. Title also comes from the
            tags when present.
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
                  {counts.total} tracks · {counts.withText} with text · {counts.done} done
                  {counts.failed ? ` · ${counts.failed} failed` : ''}
                  {counts.active ? ` · ${counts.active} in progress` : ''}
                </span>
                <span>{percent}%</span>
              </div>
              <div className="bulk-bar">
                <span style={{ width: `${percent}%` }} />
              </div>
            </div>
            <div className="bulk-queue" aria-label="Upload queue">
              {entries.map((entry) => (
                <BulkRow
                  key={entry.id}
                  entry={entry}
                  status={statuses[entry.id] ?? IDLE}
                  editing={editingId === entry.id}
                  editText={editText}
                  canEdit={!running}
                  onEdit={() => void startEdit(entry)}
                  onEditText={setEditText}
                  onSave={() => saveEdit(entry)}
                  onRemove={() => removeLyrics(entry)}
                  onCancel={() => setEditingId(null)}
                />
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

        <label className="check-row form-check">
          <input
            type="checkbox"
            checked={lookupOnline}
            disabled={running}
            onChange={(event) => setLookupOnline(event.target.checked)}
          />
          <span>
            Look up missing lyrics online (LRCLIB)
            <span className="hint">
              Queries by band name, title and duration only for tracks without sidecar or embedded text.
            </span>
          </span>
        </label>

        <label className="check-row form-check">
          <input
            type="checkbox"
            checked={asrEnabled}
            disabled={running}
            onChange={(event) => setAsrEnabled(event.target.checked)}
          />
          <span>
            Transcribe missing lyrics with ASR
            <span className="hint">
              Tracks still without text are sent to the speech-to-text service. Runs on CPU and can take a
              few minutes per song, so all uploads wait for it.
            </span>
          </span>
        </label>

        {asrEnabled && (
          <div className="field">
            <label htmlFor="bulk-asr-language">Spoken language</label>
            <Select
              id="bulk-asr-language"
              value={asrLanguage}
              options={ASR_LANGUAGE_OPTIONS}
              onChange={setAsrLanguage}
              disabled={running}
            />
            <span className="hint">Pick the language when auto-detect gets it wrong on short songs.</span>
          </div>
        )}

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
