import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { buildSubtitleVtt } from '../lib/subtitles';
import type { Subtitle } from '../types';
import { Modal } from './Modal';
import { SubtitleForm, type SubtitleFormDraft } from './VideoForms';

interface SubtitleManagerProps {
  title: string;
  eyebrow?: string;
  movieId?: number;
  episodeId?: number;
  onClose: () => void;
}

export function SubtitleManager({ title, eyebrow, movieId, episodeId, onClose }: SubtitleManagerProps) {
  const { token, user } = useAuth();
  const canManage = Boolean(user && user.role !== 'USER');
  const [subtitles, setSubtitles] = useState<Subtitle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Subtitle | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      setSubtitles(await api.getSubtitles(token, { movieId, episodeId }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the subtitles.');
    } finally {
      setLoading(false);
    }
  }, [token, movieId, episodeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async (draft: SubtitleFormDraft) => {
    if (!token) throw new Error('You are not signed in.');
    const subtitle = await api.createSubtitle(token, { movieId, episodeId }, {
      name: draft.name,
      language: draft.language,
    });
    try {
      const vtt = buildSubtitleVtt(await draft.file.text());
      if (!vtt) throw new Error('That subtitle file has no readable text.');
      await api.uploadSubtitleFile(token, subtitle.id, vtt);
    } catch (cause) {
      await api.deleteSubtitle(token, subtitle.id).catch(() => undefined);
      throw cause;
    }
    setAdding(false);
    await load();
  };

  const remove = async () => {
    if (!token || !deleting) return;
    setBusy(true);
    try {
      await api.deleteSubtitle(token, deleting.id);
      setDeleting(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the subtitles.');
    } finally {
      setBusy(false);
    }
  };

  if (adding) {
    return (
      <SubtitleForm
        title="Add subtitles"
        eyebrow={title}
        onClose={() => setAdding(false)}
        onSubmit={add}
      />
    );
  }

  if (deleting) {
    return (
      <Modal
        title={`Delete “${deleting.name}”?`}
        eyebrow="Subtitles"
        onClose={() => setDeleting(null)}
        footer={
          <>
            <button className="btn btn-danger" onClick={() => void remove()} disabled={busy}>
              {busy ? 'Deleting…' : 'Delete subtitles'}
            </button>
            <button className="btn btn-quiet" onClick={() => setDeleting(null)} disabled={busy}>
              Keep them
            </button>
          </>
        }
      >
        <p className="muted">The .vtt file is removed from storage together with this track.</p>
      </Modal>
    );
  }

  return (
    <Modal
      title="Subtitles"
      eyebrow={eyebrow ?? title}
      onClose={onClose}
      footer={
        <>
          {canManage && (
            <button className="btn btn-primary" onClick={() => setAdding(true)}>
              Add subtitles
            </button>
          )}
          <button className="btn btn-quiet" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      {loading && <p className="muted">Loading subtitles…</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {!loading && subtitles.length === 0 && (
        <p className="muted">No subtitle translations yet. They appear in the player for every audio track.</p>
      )}
      {subtitles.length > 0 && (
        <div className="voiceover-list">
          {subtitles.map((subtitle) => (
            <div className="voiceover-chip" key={subtitle.id}>
              <span className="voiceover-name">{subtitle.name}</span>
              {subtitle.language && <span className="voiceover-lang">{subtitle.language}</span>}
              <span className="voiceover-kind">
                {subtitle.subtitleKey ? 'attached' : 'no file'}
              </span>
              {canManage && (
                <button
                  type="button"
                  className="voiceover-remove"
                  aria-label={`Delete ${subtitle.name}`}
                  onClick={() => setDeleting(subtitle)}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="hint">
        Translations are independent of voiceovers: pick any of them from the player&apos;s subtitle menu.
      </p>
    </Modal>
  );
}
