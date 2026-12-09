import { Link } from 'react-router-dom';
import { useLibrary } from '../library';
import type { Band } from '../types';
import { Cover } from './Cover';

export function ArtistCard({ band }: { band: Band }) {
  const { tracks, getGenres } = useLibrary();
  const bandTracks = tracks.filter((track) => track.bandIds.includes(band.id));
  const genres = getGenres(band.genreIds);

  return (
    <article className="artist-card">
      <Link to={`/artists/${band.id}`} className="artist-card-main">
        <Cover
          title={band.name}
          seed={`band-${band.id}`}
          size="fluid"
          shape="round"
          imageUrl={band.imageUrl}
        />
        <p className="artist-name">{band.name}</p>
        <p className="artist-geo">{band.geo}</p>
      </Link>
      <div className="pill-row">
        {genres.map((genre) => (
          <Link key={genre.id} to={`/tracks?genre=${genre.id}`} className="pill pill-link">
            {genre.title}
          </Link>
        ))}
      </div>
      <p className="artist-meta">
        {band.musicianIds.length} {band.musicianIds.length === 1 ? 'member' : 'members'} ·{' '}
        {bandTracks.length} tracks
      </p>
    </article>
  );
}
