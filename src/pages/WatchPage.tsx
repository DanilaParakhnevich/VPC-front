import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, type VideoStreamUrls } from '../api';
import { useAuth } from '../auth';
import { BackLink } from '../components/BackLink';
import { RatingPicker } from '../components/RatingPicker';
import { Select } from '../components/Select';
import { VideoPlayer } from '../components/VideoPlayer';
import { formatDuration } from '../lib/format';
import type { Episode, Movie, Rating, Voiceover } from '../types';

type Kind = 'movie' | 'episode';

interface WatchContext {
  title: string;
  eyebrow: string;
  description: string;
  posterUrl: string;
  durationSeconds: number | null;
  averageRating: number | null;
  ratingCount: number;
  target: Kind;
  targetId: number;
  voiceoverTarget: { movieId?: number; episodeId?: number };
}

export function WatchPage() {
  const { kind: rawKind, id } = useParams();
  const targetId = Number(id);
  const kind: Kind = rawKind === 'episode' ? 'episode' : 'movie';
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedVoiceover = searchParams.get('vo');
  const voiceoverId = selectedVoiceover ? Number(selectedVoiceover) : null;

  const [context, setContext] = useState<WatchContext | null>(null);
  const [voiceovers, setVoiceovers] = useState<Voiceover[]>([]);
  const [rating, setRating] = useState<Rating | null>(null);
  const [baseStream, setBaseStream] = useState<VideoStreamUrls | null>(null);
  const [voiceStream, setVoiceStream] = useState<VideoStreamUrls | null>(null);
  const [loading, setLoading] = useState(true);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ratingBusy, setRatingBusy] = useState(false);

  const loadContext = useCallback(async () => {
    if (!token || !Number.isFinite(targetId)) return;
    setLoading(true);
    setError(null);
    try {
      if (kind === 'movie') {
        const movie: Movie = await api.getMovie(token, targetId);
        setContext({
          title: movie.title,
          eyebrow: movie.releaseYear ? `Film · ${movie.releaseYear}` : 'Film',
          description: movie.description ?? '',
          posterUrl: movie.posterUrl ?? '',
          durationSeconds: movie.durationSeconds,
          averageRating: movie.averageRating,
          ratingCount: movie.ratingCount,
          target: 'movie',
          targetId: movie.id,
          voiceoverTarget: { movieId: movie.id },
        });
      } else {
        const episode: Episode = await api.getEpisode(token, targetId);
        const series = await api.getSeries(token, episode.seriesId).catch(() => null);
        setContext({
          title:
            series && series.seasons.length > 0
              ? `${series.title} · S${String(series.seasons.find((s) => s.id === episode.seasonId)?.number ?? 1).padStart(2, '0')}E${String(episode.number).padStart(2, '0')}`
              : episode.title,
          eyebrow: episode.title,
          description: episode.description ?? '',
          posterUrl: series?.posterUrl ?? '',
          durationSeconds: episode.durationSeconds,
          averageRating: episode.averageRating,
          ratingCount: episode.ratingCount,
          target: 'episode',
          targetId: episode.id,
          voiceoverTarget: { episodeId: episode.id },
        });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load this video.');
    } finally {
      setLoading(false);
    }
  }, [token, targetId, kind]);

  useEffect(() => {
    void loadContext();
  }, [loadContext]);

  useEffect(() => {
    if (!token || !Number.isFinite(targetId)) return;
    const target: { movieId?: number; episodeId?: number } =
      kind === 'movie' ? { movieId: targetId } : { episodeId: targetId };
    void api
      .getVoiceovers(token, target)
      .then(setVoiceovers)
      .catch(() => setVoiceovers([]));
    void api
      .getRating(token, kind, targetId)
      .then(setRating)
      .catch(() => setRating(null));
  }, [token, kind, targetId]);

  const loadBaseStream = useCallback(async (): Promise<VideoStreamUrls> => {
    if (!token) throw new Error('You are not signed in.');
    return kind === 'movie'
      ? api.getMovieStream(token, targetId)
      : api.getEpisodeStream(token, targetId);
  }, [token, kind, targetId]);

  useEffect(() => {
    if (!token || !Number.isFinite(targetId)) return;
    let cancelled = false;
    setBaseStream(null);
    setStreamError(null);
    void loadBaseStream()
      .then((urls) => {
        if (!cancelled) {
          setBaseStream(urls);
          setStreamError(null);
        }
      })
      .catch((cause) => {
        if (!cancelled) {
          setStreamError(cause instanceof Error ? cause.message : 'This video cannot be played yet.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, targetId, loadBaseStream]);

  useEffect(() => {
    if (!token || !Number.isFinite(targetId) || baseStream?.hlsState !== 'PROCESSING') return;
    const timer = window.setInterval(() => {
      void loadBaseStream()
        .then((urls) => {
          setBaseStream((current) => {
            if (!current) return urls;
            const same =
              current.hlsState === urls.hlsState &&
              current.masterUrl === urls.masterUrl &&
              current.videoUrl === urls.videoUrl;
            return same ? current : urls;
          });
        })
        .catch(() => undefined);
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [token, targetId, baseStream?.hlsState, loadBaseStream]);

  const hlsReady = Boolean(baseStream?.masterUrl);
  const hasBaseStream = Boolean(baseStream);

  useEffect(() => {
    if (!token || voiceoverId === null || !hasBaseStream || hlsReady) {
      setVoiceStream(null);
      return;
    }
    let cancelled = false;
    setVoiceStream(null);
    void api
      .getVoiceoverStream(token, voiceoverId)
      .then((urls) => {
        if (!cancelled) setVoiceStream(urls);
      })
      .catch((cause) => {
        if (!cancelled) {
          setStreamError(
            cause instanceof Error ? cause.message : 'This voiceover cannot be played yet.',
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, voiceoverId, hasBaseStream, hlsReady]);

  const activeStream = hlsReady ? baseStream : voiceStream ?? baseStream;

  const voiceoverOptions = useMemo(
    () => [
      { value: '', label: 'Original audio' },
      ...voiceovers
        .filter((voiceover) => voiceover.videoKey || voiceover.audioKey)
        .map((voiceover) => ({
          value: String(voiceover.id),
          label: voiceover.language ? `${voiceover.name} · ${voiceover.language}` : voiceover.name,
        })),
    ],
    [voiceovers],
  );

  const rate = async (score: number) => {
    if (!token || !context) return;
    setRatingBusy(true);
    try {
      const next = await api.rate(token, context.target, context.targetId, score);
      setRating(next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the rating.');
    } finally {
      setRatingBusy(false);
    }
  };

  const legacySource = activeStream ? activeStream.videoUrl ?? activeStream.mediaUrl ?? null : null;
  const canPlay = Boolean(activeStream && (activeStream.masterUrl || legacySource));
  const awaitingVoiceover = voiceoverId !== null && hasBaseStream && !hlsReady && !voiceStream;

  if (loading) return <p className="muted">Loading video…</p>;

  if (!context) {
    return (
      <div className="empty-page">
        <p className="eyebrow">Not found</p>
        <h1 className="page-title">This video is not available</h1>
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

      <div className="watch-head">
        <div>
          <p className="eyebrow">{context.eyebrow}</p>
          <h1 className="detail-title">{context.title}</h1>
          {context.description && <p className="detail-desc">{context.description}</p>}
          <p className="detail-meta">
            {context.durationSeconds ? formatDuration(context.durationSeconds) : 'Duration unknown'}
            {context.averageRating !== null ? ` · ${context.averageRating.toFixed(1)}/10` : ''}
            {context.ratingCount ? ` · ${context.ratingCount} ratings` : ''}
          </p>
        </div>
        {voiceoverOptions.length > 1 && (
          <div className="watch-voiceover">
            <span className="field-label">Audio</span>
            <Select
              value={selectedVoiceover ?? ''}
              options={voiceoverOptions}
              onChange={(value) => {
                setStreamError(null);
                const next = new URLSearchParams(searchParams);
                if (value) next.set('vo', value);
                else next.delete('vo');
                setSearchParams(next, { replace: true });
              }}
              ariaLabel="Voiceover"
            />
          </div>
        )}
      </div>

      <div className="watch-player">
        {canPlay && activeStream ? (
          <VideoPlayer
            stream={activeStream}
            poster={context.posterUrl}
            voiceoverId={hlsReady ? voiceoverId : null}
            voiceovers={voiceovers}
          />
        ) : (
          <div className="watch-placeholder">
            {streamError && !awaitingVoiceover ? (
              <>
                <p className="form-error">{streamError}</p>
                <p className="hint">Moderators can attach a video from the film or episode page.</p>
              </>
            ) : (
              <>
                <span className="spinner" />
                <p className="muted">
                  {activeStream?.hlsState === 'PROCESSING'
                    ? 'Packaging the stream — this can take a few minutes.'
                    : awaitingVoiceover
                      ? 'Loading the voiceover…'
                      : 'Preparing the stream…'}
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {baseStream?.hlsState === 'PROCESSING' && (
        <p className="hint watch-hint">
          HLS packaging is running in the background. The original file plays meanwhile; alternate
          audio tracks appear once it finishes.
        </p>
      )}
      {baseStream?.hlsState === 'FAILED' && (
        <p className="hint watch-hint">
          HLS packaging failed, so the original file is used. Re-upload the media to retry.
        </p>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Your rating</h2>
        </div>
        <div className="card rating-card">
          <RatingPicker
            average={rating?.averageRating ?? context.averageRating}
            count={rating?.ratingCount ?? context.ratingCount}
            mine={rating?.score ?? null}
            onRate={(score) => void rate(score)}
            busy={ratingBusy}
          />
        </div>
      </section>
    </>
  );
}
