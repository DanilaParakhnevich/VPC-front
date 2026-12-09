import { Link } from 'react-router-dom';
import { formatLongDuration, formatTrackCount } from '../lib/format';
import { useLibrary } from '../library';
import type { Collection, CollectionType } from '../types';
import { Cover } from './Cover';

export const collectionTypeLabel: Record<CollectionType, string> = {
  ALBUM: 'Album',
  SINGLE_OR_EP: 'Single / EP',
  DEMO_ALBUM: 'Demo album',
};

export function AlbumCard({ collection }: { collection: Collection }) {
  const { trackById, getBands } = useLibrary();
  const firstTrack = trackById.get(collection.trackIds[0]);
  const artists = firstTrack
    ? Array.from(new Set(getBands(firstTrack).map((band) => band.name))).join(', ')
    : '';
  const total = collection.trackIds.reduce((sum, id) => sum + (trackById.get(id)?.duration ?? 0), 0);

  return (
    <Link to={`/albums/${collection.id}`} className="album-card">
      <div className="album-art">
        <Cover
          title={collection.title}
          seed={`album-${collection.id}`}
          size="fluid"
          imageUrl={collection.imageUrl}
        />
        <span className={`type-badge type-${collection.collectionType.toLowerCase()}`}>
          {collectionTypeLabel[collection.collectionType]}
        </span>
      </div>
      <p className="album-name">{collection.title}</p>
      <p className="album-artist">{artists}</p>
      <p className="album-meta">
        {formatTrackCount(collection.trackIds.length)} · {formatLongDuration(total)}
      </p>
    </Link>
  );
}
