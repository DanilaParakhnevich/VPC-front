import { useEffect, useRef } from 'react';

const SYNTHETIC_BPM = 104;

function syntheticPulse(now: number): number {
  const beat = 60000 / SYNTHETIC_BPM;
  const phase = (now % beat) / beat;
  return Math.pow(1 - phase, 2.6) * 0.9 + 0.1;
}

/**
 * Drives a per-frame beat level. Uses live low-band energy when an analyser is
 * available, otherwise a synthetic pulse so the visuals still move with playback.
 */
export function useBeatFrame(
  analyser: AnalyserNode | null,
  active: boolean,
  onFrame: (level: number, now: number) => void,
) {
  const frameCallback = useRef(onFrame);
  frameCallback.current = onFrame;

  useEffect(() => {
    let frame = 0;
    let level = 0;
    let bins: Uint8Array<ArrayBuffer> | null = null;

    const tick = (now: number) => {
      let raw = 0;
      if (active) {
        if (analyser) {
          if (!bins || bins.length !== analyser.frequencyBinCount) {
            bins = new Uint8Array(analyser.frequencyBinCount);
          }
          analyser.getByteFrequencyData(bins);
          let sum = 0;
          const count = Math.min(12, bins.length - 1);
          for (let index = 1; index <= count; index += 1) sum += bins[index];
          raw = Math.min(1, (sum / count / 255) * 2);
        } else {
          raw = syntheticPulse(now);
        }
      }
      level = raw > level ? raw : level * 0.88;
      frameCallback.current(level, now);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [analyser, active]);
}
