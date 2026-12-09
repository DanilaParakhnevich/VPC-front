import { useRef } from 'react';
import { useBeatFrame } from '../lib/beat';

interface BeatProps {
  analyser: AnalyserNode | null;
  active: boolean;
}

const SIDE_BARS = 11;
const MINI_BARS = 5;

function paintColumn(bars: Array<HTMLSpanElement | null>, level: number, now: number, spread: number) {
  const count = bars.length;
  for (let index = 0; index < count; index += 1) {
    const bar = bars[index];
    if (!bar) continue;
    const position = count > 1 ? index / (count - 1) : 0.5;
    const shape = Math.sin((position * 0.9 + 0.05) * Math.PI);
    const shimmer = 0.72 + 0.28 * Math.sin(now / 190 + index * spread);
    const scale = 0.1 + level * (0.35 + 0.65 * shape) * shimmer;
    bar.style.transform = `scaleY(${scale.toFixed(3)})`;
  }
}

export function ArtworkBeatBars({ analyser, active }: BeatProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<Array<HTMLSpanElement | null>>([]);
  const rightRef = useRef<Array<HTMLSpanElement | null>>([]);

  useBeatFrame(analyser, active, (level, now) => {
    rootRef.current?.style.setProperty('--beat', level.toFixed(3));
    paintColumn(leftRef.current, level, now, 0.7);
    paintColumn(rightRef.current, level, now, -0.55);
  });

  return (
    <div className="artwork-beat" ref={rootRef} aria-hidden="true">
      <span className="artwork-beat-glow" />
      <div className="beat-column beat-column-left">
        {Array.from({ length: SIDE_BARS }, (_, index) => (
          <span
            key={index}
            ref={(element) => {
              leftRef.current[index] = element;
            }}
          />
        ))}
      </div>
      <div className="beat-column beat-column-right">
        {Array.from({ length: SIDE_BARS }, (_, index) => (
          <span
            key={index}
            ref={(element) => {
              rightRef.current[index] = element;
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function MiniBeatBars({ analyser, active }: BeatProps) {
  const barsRef = useRef<Array<HTMLSpanElement | null>>([]);

  useBeatFrame(analyser, active, (level, now) => {
    for (let index = 0; index < barsRef.current.length; index += 1) {
      const bar = barsRef.current[index];
      if (!bar) continue;
      const wave = 0.55 + 0.45 * Math.sin(now / 170 + index * 1.15);
      const scale = 0.18 + level * (0.42 + 0.58 * wave);
      bar.style.transform = `scaleY(${scale.toFixed(3)})`;
    }
  });

  return (
    <span className="beat-mini" aria-hidden="true">
      {Array.from({ length: MINI_BARS }, (_, index) => (
        <span
          key={index}
          ref={(element) => {
            barsRef.current[index] = element;
          }}
        />
      ))}
    </span>
  );
}
