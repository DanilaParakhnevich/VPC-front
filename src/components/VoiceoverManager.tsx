import { useCallback, useEffect, useState } from 'react';
import { api, type VoiceoverDraft } from '../api';
import { useAuth } from '../auth';
import { buildSubtitleVtt, probeMediaDuration } from '../lib/subtitles';
import type { Voiceover } from '../types';
import { Modal } from './Modal';
import { VoiceoverForm } from './VideoForms';

interface VoiceoverManagerProps {
  title: string;
  eyebrow?: string;
  movieId?: number;
  episodeId?: number;
  onClose: () => void;
}

export function VoiceoverManager({ title, eyebrow, movieId, episodeId, onClose }: VoiceoverManagerProps) {
  const { token, user } = useAuth();
  const canManage = Boolean(user && user.role !== 'USER');
  const [voiceovers, setVoiceovers] = useState<Voiceover[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Voiceover | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setVoiceovers(await api.getVoiceovers(token, { movieId, episodeId }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the voiceovers.');
    } finally {
      setLoading(false);
    }
  }, [token, movieId, episodeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async (draft: VoiceoverDraft) => {
    if (!token) throw new Error('You are not signed in.');
    const voiceover = await api.createVoiceover(token, { ...draft, movieId, episodeId });
    try {
      if (!draft.file) throw new Error('Attach a video or audio track.');
      const subtitleText = draft.subtitleFile
        ? buildSubtitleVtt(await draft.subtitleFile.text(), await probeMediaDuration(draft.file))
        : null;
      await api.attachVoiceoverMedia(token, voiceover.id, {
        file: draft.file,
        subtitleText,
        onProgress: draft.onProgress,
      });
    } catch (cause) {
      await api.deleteVoiceover(token, voiceover.id).catch(() => undefined);
      throw cause;
    }
    setAdding(false);
    await load();
  };

  const remove = async () => {
    if (!token || !deleting) return;
    setBusy(true);
    try {
      await api.deleteVoiceover(token, deleting.id);
      setDeleting(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the voiceover.');
    } finally {
      setBusy(false);
    }
  };

  if (adding) {
    return (
      <VoiceoverForm
        title="Add a voiceover"
        eyebrow={title}
        movieId={movieId}
        episodeId={episodeId}
        onClose={() => setAdding(false)}
        onSubmit={add}
      />
    );
  }

  if (deleting) {
    return (
      <Modal
        title={`Delete “${deleting.name}”?`}
        eyebrow="Voiceover"
        onClose={() => setDeleting(null)}
        footer={
          <>
            <button className="btn btn-danger" onClick={() => void remove()} disabled={busy}>
              {busy ? 'Deleting…' : 'Delete voiceover'}
            </button>
            <button className="btn btn-quiet" onClick={() => setDeleting(null)} disabled={busy}>
              Keep it
            </button>
          </>
        }
      >
        <p className="muted">The media file is removed from storage together with this voiceover.</p>
      </Modal>
    );
  }

  return (
    <Modal
      title="Voiceovers"
      eyebrow={eyebrow ?? title}
      onClose={onClose}
      footer={
        <>
          {canManage && (
            <button className="btn btn-primary" onClick={() => setAdding(true)}>
              Add voiceover
            </button>
          )}
          <button className="btn btn-quiet" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      {loading && <p className="muted">Loading voiceovers…</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {!loading && voiceovers.length === 0 && (
        <p className="muted">No alternative voice tracks — the original audio is used.</p>
      )}
      {voiceovers.length > 0 && (
        <div className="voiceover-list">
          {voiceovers.map((voiceover) => (
            <div className="voiceover-chip" key={voiceover.id}>
              <span className="voiceover-name">{voiceover.name}</span>
              {voiceover.language && <span className="voiceover-lang">{voiceover.language}</span>}
              <span className="voiceover-kind">
                {voiceover.videoKey ? 'video' : voiceover.audioKey ? 'audio' : 'no media'}
              </span>
              {canManage && (
                <button
                  type="button"
                  className="voiceover-remove"
                  aria-label={`Delete ${voiceover.name}`}
                  onClick={() => setDeleting(voiceover)}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="hint">Pick a voiceover on the watch screen before playback starts.</p>
    </Modal>
  );
}
