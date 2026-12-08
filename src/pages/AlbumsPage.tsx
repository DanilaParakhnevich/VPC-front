import { AlbumCard } from '../components/AlbumCard';
import { PageHead } from '../components/PageHead';
import { useLibrary } from '../library';

export function AlbumsPage() {
  const { collections } = useLibrary();
  const albums = collections.filter((collection) => collection.collectionType === 'ALBUM');
  const singles = collections.filter((collection) => collection.collectionType === 'SINGLE_OR_EP');
  const demos = collections.filter((collection) => collection.collectionType === 'DEMO_ALBUM');

  return (
    <>
      <PageHead
        eyebrow="Music library"
        title="Albums"
        description="Records kept whole, from full albums to singles and demos."
      />

      <section>
        <div className="section-head">
          <h2 className="section-title">Albums</h2>
          <span className="section-meta">{albums.length} releases</span>
        </div>
        <div className="grid albums-grid">
          {albums.map((collection) => (
            <AlbumCard key={collection.id} collection={collection} />
          ))}
        </div>
      </section>

      {singles.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Singles &amp; EPs</h2>
            <span className="section-meta">{singles.length} releases</span>
          </div>
          <div className="grid albums-grid">
            {singles.map((collection) => (
              <AlbumCard key={collection.id} collection={collection} />
            ))}
          </div>
        </section>
      )}

      {demos.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Demo albums</h2>
            <span className="section-meta">{demos.length} releases</span>
          </div>
          <div className="grid albums-grid">
            {demos.map((collection) => (
              <AlbumCard key={collection.id} collection={collection} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
