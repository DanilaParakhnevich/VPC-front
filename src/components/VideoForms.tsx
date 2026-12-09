import { useState, type FormEvent } from 'react';
import type {
  EpisodeDraft,
  MovieDraft,
  SeriesDraft,
  SeasonDraft,
  VoiceoverDraft,
} from '../api';
import type { Episode, Movie, Season, Series } from '../types';
import { ImageField } from './ImageField';
import { Modal } from './Modal';
import { Select } from './Select';

interface FormShellProps {
  title: string;
  eyebrow?: string;
  onClose: () => void;
}

function FormActions({ busy, label, onClose }: { busy: boolean; label: string; onClose: () => void }) {
  return (
    <div className="form-actions">
      <button className="btn btn-primary" disabled={busy}>
        {busy ? 'Saving…' : label}
      </button>
      <button type="button" className="btn btn-quiet" onClick={onClose} disabled={busy}>
        Cancel
      </button>
    </div>
  );
}

function ProgressLine({ progress }: { progress: number | null }) {
  if (progress === null) return null;
  return (
    <div className="upload-progress" role="status">
      <span style={{ width: `${Math.round(progress * 100)}%` }} />
      <em>{Math.round(progress * 100)}%</em>
    </div>
  );
}

interface MovieFormProps extends FormShellProps {
  initial?: Movie;
  onSubmit: (draft: MovieDraft) => Promise<void>;
}

export function MovieForm({ title, eyebrow, initial, onSubmit, onClose }: MovieFormProps) {
  const [name, setName] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [year, setYear] = useState(initial?.releaseYear ? String(initial.releaseYear) : '');
  const [posterUrl, setPosterUrl] = useState(initial?.posterUrl ?? '');
  const [backdropUrl, setBackdropUrl] = useState(initial?.backdropUrl ?? '');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setProgress(null);
    try {
      const parsedYear = year.trim() ? Number(year) : null;
      if (parsedYear !== null && (!Number.isFinite(parsedYear) || parsedYear < 1880)) {
        throw new Error('Enter a valid release year.');
      }
      await onSubmit({
        title: name,
        description,
        releaseYear: parsedYear,
        posterUrl,
        backdropUrl,
        videoFile,
        subtitleFile,
        onProgress: setProgress,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the film.');
      setProgress(null);
    }
  };

  return (
    <Modal title={title} eyebrow={eyebrow} onClose={progress === null ? onClose : () => undefined}>
      <form className="form-grid" onSubmit={submit}>
        <div className="form-row">
          <div className="field">
            <label htmlFor="movie-title">Title</label>
            <input
              id="movie-title"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Interstellar"
              maxLength={120}
              autoFocus
              required
            />
          </div>
          <div className="field">
            <label htmlFor="movie-year">Release year</label>
            <input
              id="movie-year"
              className="input"
              type="number"
              min={1880}
              max={2100}
              value={year}
              onChange={(event) => setYear(event.target.value)}
              placeholder="2014"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="movie-description">Description</label>
          <textarea
            id="movie-description"
            className="textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What this film is about."
            maxLength={600}
          />
        </div>

        <div className="form-row">
          <div className="field">
            <label>Poster</label>
            <ImageField value={posterUrl} onChange={setPosterUrl} title={name || 'Poster'} />
          </div>
          <div className="field">
            <label>Backdrop</label>
            <ImageField value={backdropUrl} onChange={setBackdropUrl} title={name || 'Backdrop'} />
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="movie-video">
              {initial?.videoKey ? 'Replace video (optional)' : 'Video file'}
            </label>
            <input
              id="movie-video"
              type="file"
              accept="video/mp4,video/webm,.mp4,.webm"
              className="input-file"
              onChange={(event) => setVideoFile(event.target.files?.[0] ?? null)}
            />
            <span className="hint">
              {videoFile
                ? `Selected: ${videoFile.name}`
                : initial?.videoKey
                  ? 'A video is attached. Choose a file only to replace it.'
                  : 'Optional now — you can upload it later from the film page.'}
            </span>
          </div>
          <div className="field">
            <label htmlFor="movie-subtitles">Subtitles (.vtt, LRC or plain text)</label>
            <input
              id="movie-subtitles"
              type="file"
              accept=".vtt,.lrc,.txt,text/vtt,text/plain"
              className="input-file"
              onChange={(event) => setSubtitleFile(event.target.files?.[0] ?? null)}
            />
            <span className="hint">
              {subtitleFile
                ? `Selected: ${subtitleFile.name}`
                : initial?.subtitleKey
                  ? 'Subtitles are attached. Choose a file only to replace them.'
                  : 'Optional.'}
            </span>
          </div>
        </div>

        <ProgressLine progress={progress} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <FormActions busy={progress !== null} label={initial ? 'Save changes' : 'Create film'} onClose={onClose} />
      </form>
    </Modal>
  );
}

interface SeriesFormProps extends FormShellProps {
  initial?: Series;
  onSubmit: (draft: SeriesDraft) => Promise<void>;
}

export function SeriesForm({ title, eyebrow, initial, onSubmit, onClose }: SeriesFormProps) {
  const [name, setName] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [startYear, setStartYear] = useState(initial?.startYear ? String(initial.startYear) : '');
  const [endYear, setEndYear] = useState(initial?.endYear ? String(initial.endYear) : '');
  const [posterUrl, setPosterUrl] = useState(initial?.posterUrl ?? '');
  const [backdropUrl, setBackdropUrl] = useState(initial?.backdropUrl ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onSubmit({
        title: name,
        description,
        startYear: startYear.trim() ? Number(startYear) : null,
        endYear: endYear.trim() ? Number(endYear) : null,
        posterUrl,
        backdropUrl,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the series.');
      setBusy(false);
    }
  };

  return (
    <Modal title={title} eyebrow={eyebrow} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <div className="field">
          <label htmlFor="series-title">Title</label>
          <input
            id="series-title"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Dark"
            maxLength={120}
            autoFocus
            required
          />
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="series-start">Start year</label>
            <input
              id="series-start"
              className="input"
              type="number"
              min={1880}
              max={2100}
              value={startYear}
              onChange={(event) => setStartYear(event.target.value)}
              placeholder="2017"
            />
          </div>
          <div className="field">
            <label htmlFor="series-end">End year</label>
            <input
              id="series-end"
              className="input"
              type="number"
              min={1880}
              max={2100}
              value={endYear}
              onChange={(event) => setEndYear(event.target.value)}
              placeholder="2020"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="series-description">Description</label>
          <textarea
            id="series-description"
            className="textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What this series is about."
            maxLength={600}
          />
        </div>

        <div className="form-row">
          <div className="field">
            <label>Poster</label>
            <ImageField value={posterUrl} onChange={setPosterUrl} title={name || 'Poster'} />
          </div>
          <div className="field">
            <label>Backdrop</label>
            <ImageField value={backdropUrl} onChange={setBackdropUrl} title={name || 'Backdrop'} />
          </div>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <FormActions busy={busy} label={initial ? 'Save changes' : 'Create series'} onClose={onClose} />
      </form>
    </Modal>
  );
}

interface SeasonFormProps extends FormShellProps {
  initial?: Season;
  onSubmit: (draft: Omit<SeasonDraft, 'seriesId'>) => Promise<void>;
}

export function SeasonForm({ title, eyebrow, initial, onSubmit, onClose }: SeasonFormProps) {
  const [number, setNumber] = useState(initial ? String(initial.number) : '');
  const [name, setName] = useState(initial?.title ?? '');
  const [posterUrl, setPosterUrl] = useState(initial?.posterUrl ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const parsed = Number(number);
      if (!Number.isInteger(parsed) || parsed < 1) throw new Error('Season number must be 1 or higher.');
      await onSubmit({ number: parsed, title: name, posterUrl });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the season.');
      setBusy(false);
    }
  };

  return (
    <Modal title={title} eyebrow={eyebrow} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <div className="form-row">
          <div className="field">
            <label htmlFor="season-number">Season number</label>
            <input
              id="season-number"
              className="input"
              type="number"
              min={1}
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              autoFocus
              required
            />
          </div>
          <div className="field">
            <label htmlFor="season-title">Title (optional)</label>
            <input
              id="season-title"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Season 1"
              maxLength={120}
            />
          </div>
        </div>
        <div className="field">
          <label>Poster (optional)</label>
          <ImageField value={posterUrl} onChange={setPosterUrl} title={name || 'Season'} />
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <FormActions busy={busy} label={initial ? 'Save changes' : 'Create season'} onClose={onClose} />
      </form>
    </Modal>
  );
}

interface EpisodeFormProps extends FormShellProps {
  initial?: Episode;
  seasons: Season[];
  initialSeasonId?: number;
  onSubmit: (draft: EpisodeDraft) => Promise<void>;
}

export function EpisodeForm({
  title,
  eyebrow,
  initial,
  seasons,
  initialSeasonId,
  onSubmit,
  onClose,
}: EpisodeFormProps) {
  const [seasonId, setSeasonId] = useState(
    String(initial?.seasonId ?? initialSeasonId ?? seasons[0]?.id ?? ''),
  );
  const [number, setNumber] = useState(initial ? String(initial.number) : '');
  const [name, setName] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const options = seasons.map((season) => ({
    value: String(season.id),
    label: `Season ${season.number}${season.title ? ` · ${season.title}` : ''}`,
  }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setProgress(null);
    try {
      const parsedNumber = Number(number);
      if (!Number.isInteger(parsedNumber) || parsedNumber < 1) {
        throw new Error('Episode number must be 1 or higher.');
      }
      if (!seasonId) throw new Error('Pick a season first.');
      await onSubmit({
        seasonId: Number(seasonId),
        number: parsedNumber,
        title: name,
        description,
        videoFile,
        subtitleFile,
        onProgress: setProgress,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the episode.');
      setProgress(null);
    }
  };

  return (
    <Modal title={title} eyebrow={eyebrow} onClose={progress === null ? onClose : () => undefined} wide>
      <form className="form-grid" onSubmit={submit}>
        <div className="form-row">
          <div className="field">
            <label htmlFor="episode-season">Season</label>
            <Select
              id="episode-season"
              value={seasonId}
              options={options}
              onChange={setSeasonId}
              placeholder="Pick a season"
              disabled={Boolean(initial)}
            />
          </div>
          <div className="field">
            <label htmlFor="episode-number">Episode number</label>
            <input
              id="episode-number"
              className="input"
              type="number"
              min={1}
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="episode-title">Title</label>
          <input
            id="episode-title"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Secrets"
            maxLength={140}
            autoFocus
            required
          />
        </div>

        <div className="field">
          <label htmlFor="episode-description">Description</label>
          <textarea
            id="episode-description"
            className="textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={600}
          />
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="episode-video">
              {initial?.videoKey ? 'Replace video (optional)' : 'Video file'}
            </label>
            <input
              id="episode-video"
              type="file"
              accept="video/mp4,video/webm,.mp4,.webm"
              className="input-file"
              onChange={(event) => setVideoFile(event.target.files?.[0] ?? null)}
            />
            <span className="hint">
              {videoFile
                ? `Selected: ${videoFile.name}`
                : initial?.videoKey
                  ? 'A video is attached. Choose a file only to replace it.'
                  : 'Optional now — you can upload it later from the series page.'}
            </span>
          </div>
          <div className="field">
            <label htmlFor="episode-subtitles">Subtitles (.vtt, LRC or plain text)</label>
            <input
              id="episode-subtitles"
              type="file"
              accept=".vtt,.lrc,.txt,text/vtt,text/plain"
              className="input-file"
              onChange={(event) => setSubtitleFile(event.target.files?.[0] ?? null)}
            />
            <span className="hint">
              {subtitleFile
                ? `Selected: ${subtitleFile.name}`
                : initial?.subtitleKey
                  ? 'Subtitles are attached. Choose a file only to replace them.'
                  : 'Optional.'}
            </span>
          </div>
        </div>

        <ProgressLine progress={progress} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <FormActions busy={progress !== null} label={initial ? 'Save changes' : 'Create episode'} onClose={onClose} />
      </form>
    </Modal>
  );
}

interface VoiceoverFormProps extends FormShellProps {
  movieId?: number;
  episodeId?: number;
  onSubmit: (draft: VoiceoverDraft) => Promise<void>;
}

export function VoiceoverForm({ title, eyebrow, movieId, episodeId, onSubmit, onClose }: VoiceoverFormProps) {
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setProgress(null);
    try {
      if (!file) throw new Error('Attach a video or audio track for this voiceover.');
      await onSubmit({
        movieId,
        episodeId,
        name,
        language,
        file,
        subtitleFile,
        onProgress: setProgress,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the voiceover.');
      setProgress(null);
    }
  };

  return (
    <Modal title={title} eyebrow={eyebrow} onClose={progress === null ? onClose : () => undefined}>
      <form className="form-grid" onSubmit={submit}>
        <div className="form-row">
          <div className="field">
            <label htmlFor="voiceover-name">Name</label>
            <input
              id="voiceover-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Original · Russian dub"
              maxLength={120}
              autoFocus
              required
            />
          </div>
          <div className="field">
            <label htmlFor="voiceover-language">Language</label>
            <input
              id="voiceover-language"
              className="input"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              placeholder="ru"
              maxLength={20}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="voiceover-file">Full video or audio track</label>
          <input
            id="voiceover-file"
            type="file"
            accept="video/mp4,video/webm,audio/mpeg,audio/mp4,audio/flac,audio/wav,audio/ogg,.mp4,.webm,.mp3,.m4a,.flac,.wav,.ogg"
            className="input-file"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            required
          />
          <span className="hint">
            {file ? `Selected: ${file.name}` : 'Video replaces the picture; audio plays over the original stream.'}
          </span>
        </div>

        <div className="field">
          <label htmlFor="voiceover-subtitles">Subtitles (.vtt, LRC or plain text — optional)</label>
          <input
            id="voiceover-subtitles"
            type="file"
            accept=".vtt,.lrc,.txt,text/vtt,text/plain"
            className="input-file"
            onChange={(event) => setSubtitleFile(event.target.files?.[0] ?? null)}
          />
        </div>

        <ProgressLine progress={progress} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <FormActions busy={progress !== null} label="Add voiceover" onClose={onClose} />
      </form>
    </Modal>
  );
}
