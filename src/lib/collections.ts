import type { CollectionType } from '../types';

export const collectionTypeLabel: Record<CollectionType, string> = {
  ALBUM: 'Album',
  SINGLE_OR_EP: 'Single / EP',
  DEMO_ALBUM: 'Demo album',
};

export const collectionTypeShort: Record<CollectionType, string> = {
  ALBUM: 'Album',
  SINGLE_OR_EP: 'EP',
  DEMO_ALBUM: 'Demo',
};
