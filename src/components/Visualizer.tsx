import { useRef } from 'react';
import { useBeatFrame } from '../lib/beat';

interface BeatProps {
  analyser: AnalyserNode | null;
  active: boolean;
}

const SIDE_BARS = 11;
const SUBTITLE_BARS = 28;

function paintColumn(bars: Array<HTMLSpanElement | null>, bands: number[], now: number, reverse: boolean) {
  const count = bars.length;
  for (let index = 0; index < count; index += 1) {
    const bar = bars[index];
    if (!bar) continue;
    const value = bands[reverse ? count - 1 - index : index] ?? 0;
    const sway = 0.93 + 0.07 * Math.sin(now / 230 + index * 1.35);
    const scale = 0.05 + value * 0.95 * sway;
    bar.style.transform = `scaleY(${scale.toFixed(3)})`;
  }
}

export function SubtitlesBeatBars({ analyser, active }: BeatProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const barsRef = useRef<Array<HTMLSpanElement | null>>([]);

  useBeatFrame(analyser, active, SUBTITLE_BARS, (bands, level, now) => {
    rootRef.current?.style.setProperty('--beatsub', level.toFixed(3));
    for (let index = 0; index < barsRef.current.length; index += 1) {
      const bar = barsRef.current[index];
      if (!bar) continue;
      const value = bands[index] ?? 0;
      const sway = 0.9 + 0.1 * Math.sin(now / 260 + index * 0.7);
      const scale = 0.04 + value * 0.96 * sway;
      bar.style.transform = `scaleY(${scale.toFixed(3)})`;
    }
  });

  return (
    <div className="subtitles-beat" ref={rootRef} aria-hidden="true">
      {Array.from({ length: SUBTITLE_BARS }, (_, index) => (
        <span
          key={index}
          ref={(element) => {
            barsRef.current[index] = element;
          }}
        />
      ))}
    </div>
  );
}

export function ArtworkBeatBars({ analyser, active }: BeatProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<Array<HTMLSpanElement | null>>([]);
  const rightRef = useRef<Array<HTMLSpanElement | null>>([]);

  useBeatFrame(analyser, active, SIDE_BARS, (bands, level, now) => {
    rootRef.current?.style.setProperty('--beat', level.toFixed(3));
    paintColumn(leftRef.current, bands, now, false);
    paintColumn(rightRef.current, bands, now, true);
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
