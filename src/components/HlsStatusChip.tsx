import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import type { HlsState } from '../types';

const LABELS: Record<Exclude<HlsState, 'NONE'>, string> = {
  PROCESSING: 'HLS packaging…',
  READY: 'HLS ready',
  FAILED: 'HLS failed',
};

interface HlsStatusChipProps {
  kind: 'movie' | 'episode';
  id: number;
}

export function HlsStatusChip({ kind, id }: HlsStatusChipProps) {
  const { token } = useAuth();
  const [state, setState] = useState<HlsState | null>(null);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    let timer: number | undefined;

    const load = () => {
      const request =
        kind === 'movie' ? api.getMovieHlsStatus(token, id) : api.getEpisodeHlsStatus(token, id);
      void request
        .then((next) => {
          if (!alive) return;
          setState(next);
          if (next === 'PROCESSING') timer = window.setTimeout(load, 12_000);
        })
        .catch(() => undefined);
    };

    load();
    return () => {
      alive = false;
      if (timer) window.clearTimeout(timer);
    };
  }, [token, kind, id]);

  if (!state || state === 'NONE') return null;
  return <span className={`hls-chip is-${state.toLowerCase()}`}>{LABELS[state]}</span>;
}
