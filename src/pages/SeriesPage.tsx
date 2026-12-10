import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  api,
  type EpisodeDraft,
  type SeasonDraft,
  type SeriesDraft,
} from '../api';
import { useAuth } from '../auth';
import { ActionMenu } from '../components/ActionMenu';
import { BackLink } from '../components/BackLink';
import { Cover } from '../components/Cover';
import { HlsStatusChip } from '../components/HlsStatusChip';
import { IconPlay, IconPlus, IconVideo } from '../components/Icons';
import { Modal } from '../components/Modal';
import { SubtitleManager } from '../components/SubtitleManager';
import { VideoUploadModal } from '../components/VideoUploadModal';
import { VoiceoverManager } from '../components/VoiceoverManager';
import { EpisodeForm, SeasonForm, SeriesForm } from '../components/VideoForms';
import { formatDuration } from '../lib/format';
import { buildSubtitleVtt, probeMediaDuration } from '../lib/subtitles';
import type { Episode, Season, Series } from '../types';

export function SeriesPage() {
  const { id } = useParams();
  const seriesId = Number(id);
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const canManage = Boolean(user && user.role !== 'USER');

  const [series, setSeries] = useState<Series | null>(null);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [editingSeries, setEditingSeries] = useState(false);
  const [seriesForm, setSeriesForm] = useState<{ season?: Season } | null>(null);
  const [episodeForm, setEpisodeForm] = useState<{ seasonId: number; episode?: Episode } | null>(null);
  const [uploading, setUploading] = useState<Episode | null>(null);
  const [voicesFor, setVoicesFor] = useState<Episode | null>(null);
  const [subtitlesFor, setSubtitlesFor] = useState<Episode | null>(null);
  const [deletingSeries, setDeletingSeries] = useState(false);
  const [deletingSeason, setDeletingSeason] = useState<Season | null>(null);
  const [deletingEpisode, setDeletingEpisode] = useState<Episode | null>(null);

  const load = useCallback(async () => {
    if (!token || !Number.isFinite(seriesId)) return;
    setLoading(true);
    setError(null);
    try {
      const nextSeries = await api.getSeries(token, seriesId);
      const [nextSeasons, nextEpisodes] = await Promise.all([
        api.getSeasons(token, seriesId),
        api.getEpisodes(token, { seriesId }),
      ]);
      setSeries(nextSeries);
      setSeasons(nextSeasons);
      setEpisodes(nextEpisodes);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the series.');
    } finally {
      setLoading(false);
    }
  }, [token, seriesId]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveSeries = async (draft: SeriesDraft) => {
    if (!token) throw new Error('You are not signed in.');
    await api.updateSeries(token, seriesId, draft);
    setEditingSeries(false);
    await load();
  };

  const saveSeason = async (draft: Omit<SeasonDraft, 'seriesId'>) => {
    if (!token || !seriesForm) throw new Error('You are not signed in.');
    if (seriesForm.season) {
      await api.updateSeason(token, seriesForm.season.id, draft);
    } else {
      await api.createSeason(token, { ...draft, seriesId });
    }
    setSeriesForm(null);
    await load();
  };

  const saveEpisode = async (draft: EpisodeDraft) => {
    if (!token || !episodeForm) throw new Error('You are not signed in.');
    const { seasonId, episode } = episodeForm;
    if (!episode) {
      const created = await api.createEpisode(token, { ...draft, seasonId });
      try {
        await attachEpisode(created, draft);
      } catch (cause) {
        await api.deleteEpisode(token, created.id).catch(() => undefined);
        throw cause;
      }
    } else {
      const updated = await api.updateEpisode(token, episode.id, {
        seasonId,
        number: draft.number,
        title: draft.title,
        description: draft.description,
      });
      await attachEpisode(updated, draft);
    }
    setEpisodeForm(null);
    await load();
  };

  const attachEpisode = async (
    episode: Episode,
    draft: Pick<EpisodeDraft, 'videoFile' | 'subtitleFile' | 'onProgress'>,
  ) => {
    if (!token) throw new Error('You are not signed in.');
    if (!draft.videoFile && !draft.subtitleFile) return;
    const duration = draft.videoFile ? await probeMediaDuration(draft.videoFile) : null;
    const subtitleText = draft.subtitleFile
      ? buildSubtitleVtt(await draft.subtitleFile.text(), duration)
      : null;
    if (draft.subtitleFile && !subtitleText) {
      throw new Error('That subtitles file has no readable text.');
    }
    await api.attachEpisodeMedia(token, episode.id, {
      file: draft.videoFile,
      subtitleText,
      videoKey: episode.videoKey,
      onProgress: draft.onProgress,
    });
  };

  const uploadEpisodeMedia = async ({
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
    if (!token || !uploading) throw new Error('You are not signed in.');
    await api.attachEpisodeMedia(token, uploading.id, {
      file,
      subtitleText,
      removeSubtitles,
      videoKey: uploading.videoKey,
      onProgress,
    });
    setUploading(null);
    await load();
  };

  const removeSeries = async () => {
    if (!token) return;
    setBusy(true);
    try {
      await api.deleteSeries(token, seriesId);
      navigate('/videos', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the series.');
      setBusy(false);
    }
  };

  const removeSeason = async () => {
    if (!token || !deletingSeason) return;
    setBusy(true);
    try {
      await api.deleteSeason(token, deletingSeason.id);
      setDeletingSeason(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the season.');
    } finally {
      setBusy(false);
    }
  };

  const removeEpisode = async () => {
    if (!token || !deletingEpisode) return;
    setBusy(true);
    try {
      await api.deleteEpisode(token, deletingEpisode.id);
      setDeletingEpisode(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete the episode.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="muted">Loading series…</p>;

  if (!series) {
    return (
      <div className="empty-page">
        <p className="eyebrow">Not found</p>
        <h1 className="page-title">This series is not on the shelf</h1>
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
        {series.backdropUrl && (
          <img className="film-backdrop" src={series.backdropUrl} alt="" aria-hidden="true" />
        )}
        <div className="detail-head film-hero-inner">
          <Cover title={series.title} seed={`series-${series.id}`} size="xl" imageUrl={series.posterUrl} />
          <div className="detail-info">
            <p className="eyebrow">
              Series
              {series.startYear ? ` · ${series.startYear}${series.endYear && series.endYear !== series.startYear ? `–${series.endYear}` : ''}` : ''}
            </p>
            <h1 className="detail-title">{series.title}</h1>
            {series.description && <p className="detail-desc">{series.description}</p>}
            <p className="detail-meta">
              {series.seasons.length} {series.seasons.length === 1 ? 'season' : 'seasons'}
              {' · '}
              {series.episodeCount} {series.episodeCount === 1 ? 'episode' : 'episodes'}
            </p>
            {canManage && (
              <div className="detail-actions">
                <button className="btn" onClick={() => setSeriesForm({})}>
                  <IconPlus size={15} />
                  Add season
                </button>
                <ActionMenu
                  label={series.title}
                  onEdit={() => setEditingSeries(true)}
                  onDelete={() => setDeletingSeries(true)}
                />
              </div>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>

      {seasons.length === 0 && (
        <p className="empty">No seasons yet — a season holds the episodes.</p>
      )}

      {seasons.map((season) => {
        const list = episodes
          .filter((episode) => episode.seasonId === season.id)
          .sort((a, b) => a.number - b.number);
        return (
          <section className="section" key={season.id}>
            <div className="section-head">
              <h2 className="section-title">
                Season {season.number}
                {season.title && <span className="section-sub"> · {season.title}</span>}
              </h2>
              <div className="section-actions">
                {canManage && (
                  <>
                    <button
                      className="link-btn"
                      onClick={() => setEpisodeForm({ seasonId: season.id })}
                    >
                      <IconPlus size={13} /> Episode
                    </button>
                    <ActionMenu
                      label={`Season ${season.number}`}
                      onEdit={() => setSeriesForm({ season })}
                      onDelete={() => setDeletingSeason(season)}
                    />
                  </>
                )}
              </div>
            </div>

            {list.length === 0 ? (
              <p className="empty">No episodes in this season yet.</p>
            ) : (
              <div className="episode-list">
                {list.map((episode) => (
                  <div className="episode-row" key={episode.id}>
                    <span className="episode-number">{String(episode.number).padStart(2, '0')}</span>
                    <div className="episode-main">
                      <p className="episode-title">{episode.title}</p>
                      <p className="episode-meta">
                        {episode.durationSeconds ? formatDuration(episode.durationSeconds) : 'No duration'}
                        {episode.averageRating !== null
                          ? ` · ${episode.averageRating.toFixed(1)}/10`
                          : ''}
                        {episode.ratingCount ? ` · ${episode.ratingCount} ratings` : ''}
                        {episode.subtitleKey ? ' · subtitles' : ''}
                        {episode.videoKey && <HlsStatusChip kind="episode" id={episode.id} />}
                      </p>
                    </div>
                    <div className="episode-actions">
                      {episode.videoKey ? (
                        <Link className="btn btn-primary btn-small" to={`/videos/watch/episode/${episode.id}`}>
                          <IconPlay size={14} />
                          Watch
                        </Link>
                      ) : (
                        <span className="muted-inline">
                          <IconVideo size={14} /> No video
                        </span>
                      )}
                      <button className="btn btn-quiet btn-small" onClick={() => setVoicesFor(episode)}>
                        Voices
                      </button>
                      <button className="btn btn-quiet btn-small" onClick={() => setSubtitlesFor(episode)}>
                        Subtitles
                      </button>
                      {canManage && (
                        <>
                          <button className="btn btn-quiet btn-small" onClick={() => setUploading(episode)}>
                            Media
                          </button>
                          <ActionMenu
                            label={episode.title}
                            onEdit={() => setEpisodeForm({ seasonId: season.id, episode })}
                            onDelete={() => setDeletingEpisode(episode)}
                          />
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}

      {editingSeries && (
        <SeriesForm
          title={`Edit “${series.title}”`}
          eyebrow="Series"
          initial={series}
          onClose={() => setEditingSeries(false)}
          onSubmit={saveSeries}
        />
      )}

      {seriesForm && (
        <SeasonForm
          title={seriesForm.season ? `Edit season ${seriesForm.season.number}` : 'New season'}
          eyebrow={series.title}
          initial={seriesForm.season}
          onClose={() => setSeriesForm(null)}
          onSubmit={saveSeason}
        />
      )}

      {episodeForm && (
        <EpisodeForm
          title={episodeForm.episode ? `Edit “${episodeForm.episode.title}”` : 'New episode'}
          eyebrow={series.title}
          seasons={seasons}
          initial={episodeForm.episode}
          initialSeasonId={episodeForm.seasonId}
          onClose={() => setEpisodeForm(null)}
          onSubmit={saveEpisode}
        />
      )}

      {uploading && (
        <VideoUploadModal
          title="Episode media"
          eyebrow={uploading.title}
          hasExistingVideo={Boolean(uploading.videoKey)}
          hasExistingSubtitles={Boolean(uploading.subtitleKey)}
          onClose={() => setUploading(null)}
          onSubmit={uploadEpisodeMedia}
        />
      )}

      {voicesFor && (
        <VoiceoverManager
          title={voicesFor.title}
          eyebrow={series.title}
          episodeId={voicesFor.id}
          onClose={() => setVoicesFor(null)}
        />
      )}

      {subtitlesFor && (
        <SubtitleManager
          title={subtitlesFor.title}
          eyebrow={series.title}
          episodeId={subtitlesFor.id}
          onClose={() => setSubtitlesFor(null)}
        />
      )}

      {deletingSeries && (
        <Modal
          title={`Delete “${series.title}”?`}
          eyebrow="Series"
          onClose={() => setDeletingSeries(false)}
          footer={
            <>
              <button className="btn btn-danger" onClick={() => void removeSeries()} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete series'}
              </button>
              <button className="btn btn-quiet" onClick={() => setDeletingSeries(false)} disabled={busy}>
                Keep it
              </button>
            </>
          }
        >
          <p className="muted">
            Seasons and episodes are removed from the catalogue. Their videos stay in storage.
          </p>
        </Modal>
      )}

      {deletingSeason && (
        <Modal
          title={`Delete season ${deletingSeason.number}?`}
          eyebrow={series.title}
          onClose={() => setDeletingSeason(null)}
          footer={
            <>
              <button className="btn btn-danger" onClick={() => void removeSeason()} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete season'}
              </button>
              <button className="btn btn-quiet" onClick={() => setDeletingSeason(null)} disabled={busy}>
                Keep it
              </button>
            </>
          }
        >
          <p className="muted">Every episode in this season is removed as well.</p>
        </Modal>
      )}

      {deletingEpisode && (
        <Modal
          title={`Delete “${deletingEpisode.title}”?`}
          eyebrow={series.title}
          onClose={() => setDeletingEpisode(null)}
          footer={
            <>
              <button className="btn btn-danger" onClick={() => void removeEpisode()} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete episode'}
              </button>
              <button className="btn btn-quiet" onClick={() => setDeletingEpisode(null)} disabled={busy}>
                Keep it
              </button>
            </>
          }
        >
          <p className="muted">The episode video and subtitles are removed from storage.</p>
        </Modal>
      )}
    </>
  );
}
