interface TimedLine {
  start: number;
  end: number;
  text: string;
}

const LRC_TAG = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

function pad(value: number, size = 2): string {
  return Math.trunc(value).toString().padStart(size, '0');
}

function formatTimestamp(seconds: number): string {
  const totalMs = Math.max(0, Math.round(seconds * 1000));
  const millis = totalMs % 1000;
  const totalSeconds = Math.floor(totalMs / 1000);
  const secs = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600);
  return `${pad(hours)}:${pad(minutes)}:${pad(secs)}.${pad(millis, 3)}`;
}

function renderVtt(lines: TimedLine[]): string {
  const blocks = lines.map(({ start, end, text }) => {
    const safe = text.replace(/-->/g, '→');
    return `${formatTimestamp(start)} --> ${formatTimestamp(Math.max(end, start + 0.5))}\n${safe}`;
  });
  return `WEBVTT\n\n${blocks.join('\n\n')}\n`;
}

function parseLrc(source: string): TimedLine[] | null {
  const timed: Array<{ start: number; text: string }> = [];
  for (const raw of source.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const tags = Array.from(line.matchAll(LRC_TAG));
    if (!tags.length) continue;
    const text = line.replace(LRC_TAG, '').trim();
    if (!text) continue;
    for (const tag of tags) {
      const minutes = Number(tag[1]);
      const seconds = Number(tag[2]);
      const fraction = tag[3] ?? '';
      const millis = fraction ? Number(fraction.padEnd(3, '0').slice(0, 3)) : 0;
      timed.push({ start: minutes * 60 + seconds + millis / 1000, text });
    }
  }
  if (!timed.length) return null;
  timed.sort((a, b) => a.start - b.start);
  return timed.map((line, index) => ({
    start: line.start,
    end: timed[index + 1]?.start ?? line.start + 6,
    text: line.text,
  }));
}

/** True when the text already carries its own timing (WebVTT or LRC). */
export function hasTimedText(text: string): boolean {
  const source = text.replace(/\r/g, '').trim();
  if (/^WEBVTT/i.test(source)) return true;
  return parseLrc(source) !== null;
}

/**
 * Turns pasted lyrics into WebVTT. Timed WebVTT/LRC keeps its own timing;
 * plain lines are spread evenly across the track duration (or 4.5s per line).
 */
export function buildSubtitleVtt(text: string, durationSeconds: number | null = null): string | null {
  const source = text.replace(/\r/g, '').trim();
  if (!source) return null;
  if (/^WEBVTT/i.test(source)) {
    return `${source.replace(/^webvtt/i, 'WEBVTT')}\n`;
  }

  const timed = parseLrc(source);
  if (timed) return renderVtt(timed);

  const plain = source
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (!plain.length) return null;

  const total = durationSeconds && durationSeconds > 0 ? durationSeconds : plain.length * 4.5;
  const step = Math.max(0.8, total / plain.length);
  return renderVtt(
    plain.map((line, index) => ({
      start: index * step,
      end: (index + 1) * step - Math.min(0.3, step * 0.08),
      text: line,
    })),
  );
}

/** Reads the duration of the local media file before it is uploaded. */
export async function probeMediaDuration(file: File): Promise<number | null> {
  const url = URL.createObjectURL(file);
  const element = document.createElement('video');
  element.preload = 'metadata';
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      element.removeAttribute('src');
      element.load();
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(null), 4000);
    element.onloadedmetadata = () => {
      finish(Number.isFinite(element.duration) && element.duration > 0 ? element.duration : null);
    };
    element.onerror = () => finish(null);
    element.src = url;
  });
}
