import { Link } from 'react-router-dom';
import { IconChevron } from '../components/Icons';
import { PageHead } from '../components/PageHead';
import { useLibrary } from '../library';

export function GenresPage() {
  const { genres, bands, tracks } = useLibrary();

  return (
    <>
      <PageHead
        eyebrow="Browse"
        title="Genres"
        description="Every shade on the shelf. Pick one to filter the track list."
      />

      <div className="grid genres-grid">
        {genres.map((genre) => {
          const bandCount = bands.filter((band) =>
            tracks.some(
              (track) => track.bandIds.includes(band.id) && track.genreIds.includes(genre.id),
            ),
          ).length;
          const trackCount = tracks.filter((track) => track.genreIds.includes(genre.id)).length;

          return (
            <Link key={genre.id} to={`/?genre=${genre.id}`} className="genre-card">
              <div className="genre-top">
                <span className="genre-title">{genre.title}</span>
                <IconChevron size={14} />
              </div>
              <p className="genre-desc">{genre.description}</p>
              <p className="genre-meta">
                {bandCount} artists · {trackCount} tracks
              </p>
            </Link>
          );
        })}
      </div>
    </>
  );
}
