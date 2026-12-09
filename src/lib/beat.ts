import { useEffect, useRef } from 'react';

const SYNTHETIC_BPM = 104;
const MIN_HZ = 45;
const MAX_HZ = 16000;

interface BandLookup {
  lo: number[];
  hi: number[];
  gain: number[];
}

function buildBands(analyser: AnalyserNode, count: number): BandLookup {
  const sampleRate = analyser.context.sampleRate;
  const binHz = sampleRate / analyser.fftSize;
  const binCount = analyser.frequencyBinCount;
  const maxHz = Math.min(MAX_HZ, (sampleRate / 2) * 0.92);
  const lo: number[] = [];
  const hi: number[] = [];
  const gain: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const startHz = MIN_HZ * Math.pow(maxHz / MIN_HZ, index / count);
    const endHz = MIN_HZ * Math.pow(maxHz / MIN_HZ, (index + 1) / count);
    const startBin = Math.max(1, Math.floor(startHz / binHz));
    const endBin = Math.min(binCount - 1, Math.max(startBin, Math.ceil(endHz / binHz)));
    lo.push(startBin);
    hi.push(endBin);
    // Mild tilt toward mids/highs so the kick drum no longer drives every band.
    const position = count > 1 ? index / (count - 1) : 1;
    gain.push(0.55 + 0.8 * Math.pow(position, 1.1));
  }
  return { lo, hi, gain };
}

function syntheticBand(index: number, count: number, now: number): number {
  const beat = 60000 / SYNTHETIC_BPM;
  const phase = (now % beat) / beat;
  const pulse = Math.pow(1 - phase, 2.4);
  const position = count > 1 ? index / (count - 1) : 0.5;
  const slow = 0.5 + 0.5 * Math.sin(now / 720 + index * 1.7);
  const fast = 0.5 + 0.5 * Math.sin(now / 175 + index * 2.3);
  const tilt = 0.72 + 0.28 * position;
  const swell = 0.32 + 0.68 * slow;
  return Math.min(
    1,
    (0.16 + 0.62 * swell) * (0.5 + 0.5 * fast) * tilt + pulse * (0.16 + 0.16 * fast),
  );
}

/**
 * Drives per-frequency-band levels once per animation frame. Uses a log-spaced
 * slice of the live spectrum when an analyser is available, otherwise smoothly
 * animated synthetic bands so the visuals still move with playback.
 */
export function useBeatFrame(
  analyser: AnalyserNode | null,
  active: boolean,
  bandCount: number,
  onFrame: (bands: number[], level: number, now: number) => void,
) {
  const frameCallback = useRef(onFrame);
  frameCallback.current = onFrame;

  useEffect(() => {
    let frame = 0;
    let bins: Uint8Array<ArrayBuffer> | null = null;
    let lookup: BandLookup | null = null;
    const bands = new Array<number>(bandCount).fill(0);

    const tick = (now: number) => {
      if (active && analyser) {
        if (!bins || bins.length !== analyser.frequencyBinCount) {
          bins = new Uint8Array(analyser.frequencyBinCount);
          lookup = null;
        }
        if (!lookup || lookup.lo.length !== bandCount) lookup = buildBands(analyser, bandCount);
        analyser.getByteFrequencyData(bins);
      }

      let total = 0;
      for (let index = 0; index < bandCount; index += 1) {
        let raw = 0;
        if (active) {
          if (analyser && bins && lookup) {
            let sum = 0;
            const start = lookup.lo[index];
            const end = lookup.hi[index];
            for (let bin = start; bin <= end; bin += 1) sum += bins[bin];
            const average = sum / Math.max(1, end - start + 1);
            raw = Math.min(1, Math.pow(average / 255, 0.72) * 2.2 * lookup.gain[index]);
          } else {
            raw = syntheticBand(index, bandCount, now);
          }
        }
        const previous = bands[index];
        bands[index] = raw > previous ? raw : previous * 0.84;
        total += bands[index];
      }

      const level = Math.min(1, (total / bandCount) * 2.2);
      frameCallback.current(bands, level, now);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [analyser, active, bandCount]);
}
