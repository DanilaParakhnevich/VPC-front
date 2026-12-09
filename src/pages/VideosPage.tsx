import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type MovieDraft, type SeriesDraft } from '../api';
import { useAuth } from '../auth';
import { Cover } from '../components/Cover';
import { IconPlus, IconSearch } from '../components/Icons';
import { PageHead } from '../components/PageHead';
import { MovieForm, SeriesForm } from '../components/VideoForms';
import { buildSubtitleVtt, probeMediaDuration } from '../lib/subtitles';
import type { Movie, Series } from '../types';

export function VideosPage() {
  const { token, user } = useAuth();
  const canManage = Boolean(user && user.role !== 'USER');
  const [movies, setMovies] = useState<Movie[]>([]);
  const [series, setSeries] = useState<Series[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState<'movie' | 'series' | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [nextMovies, nextSeries] = await Promise.all([
        api.getMovies(token),
        api.getSeriesList(token),
      ]);
      setMovies(nextMovies);
      setSeries(nextSeries);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the video catalogue.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const term = query.trim().toLowerCase();
  const visibleMovies = useMemo(
    () =>
      term
        ? movies.filter((movie) =>
            `${movie.title} ${movie.description ?? ''} ${movie.releaseYear ?? ''}`.toLowerCase().includes(term),
          )
        : movies,
    [movies, term],
  );
  const visibleSeries = useMemo(
    () =>
      term
        ? series.filter((entry) =>
            `${entry.title} ${entry.description ?? ''} ${entry.startYear ?? ''}`.toLowerCase().includes(term),
          )
        : series,
    [series, term],
  );

  const createMovie = async (draft: MovieDraft) => {
    if (!token) throw new Error('You are not signed in.');
    const movie = await api.createMovie(token, draft);
    try {
      let subtitleText: string | null = null;
      if (draft.subtitleFile) {
        const duration = draft.videoFile ? await probeMediaDuration(draft.videoFile) : null;
        subtitleText = buildSubtitleVtt(await draft.subtitleFile.text(), duration);
        if (!subtitleText) throw new Error('That subtitles file has no readable text.');
      }
      if (draft.videoFile) {
        await api.attachMovieMedia(token, movie.id, {
          file: draft.videoFile,
          subtitleText,
          onProgress: draft.onProgress,
        });
      } else if (subtitleText) {
        throw new Error('Upload a video file alongside the subtitles.');
      }
    } catch (cause) {
      await api.deleteMovie(token, movie.id).catch(() => undefined);
      throw cause;
    }
    await load();
    setCreating(null);
  };

  const createSeries = async (draft: SeriesDraft) => {
    if (!token) throw new Error('You are not signed in.');
    await api.createSeries(token, draft);
    await load();
    setCreating(null);
  };

  return (
    <>
      <PageHead eyebrow="Screen library" title="Video">
        {canManage && (
          <>
            <button className="btn btn-primary" onClick={() => setCreating('movie')}>
              <IconPlus size={15} />
              New film
            </button>
            <button className="btn" onClick={() => setCreating('series')}>
              <IconPlus size={15} />
              New series
            </button>
          </>
        )}
      </PageHead>

      <label className="search browse-search">
        <IconSearch />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search films and series"
          aria-label="Search video"
        />
      </label>

      {loading && <p className="muted">Loading the video shelf…</p>}
      {error && (
        <div className="placeholder-panel">
          <p className="form-error">{error}</p>
          <button className="btn" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Films</h2>
              <span className="section-meta">{visibleMovies.length} titles</span>
            </div>
            {visibleMovies.length === 0 ? (
              <p className="empty">
                {term ? `Nothing matches “${query.trim()}”.` : 'No films on the shelf yet.'}
              </p>
            ) : (
              <div className="grid posters-grid">
                {visibleMovies.map((movie) => (
                  <MovieCard key={movie.id} movie={movie} />
                ))}
              </div>
            )}
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Series</h2>
              <span className="section-meta">{visibleSeries.length} titles</span>
            </div>
            {visibleSeries.length === 0 ? (
              <p className="empty">
                {term ? `Nothing matches “${query.trim()}”.` : 'No series on the shelf yet.'}
              </p>
            ) : (
              <div className="grid posters-grid">
                {visibleSeries.map((entry) => (
                  <SeriesCard key={entry.id} series={entry} />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {creating === 'movie' && (
        <MovieForm
          title="Add a film"
          eyebrow="New title"
          onClose={() => setCreating(null)}
          onSubmit={createMovie}
        />
      )}
      {creating === 'series' && (
        <SeriesForm
          title="Add a series"
          eyebrow="New title"
          onClose={() => setCreating(null)}
          onSubmit={createSeries}
        />
      )}
    </>
  );
}

export function MovieCard({ movie }: { movie: Movie }) {
  return (
    <Link to={`/videos/movies/${movie.id}`} className="poster-card">
      <div className="poster-art">
        <Cover title={movie.title} seed={`movie-${movie.id}`} size="fluid" imageUrl={movie.posterUrl} />
        {movie.averageRating !== null && (
          <span className="poster-rating">★ {movie.averageRating.toFixed(1)}</span>
        )}
        {!movie.videoKey && <span className="poster-badge">Draft</span>}
      </div>
      <p className="poster-name">{movie.title}</p>
      <p className="poster-meta">
        Film{movie.releaseYear ? ` · ${movie.releaseYear}` : ''}
        {movie.ratingCount ? ` · ${movie.ratingCount} ratings` : ''}
      </p>
    </Link>
  );
}

export function SeriesCard({ series }: { series: Series }) {
  const years = series.startYear
    ? series.startYear === series.endYear || !series.endYear
      ? String(series.startYear)
      : `${series.startYear}–${series.endYear}`
    : '';
  return (
    <Link to={`/videos/series/${series.id}`} className="poster-card">
      <div className="poster-art">
        <Cover title={series.title} seed={`series-${series.id}`} size="fluid" imageUrl={series.posterUrl} />
        <span className="poster-badge is-soft">{series.seasons.length} seasons</span>
      </div>
      <p className="poster-name">{series.title}</p>
      <p className="poster-meta">
        Series{years ? ` · ${years}` : ''} · {series.episodeCount} episodes
      </p>
    </Link>
  );
}
