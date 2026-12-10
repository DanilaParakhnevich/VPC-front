import { useState, type FormEvent } from 'react';
import { buildSubtitleVtt, probeMediaDuration } from '../lib/subtitles';
import { Field, FormActions, FormError } from './Form';
import { Modal } from './Modal';

interface VideoUploadInput {
  file: File | null;
  subtitleText: string | null;
  removeSubtitles: boolean;
  onProgress: (fraction: number) => void;
}

interface VideoUploadModalProps {
  title: string;
  eyebrow?: string;
  hasExistingVideo?: boolean;
  hasExistingSubtitles?: boolean;
  onClose: () => void;
  onSubmit: (input: VideoUploadInput) => Promise<void>;
}

export function VideoUploadModal({
  title,
  eyebrow,
  hasExistingVideo = false,
  hasExistingSubtitles = false,
  onClose,
  onSubmit,
}: VideoUploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null);
  const [removeSubtitles, setRemoveSubtitles] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = progress !== null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const nextSubtitles = subtitleFile ?? null;
    const duration = file ? await probeMediaDuration(file) : null;
    const subtitleText = nextSubtitles ? buildSubtitleVtt(await nextSubtitles.text(), duration) : null;
    if (nextSubtitles && !subtitleText) {
      setError('That subtitles file has no readable text.');
      return;
    }
    if (!file && !subtitleText && !removeSubtitles) {
      setError('Choose a video file, subtitles, or remove the existing subtitles.');
      return;
    }
    if (!file && !hasExistingVideo) {
      setError('Upload a video file before attaching subtitles.');
      return;
    }

    setProgress(0);
    try {
      await onSubmit({
        file,
        subtitleText,
        removeSubtitles: removeSubtitles && !file && !subtitleText,
        onProgress: setProgress,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not upload the media.');
      setProgress(null);
    }
  };

  return (
    <Modal title={title} eyebrow={eyebrow} onClose={busy ? () => undefined : onClose}>
      <form className="form-grid" onSubmit={submit}>
        <Field
          label={hasExistingVideo ? 'Replace video (optional)' : 'Video file'}
          htmlFor="video-file"
          hint={
            file
              ? `Selected: ${file.name}`
              : hasExistingVideo
                ? 'A video is attached. Choose a file only to replace it.'
                : 'MP4 or WebM. Uploaded straight to storage.'
          }
        >
          <input
            id="video-file"
            type="file"
            accept="video/mp4,video/webm,.mp4,.webm"
            className="input-file"
            disabled={busy}
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              if (event.target.files?.[0]) setRemoveSubtitles(false);
            }}
          />
        </Field>

        <Field
          label="Subtitles (.vtt, LRC or plain text — optional)"
          htmlFor="video-subtitles"
          hint={
            subtitleFile
              ? `Selected: ${subtitleFile.name}`
              : hasExistingSubtitles
                ? 'Subtitles are attached. Choose a file only to replace them.'
                : 'Optional. Plain lines are spread evenly across the video.'
          }
          footer={
            hasExistingSubtitles && !subtitleFile && !file ? (
              <label className="check-row form-check">
                <input
                  type="checkbox"
                  checked={removeSubtitles}
                  disabled={busy}
                  onChange={(event) => setRemoveSubtitles(event.target.checked)}
                />
                <span>Remove existing subtitles</span>
              </label>
            ) : undefined
          }
        >
          <input
            id="video-subtitles"
            type="file"
            accept=".vtt,.lrc,.txt,text/vtt,text/plain"
            className="input-file"
            disabled={busy}
            onChange={(event) => {
              setSubtitleFile(event.target.files?.[0] ?? null);
              if (event.target.files?.[0]) setRemoveSubtitles(false);
            }}
          />
        </Field>

        {progress !== null && (
          <div className="upload-progress" role="status">
            <span style={{ width: `${Math.round(progress * 100)}%` }} />
            <em>{Math.round(progress * 100)}%</em>
          </div>
        )}

        {error && <FormError>{error}</FormError>}

        <FormActions
          label="Save media"
          busy={busy}
          busyLabel="Uploading…"
          onCancel={onClose}
          cancelDisabled={busy}
        />
      </form>
    </Modal>
  );
}
