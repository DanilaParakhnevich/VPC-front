import { useState, type FormEvent } from 'react';
import type {
  EpisodeDraft,
  MovieDraft,
  SeriesDraft,
  SeasonDraft,
  VoiceoverDraft,
} from '../api';
import type { Episode, Movie, Season, Series } from '../types';
import { Field, FieldRow, FormActions, FormError, SelectField, TextAreaField, TextField } from './Form';
import { ImageField } from './ImageField';
import { Modal } from './Modal';

interface FormShellProps {
  title: string;
  eyebrow?: string;
  onClose: () => void;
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
        <FieldRow>
          <TextField
            id="movie-title"
            label="Title"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Interstellar"
            maxLength={120}
            autoFocus
            required
          />
          <TextField
            id="movie-year"
            type="number"
            label="Release year"
            min={1880}
            max={2100}
            value={year}
            onChange={(event) => setYear(event.target.value)}
            placeholder="2014"
          />
        </FieldRow>

        <TextAreaField
          id="movie-description"
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What this film is about."
          maxLength={600}
        />

        <FieldRow>
          <Field label="Poster">
            <ImageField value={posterUrl} onChange={setPosterUrl} title={name || 'Poster'} preset="poster" />
          </Field>
          <Field label="Backdrop">
            <ImageField value={backdropUrl} onChange={setBackdropUrl} title={name || 'Backdrop'} preset="backdrop" />
          </Field>
        </FieldRow>

        <FieldRow>
          <Field
            label={initial?.videoKey ? 'Replace video (optional)' : 'Video file'}
            htmlFor="movie-video"
            hint={
              videoFile
                ? `Selected: ${videoFile.name}`
                : initial?.videoKey
                  ? 'A video is attached. Choose a file only to replace it.'
                  : 'Optional now — you can upload it later from the film page.'
            }
          >
            <input
              id="movie-video"
              type="file"
              accept="video/mp4,video/webm,.mp4,.webm"
              className="input-file"
              onChange={(event) => setVideoFile(event.target.files?.[0] ?? null)}
            />
          </Field>
          <Field
            label="Subtitles (.vtt, LRC or plain text)"
            htmlFor="movie-subtitles"
            hint={
              subtitleFile
                ? `Selected: ${subtitleFile.name}`
                : initial?.subtitleKey
                  ? 'Subtitles are attached. Choose a file only to replace them.'
                  : 'Optional.'
            }
          >
            <input
              id="movie-subtitles"
              type="file"
              accept=".vtt,.lrc,.txt,text/vtt,text/plain"
              className="input-file"
              onChange={(event) => setSubtitleFile(event.target.files?.[0] ?? null)}
            />
          </Field>
        </FieldRow>

        <ProgressLine progress={progress} />
        {error && <FormError>{error}</FormError>}
        <FormActions
          busy={progress !== null}
          label={initial ? 'Save changes' : 'Create film'}
          onCancel={onClose}
          cancelDisabled={progress !== null}
        />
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
        <TextField
          id="series-title"
          label="Title"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Dark"
          maxLength={120}
          autoFocus
          required
        />

        <FieldRow>
          <TextField
            id="series-start"
            type="number"
            label="Start year"
            min={1880}
            max={2100}
            value={startYear}
            onChange={(event) => setStartYear(event.target.value)}
            placeholder="2017"
          />
          <TextField
            id="series-end"
            type="number"
            label="End year"
            min={1880}
            max={2100}
            value={endYear}
            onChange={(event) => setEndYear(event.target.value)}
            placeholder="2020"
          />
        </FieldRow>

        <TextAreaField
          id="series-description"
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What this series is about."
          maxLength={600}
        />

        <FieldRow>
          <Field label="Poster">
            <ImageField value={posterUrl} onChange={setPosterUrl} title={name || 'Poster'} preset="poster" />
          </Field>
          <Field label="Backdrop">
            <ImageField value={backdropUrl} onChange={setBackdropUrl} title={name || 'Backdrop'} preset="backdrop" />
          </Field>
        </FieldRow>

        {error && <FormError>{error}</FormError>}
        <FormActions
          busy={busy}
          label={initial ? 'Save changes' : 'Create series'}
          onCancel={onClose}
          cancelDisabled={busy}
        />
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
        <FieldRow>
          <TextField
            id="season-number"
            type="number"
            label="Season number"
            min={1}
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            autoFocus
            required
          />
          <TextField
            id="season-title"
            label="Title (optional)"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Season 1"
            maxLength={120}
          />
        </FieldRow>
        <Field label="Poster (optional)">
          <ImageField value={posterUrl} onChange={setPosterUrl} title={name || 'Season'} preset="poster" />
        </Field>
        {error && <FormError>{error}</FormError>}
        <FormActions
          busy={busy}
          label={initial ? 'Save changes' : 'Create season'}
          onCancel={onClose}
          cancelDisabled={busy}
        />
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
        <FieldRow>
          <SelectField
            id="episode-season"
            label="Season"
            value={seasonId}
            options={options}
            onChange={setSeasonId}
            placeholder="Pick a season"
            disabled={Boolean(initial)}
          />
          <TextField
            id="episode-number"
            type="number"
            label="Episode number"
            min={1}
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            required
          />
        </FieldRow>

        <TextField
          id="episode-title"
          label="Title"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Secrets"
          maxLength={140}
          autoFocus
          required
        />

        <TextAreaField
          id="episode-description"
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={600}
        />

        <FieldRow>
          <Field
            label={initial?.videoKey ? 'Replace video (optional)' : 'Video file'}
            htmlFor="episode-video"
            hint={
              videoFile
                ? `Selected: ${videoFile.name}`
                : initial?.videoKey
                  ? 'A video is attached. Choose a file only to replace it.'
                  : 'Optional now — you can upload it later from the series page.'
            }
          >
            <input
              id="episode-video"
              type="file"
              accept="video/mp4,video/webm,.mp4,.webm"
              className="input-file"
              onChange={(event) => setVideoFile(event.target.files?.[0] ?? null)}
            />
          </Field>
          <Field
            label="Subtitles (.vtt, LRC or plain text)"
            htmlFor="episode-subtitles"
            hint={
              subtitleFile
                ? `Selected: ${subtitleFile.name}`
                : initial?.subtitleKey
                  ? 'Subtitles are attached. Choose a file only to replace them.'
                  : 'Optional.'
            }
          >
            <input
              id="episode-subtitles"
              type="file"
              accept=".vtt,.lrc,.txt,text/vtt,text/plain"
              className="input-file"
              onChange={(event) => setSubtitleFile(event.target.files?.[0] ?? null)}
            />
          </Field>
        </FieldRow>

        <ProgressLine progress={progress} />
        {error && <FormError>{error}</FormError>}
        <FormActions
          busy={progress !== null}
          label={initial ? 'Save changes' : 'Create episode'}
          onCancel={onClose}
          cancelDisabled={progress !== null}
        />
      </form>
    </Modal>
  );
}

interface VoiceoverFormProps extends FormShellProps {
  movieId?: number;
  episodeId?: number;
  onSubmit: (draft: VoiceoverDraft) => Promise<void>;
}export function VoiceoverForm({ title, eyebrow, movieId, episodeId, onSubmit, onClose }: VoiceoverFormProps) {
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
        <FieldRow>
          <TextField
            id="voiceover-name"
            label="Name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Original · Russian dub"
            maxLength={120}
            autoFocus
            required
          />
          <TextField
            id="voiceover-language"
            label="Language"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            placeholder="ru"
            maxLength={20}
          />
        </FieldRow>

        <Field
          label="Full video or audio track"
          htmlFor="voiceover-file"
          hint={
            file
              ? `Selected: ${file.name}`
              : 'Prefer an audio track (.m4a/.mp3) — the server builds the AAC HLS track from it. A full video dub is converted too.'
          }
        >
          <input
            id="voiceover-file"
            type="file"
            accept="video/mp4,video/webm,audio/mpeg,audio/mp4,audio/flac,audio/wav,audio/ogg,.mp4,.webm,.mp3,.m4a,.flac,.wav,.ogg"
            className="input-file"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            required
          />
        </Field>

        <Field label="Subtitles (.vtt, LRC or plain text — optional)" htmlFor="voiceover-subtitles">
          <input
            id="voiceover-subtitles"
            type="file"
            accept=".vtt,.lrc,.txt,text/vtt,text/plain"
            className="input-file"
            onChange={(event) => setSubtitleFile(event.target.files?.[0] ?? null)}
          />
        </Field>

        <ProgressLine progress={progress} />
        {error && <FormError>{error}</FormError>}
        <FormActions
          busy={progress !== null}
          label="Add voiceover"
          onCancel={onClose}
          cancelDisabled={progress !== null}
        />
      </form>
    </Modal>
  );
}

export interface SubtitleFormDraft {
  name: string;
  language: string;
  file: File;
}

interface SubtitleFormProps extends FormShellProps {
  onSubmit: (draft: SubtitleFormDraft) => Promise<void>;
}

export function SubtitleForm({ title, eyebrow, onSubmit, onClose }: SubtitleFormProps) {
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (!file) throw new Error('Attach a .vtt, LRC or plain-text subtitle file.');
      await onSubmit({ name, language, file });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the subtitles.');
      setBusy(false);
    }
  };

  return (
    <Modal title={title} eyebrow={eyebrow} onClose={busy ? () => undefined : onClose}>
      <form className="form-grid" onSubmit={submit}>
        <FieldRow>
          <TextField
            id="subtitle-name"
            label="Name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="English (SDH)"
            maxLength={120}
            autoFocus
            required
          />
          <TextField
            id="subtitle-language"
            label="Language"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            placeholder="en"
            maxLength={20}
          />
        </FieldRow>

        <Field
          label="Subtitles (.vtt, LRC or plain text)"
          htmlFor="subtitle-file"
          hint={file ? `Selected: ${file.name}` : 'Stored as WebVTT; plain lines follow the film timing.'}
        >
          <input
            id="subtitle-file"
            type="file"
            accept=".vtt,.lrc,.txt,text/vtt,text/plain"
            className="input-file"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            required
          />
        </Field>

        {error && <FormError>{error}</FormError>}
        <FormActions
          busy={busy}
          label="Add subtitles"
          onCancel={onClose}
          cancelDisabled={busy}
        />
      </form>
    </Modal>
  );
}
