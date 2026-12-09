import { ArtistCard } from '../components/ArtistCard';
import { PageHead } from '../components/PageHead';
import { useLibrary } from '../library';

export function ArtistsPage() {
  const { bands } = useLibrary();

  return (
    <>
      <PageHead
        eyebrow="Catalogue"
        title="Artists"
      />

      <div className="grid artists-grid">
        {bands.map((band) => (
          <ArtistCard key={band.id} band={band} />
        ))}
      </div>
    </>
  );
}
