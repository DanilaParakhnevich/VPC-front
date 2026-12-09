import { useEffect, useState, type CSSProperties } from 'react';
import { initials } from '../lib/format';

const palettes: Array<[string, string]> = [
  ['#5c2230', '#b4586a'],
  ['#46283a', '#8d6a86'],
  ['#5a3328', '#a87a6f'],
  ['#3a2430', '#7d4b5c'],
  ['#33303a', '#8a8496'],
  ['#4a2a2a', '#96616a'],
];

function hashString(input: string): number {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

interface CoverProps {
  title: string;
  seed?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'fluid';
  shape?: 'square' | 'round';
  imageUrl?: string | null;
}

export function Cover({ title, seed = title, size = 'md', shape = 'square', imageUrl }: CoverProps) {
  const [from, to] = palettes[hashString(seed) % palettes.length];
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const showImage = Boolean(imageUrl) && !failed;

  return (
    <div
      className={`cover cover-${size} cover-${shape}`}
      style={{ '--cover-from': from, '--cover-to': to } as CSSProperties}
      aria-hidden="true"
    >
      {showImage ? (
        <img
          className="cover-img"
          src={imageUrl ?? undefined}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <>
          <span className="cover-letter">{shape === 'round' ? initials(title) : title.charAt(0).toUpperCase()}</span>
          {shape === 'square' && <span className="cover-vinyl" />}
        </>
      )}
    </div>
  );
}
