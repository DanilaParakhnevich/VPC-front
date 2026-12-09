import { Link } from 'react-router-dom';
import { Cover } from '../components/Cover';
import { PageHead } from '../components/PageHead';
import { useLibrary } from '../library';

export function ArtistsPage() {
  const { bands, tracks, getGenres } = useLibrary();

  return (
    <>
      <PageHead
        eyebrow="Catalogue"
        title="Artists"
        description="The bands, ensembles and solo players behind the records."
      />

      <div className="grid artists-grid">
        {bands.map((band) => {
          const bandTracks = tracks.filter((track) => track.bandIds.includes(band.id));
          const genres = getGenres(band.genreIds);

          return (
            <article key={band.id} className="artist-card">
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
                  <Link key={genre.id} to={`/?genre=${genre.id}`} className="pill pill-link">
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
        })}
      </div>
    </>
  );
}
