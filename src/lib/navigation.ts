import type { Role } from '../types';

const SECTION_KEY = 'vpc-section';

export const sectionHomes = {
  music: '/playlists',
  photos: '/photos',
  videos: '/videos',
  moderating: '/manage',
} as const;

export type SectionKey = keyof typeof sectionHomes;

export function readSection(): SectionKey {
  try {
    const stored = localStorage.getItem(SECTION_KEY);
    if (stored && stored in sectionHomes) return stored as SectionKey;
  } catch {
    // storage may be unavailable
  }
  return 'music';
}

export function sectionHome(section: SectionKey, role: Role): string {
  if (section === 'moderating' && role === 'USER') return sectionHomes.music;
  return sectionHomes[section];
}
