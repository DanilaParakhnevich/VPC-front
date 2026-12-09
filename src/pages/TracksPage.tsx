import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IconPlay, IconSearch } from '../components/Icons';
import { PageHead } from '../components/PageHead';
import { TrackRow } from '../components/TrackRow';
import { useLibrary } from '../library';
import { usePlayer } from '../player';

export function TracksPage() {
  const { tracks, genres, getBands, albumForTrack } = useLibrary();
  const { play } = usePlayer();
  const [search, setSearch] = useState('');
  const [params, setParams] = useSearchParams();

  const genreParam = Number(params.get('genre'));
  const genreId = Number.isFinite(genreParam) && genreParam > 0 ? genreParam : null;

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return tracks.filter((track) => {
      if (genreId !== null && !track.genreIds.includes(genreId)) return false;
      if (!needle) return true;
      const haystack = [
        track.title,
        ...getBands(track).map((band) => band.name),
        albumForTrack(track.id)?.title ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [tracks, genreId, search, getBands, albumForTrack]);

  const queue = filtered.map((track) => track.id);

  const selectGenre = (id: number | null) => {
    setParams(id === null ? {} : { genre: String(id) }, { replace: true });
  };

  return (
    <>
      <PageHead
        eyebrow="Music library"
        title="Tracks"
        description="Everything on the shelf — bands, records and the odd late-night mix."
      >
        <button
          className="btn btn-primary"
          onClick={() => queue[0] && play(queue[0], queue)}
          disabled={queue.length === 0}
        >
          <IconPlay size={16} />
          Play all
        </button>
      </PageHead>

      <div className="filters">
        <label className="search">
          <IconSearch />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tracks, artists, albums"
            aria-label="Search the library"
          />
        </label>

        <div className="chips" role="group" aria-label="Filter by genre">
          <button className={`chip${genreId === null ? ' is-active' : ''}`} onClick={() => selectGenre(null)}>
            All
          </button>
          {genres.map((genre) => (
            <button
              key={genre.id}
              className={`chip${genreId === genre.id ? ' is-active' : ''}`}
              onClick={() => selectGenre(genre.id)}
            >
              {genre.title}
            </button>
          ))}
        </div>
      </div>

      <div className="list-meta">
        <span>
          {filtered.length} of {tracks.length} tracks
        </span>
        {genreId !== null && (
          <button className="link-btn" onClick={() => selectGenre(null)}>
            Clear genre
          </button>
        )}
      </div>

      <div className="track-list">
        <div className="track-list-head">
          <span>Title</span>
          <span>Album</span>
          <span>Genre</span>
          <span className="like-head" />
          <span className="right">Time</span>
        </div>
        {filtered.map((track) => (
          <TrackRow key={track.id} track={track} queue={queue} />
        ))}
        {filtered.length === 0 && (
          <p className="empty">Nothing matches that search. Try another word or genre.</p>
        )}
      </div>
    </>
  );
}
