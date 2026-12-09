import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlbumCard } from '../components/AlbumCard';
import { ArtistCard } from '../components/ArtistCard';
import { IconSearch } from '../components/Icons';
import { PageHead } from '../components/PageHead';
import { TrackRow } from '../components/TrackRow';
import { useLibrary } from '../library';
import { usePlayer } from '../player';

const VISIBLE_ARTISTS = 8;
const VISIBLE_TRACKS = 10;

export function BrowsePage() {
  const { tracks, collections, bands, genres, getBands, albumForTrack } = useLibrary();
  const { play } = usePlayer();
  const [search, setSearch] = useState('');

  const term = search.trim().toLowerCase();

  const matchedTracks = useMemo(() => {
    if (!term) return [];
    return tracks.filter((track) => {
      const album = albumForTrack(track.id)?.title ?? '';
      const artists = getBands(track)
        .map((band) => band.name)
        .join(' ');
      return `${track.title} ${artists} ${album}`.toLowerCase().includes(term);
    });
  }, [term, tracks, getBands, albumForTrack]);

  const matchedCollections = useMemo(
    () =>
      term
        ? collections.filter((collection) => collection.title.toLowerCase().includes(term))
        : collections,
    [term, collections],
  );
  const matchedBands = useMemo(
    () =>
      term
        ? bands.filter((band) => `${band.name} ${band.geo ?? ''}`.toLowerCase().includes(term))
        : bands,
    [term, bands],
  );
  const matchedGenres = useMemo(
    () => (term ? genres.filter((genre) => genre.title.toLowerCase().includes(term)) : genres),
    [term, genres],
  );

  const visibleBands = term ? matchedBands : matchedBands.slice(0, VISIBLE_ARTISTS);
  const visibleTracks = matchedTracks.slice(0, VISIBLE_TRACKS);
  const trackQueue = matchedTracks.map((track) => track.id);
  const nothingMatches =
    Boolean(term) &&
    !matchedTracks.length &&
    !matchedCollections.length &&
    !matchedBands.length &&
    !matchedGenres.length;

  return (
    <>
      <PageHead eyebrow="Home" title="Browse" />

      <label className="search browse-search">
        <IconSearch />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search tracks, artists, releases"
          aria-label="Search the collection"
        />
      </label>

      {nothingMatches && <p className="empty">Nothing matches “{search.trim()}”.</p>}

      {matchedBands.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Artists</h2>
            <Link className="section-link" to="/artists">
              All artists
            </Link>
          </div>
          <div className="grid artists-grid">
            {visibleBands.map((band) => (
              <ArtistCard key={band.id} band={band} />
            ))}
          </div>
        </section>
      )}

      {matchedCollections.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Releases</h2>
            <Link className="section-link" to="/albums">
              All releases
            </Link>
          </div>
          <div className="grid albums-grid">
            {matchedCollections.map((collection) => (
              <AlbumCard key={collection.id} collection={collection} />
            ))}
          </div>
        </section>
      )}

      {visibleTracks.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Tracks</h2>
            <button
              className="link-btn"
              onClick={() => play(visibleTracks[0].id, trackQueue)}
            >
              Play matches
            </button>
          </div>
          <div className="track-list">
            <div className="track-list-head">
              <span>Title</span>
              <span className="track-album-head">Album</span>
              <span className="track-genre-head">Genre</span>
              <span className="like-head" />
              <span>Bands</span>
            </div>
            {visibleTracks.map((track) => (
              <TrackRow key={track.id} track={track} queue={trackQueue} />
            ))}
          </div>
          {matchedTracks.length > visibleTracks.length && (
            <p className="list-meta">
              <Link className="link-btn" to={`/tracks`}>
                See all matching tracks
              </Link>
            </p>
          )}
        </section>
      )}

      {matchedGenres.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Genres</h2>
          </div>
          <div className="chips">
            {matchedGenres.map((genre) => (
              <Link key={genre.id} className="chip" to={`/tracks?genre=${genre.id}`}>
                {genre.title}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
