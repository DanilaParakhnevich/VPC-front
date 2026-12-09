import { Link, useParams } from 'react-router-dom';
import { AlbumCard } from '../components/AlbumCard';
import { BackLink } from '../components/BackLink';
import { Cover } from '../components/Cover';
import { IconPlay } from '../components/Icons';
import { TrackRow } from '../components/TrackRow';
import { formatDate } from '../lib/format';
import { useLibrary } from '../library';
import { usePlayer } from '../player';

export function ArtistPage() {
  const { id } = useParams();
  const { bandById, tracks, getGenres, getMusicians, collectionsForBand } = useLibrary();
  const { play } = usePlayer();

  const band = bandById.get(Number(id));

  if (!band) {
    return (
      <div className="empty-page">
        <p className="eyebrow">Not found</p>
        <h1 className="page-title">This artist has left the catalogue</h1>
        <Link className="btn" to="/artists">
          Back to artists
        </Link>
      </div>
    );
  }

  const genres = getGenres(band.genreIds);
  const members = getMusicians(band.musicianIds);
  const bandTracks = tracks.filter((track) => track.bandIds.includes(band.id));
  const queue = bandTracks.map((track) => track.id);
  const releases = collectionsForBand(band.id);

  return (
    <>
      <BackLink to="/artists">All artists</BackLink>

      <div className="detail-head">
        <Cover
          title={band.name}
          seed={`band-${band.id}`}
          size="xl"
          shape="round"
          imageUrl={band.imageUrl}
        />
        <div className="detail-info">
          <p className="eyebrow">Artist{band.geo ? ` · ${band.geo}` : ''}</p>
          <h1 className="detail-title">{band.name}</h1>
          <div className="pill-row artist-genres">
            {genres.map((genre) => (
              <Link key={genre.id} to={`/tracks?genre=${genre.id}`} className="pill pill-link">
                {genre.title}
              </Link>
            ))}
          </div>
          <p className="detail-desc">{band.description}</p>
          <p className="detail-meta">
            {members.length} {members.length === 1 ? 'member' : 'members'} · {bandTracks.length} tracks ·{' '}
            {releases.length} releases
          </p>
          <div className="detail-actions">
            <button className="btn btn-primary" onClick={() => queue[0] && play(queue[0], queue)}>
              <IconPlay size={16} />
              Play all
            </button>
          </div>
        </div>
      </div>

      {members.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Members</h2>
            <span className="section-meta">{members.length}</span>
          </div>
          <ul className="people">
            {members.map((musician) => (
              <li key={musician.id} className="person">
                <Cover
                  title={musician.name}
                  seed={`musician-${musician.id}`}
                  size="sm"
                  shape="round"
                  imageUrl={musician.imageUrl}
                />
                <div>
                  <p className="person-name">{musician.name}</p>
                  {musician.birthDate && <p className="person-meta">b. {formatDate(musician.birthDate)}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Discography</h2>
          <span className="section-meta">{releases.length} releases</span>
        </div>
        <div className="grid albums-grid">
          {releases.map((collection) => (
            <AlbumCard key={collection.id} collection={collection} />
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Tracks</h2>
          <span className="section-meta">{bandTracks.length}</span>
        </div>
        <div className="track-list">
          <div className="track-list-head">
            <span>Title</span>
            <span className="track-album-head">Album</span>
            <span className="track-genre-head">Genre</span>
            <span className="like-head" />
            <span>Bands</span>
          </div>
          {bandTracks.map((track) => (
            <TrackRow key={track.id} track={track} queue={queue} />
          ))}
        </div>
      </section>
    </>
  );
}
