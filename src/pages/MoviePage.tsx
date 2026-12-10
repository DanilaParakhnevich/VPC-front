import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, type MovieDraft, type VoiceoverDraft } from '../api';
import { useAuth } from '../auth';
import { ActionMenu } from '../components/ActionMenu';
import { BackLink } from '../components/BackLink';
import { Cover } from '../components/Cover';
import { HlsStatusChip } from '../components/HlsStatusChip';
import { IconPlay, IconPlus, IconSubtitles, IconVideo } from '../components/Icons';
import { Modal } from '../components/Modal';
import { RatingPicker } from '../components/RatingPicker';
import { SubtitleManager } from '../components/SubtitleManager';
import { VideoUploadModal } from '../components/VideoUploadModal';
import { MovieForm, VoiceoverForm } from '../components/VideoForms';
import { formatLongDuration } from '../lib/format';
import { buildSubtitleVtt, probeMediaDuration } from '../lib/subtitles';
import type { Movie, Rating, Voiceover } from '../types';

export function MoviePage() {
  const { id } = useParams();
  const movieId = Number(id);
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const canManage = Boolean(user && user.role !== 'USER');

  const [movie, setMovie] = useState<Movie | null>(null);
  const [rating, setRating] = useState<Rating | null>(null);
  const [voiceovers, setVoiceovers] = useState<Voiceover[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [posterBusy, setPosterBusy] = useState(false);
  const [addingVoiceover, setAddingVoiceover] = useState(false);
  const [deletingVoiceover, setDeletingVoiceover] = useState<Voiceover | null>(null);
  const [managingSubtitles, setManagingSubtitles] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!token || !Number.isFinite(movieId)) return;
    setLoading(true);
    setError(null);
    try {
      const [nextMovie, nextRating, nextVoiceovers] = await Promise.all([
        api.getMovie(token, movieId),
        api.getRating(token, 'movie', movieId).catch(() => null),
        api.getVoiceovers(token, { movieId }).catch(() => [] as Voiceover[]),
      ]);
      setMovie(nextMovie);
      setRating(nextRating);
      setVoiceovers(nextVoiceovers);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the film.');
    } finally {
      setLoading(false);
    }
  }, [token, movieId]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (draft: MovieDraft) => {
    if (!token) throw new Error('You are not signed in.');
    const updated = await api.updateMovie(token, movieId, draft);
    let subtitleText: string | null = null;
    if (draft.subtitleFile) {
      const duration = draft.videoFile ? await probeMediaDuration(draft.videoFile) : null;
      subtitleText = buildSubtitleVtt(await draft.subtitleFile.text(), duration);
      if (!subtitleText) throw new Error('That subtitles file has no readable text.');
    }
    if (draft.videoFile) {
      await api.attachMovieMedia(token, movieId, {
        file: draft.videoFile,
        subtitleText,
        onProgress: draft.onProgress,
      });
    } else if (subtitleText) {
      await api.attachMovieMedia(token, movieId, { subtitleText, videoKey: updated.videoKey });
    }
    setEditing(false);
    await load();
  };

  const uploadMedia = async ({
    file,
    subtitleText,
    removeSubtitles,
    onProgress,
  }: {
    file: File | null;
    subtitleText: string | null;
    removeSubtitles: boolean;
    onProgress: (fraction: number) => void;
  }) => {
    if (!token || !movie) throw new Error('You are not signed in.');
    await api.attachMovieMedia(token, movie.id, {
      file,
      subtitleText,
      removeSubtitles,
      videoKey: movie.videoKey,
      onProgress,
    });
    setUploading(false);
    await load();
  };

  const makePoster = async () => {
    if (!token || !movie) return;
    setPosterBusy(true);
    setError(null);
    try {
      const updated = await api.makeMoviePoster(token, movie.id);
      setMovie(updated);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not generate the poster.');
    } finally {
      setPosterBusy(false);
    }
  };

  const rate = async (score: number) => {
    if (!token) return;
    setBusy(true);
    try {
      const next = await api.rate(token, 'movie', movieId, score);
      setRating(next);
      setMovie((current) =>
        current
          ? { ...current, averageRating: next.averageRating, ratingCount: next.ratingCount }
          : current,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the rating.');
    } finally {
      setBusy(false);
    }
  };

  const removeMovie = async () => {
    if (!token) return;
    setBusy(true);
    try {
      await api.deleteMovie(token, movieId);
      navigate('/videos', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the film.');
      setBusy(false);
    }
  };

  const addVoiceover = async (draft: VoiceoverDraft) => {
    if (!token) throw new Error('You are not signed in.');
    const voiceover = await api.createVoiceover(token, { ...draft, movieId });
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
    setAddingVoiceover(false);
    await load();
  };

  const removeVoiceover = async () => {
    if (!token || !deletingVoiceover) return;
    setBusy(true);
    try {
      await api.deleteVoiceover(token, deletingVoiceover.id);
      setDeletingVoiceover(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the voiceover.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="muted">Loading film…</p>;

  if (!movie) {
    return (
      <div className="empty-page">
        <p className="eyebrow">Not found</p>
        <h1 className="page-title">This film is not on the shelf</h1>
        <p className="muted">{error}</p>
        <Link className="btn" to="/videos">
          Back to video
        </Link>
      </div>
    );
  }

  return (
    <>
      <BackLink to="/videos">All video</BackLink>

      <div className="film-hero">
        {movie.backdropUrl && (
          <img className="film-backdrop" src={movie.backdropUrl} alt="" aria-hidden="true" />
        )}
        <div className="detail-head film-hero-inner">
          <Cover title={movie.title} seed={`movie-${movie.id}`} size="xl" imageUrl={movie.posterUrl} />
          <div className="detail-info">
            <p className="eyebrow">Film{movie.releaseYear ? ` · ${movie.releaseYear}` : ''}</p>
            <h1 className="detail-title">{movie.title}</h1>
            {movie.description && <p className="detail-desc">{movie.description}</p>}
            <p className="detail-meta">
              {movie.durationSeconds ? formatLongDuration(movie.durationSeconds) : 'Duration unknown'}
              {' · '}
              {movie.averageRating !== null ? `${movie.averageRating.toFixed(1)}/10` : 'Not rated'}
              {movie.ratingCount ? ` · ${movie.ratingCount} ratings` : ''}
            </p>
            <div className="detail-actions">
              {movie.videoKey ? (
                <Link className="btn btn-primary" to={`/videos/watch/movie/${movie.id}`}>
                  <IconPlay size={16} />
                  Watch
                </Link>
              ) : (
                <button className="btn btn-primary" disabled>
                  <IconVideo size={16} />
                  No video yet
                </button>
              )}
              {canManage && (
                <>
                  <button className="btn" onClick={() => setUploading(true)}>
                    {movie.videoKey ? 'Replace video' : 'Upload video'}
                  </button>
                  {movie.videoKey && (
                    <button className="btn" onClick={() => void makePoster()} disabled={posterBusy}>
                      {posterBusy ? 'Making poster…' : 'Poster from video'}
                    </button>
                  )}
                  <ActionMenu
                    label={movie.title}
                    onEdit={() => setEditing(true)}
                    onDelete={() => setDeleting(true)}
                  />
                </>
              )}
              {movie.videoKey && <HlsStatusChip kind="movie" id={movie.id} />}
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Your rating</h2>
        </div>
        <div className="card rating-card">
          <RatingPicker
            average={movie.averageRating}
            count={movie.ratingCount}
            mine={rating?.score ?? null}
            onRate={(score) => void rate(score)}
            busy={busy}
          />
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Voiceovers</h2>
          {canManage && (
            <button className="link-btn" onClick={() => setAddingVoiceover(true)}>
              <IconPlus size={13} /> Add voiceover
            </button>
          )}
        </div>
        {voiceovers.length === 0 ? (
          <p className="empty">No alternative voice tracks yet — the original audio is used.</p>
        ) : (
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
                    onClick={() => setDeletingVoiceover(voiceover)}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <p className="hint">Pick a voiceover on the watch screen before playback starts.</p>
      </section>

      {canManage && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Subtitles</h2>
            <button className="link-btn" onClick={() => setManagingSubtitles(true)}>
              <IconSubtitles size={13} /> Manage subtitles
            </button>
          </div>
          <p className="hint">
            Standalone translations — available in the player with any audio track once the HLS
            package is ready.
          </p>
        </section>
      )}

      {editing && (
        <MovieForm
          title={`Edit “${movie.title}”`}
          eyebrow="Film"
          initial={movie}
          onClose={() => setEditing(false)}
          onSubmit={save}
        />
      )}

      {uploading && (
        <VideoUploadModal
          title="Film media"
          eyebrow={movie.title}
          hasExistingVideo={Boolean(movie.videoKey)}
          hasExistingSubtitles={Boolean(movie.subtitleKey)}
          onClose={() => setUploading(false)}
          onSubmit={uploadMedia}
        />
      )}

      {addingVoiceover && (
        <VoiceoverForm
          title="Add a voiceover"
          eyebrow={movie.title}
          movieId={movie.id}
          onClose={() => setAddingVoiceover(false)}
          onSubmit={addVoiceover}
        />
      )}

      {managingSubtitles && (
        <SubtitleManager
          title={movie.title}
          eyebrow="Film subtitles"
          movieId={movie.id}
          onClose={() => setManagingSubtitles(false)}
        />
      )}

      {deletingVoiceover && (
        <Modal
          title={`Delete “${deletingVoiceover.name}”?`}
          eyebrow="Voiceover"
          onClose={() => setDeletingVoiceover(null)}
          footer={
            <>
              <button className="btn btn-danger" onClick={() => void removeVoiceover()} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete voiceover'}
              </button>
              <button className="btn btn-quiet" onClick={() => setDeletingVoiceover(null)} disabled={busy}>
                Keep it
              </button>
            </>
          }
        >
          <p className="muted">The media file is removed from storage together with this voiceover.</p>
        </Modal>
      )}

      {deleting && (
        <Modal
          title={`Delete “${movie.title}”?`}
          eyebrow="Film"
          onClose={() => setDeleting(false)}
          footer={
            <>
              <button className="btn btn-danger" onClick={() => void removeMovie()} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete film'}
              </button>
              <button className="btn btn-quiet" onClick={() => setDeleting(false)} disabled={busy}>
                Keep it
              </button>
            </>
          }
        >
          <p className="muted">The video, subtitles and voiceover media are removed from storage.</p>
        </Modal>
      )}
    </>
  );
}
