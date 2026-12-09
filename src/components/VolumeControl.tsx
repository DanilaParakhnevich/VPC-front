import { useEffect, useRef, type CSSProperties } from 'react';
import { usePlayer } from '../player';
import { IconVolume, IconVolumeMuted } from './Icons';

interface VolumeControlProps {
  className?: string;
}

export function VolumeControl({ className }: VolumeControlProps) {
  const { volume, muted, setVolume, toggleMute } = usePlayer();
  const rootRef = useRef<HTMLDivElement>(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  useEffect(() => {
    const element = rootRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const scale = event.deltaMode === 1 ? 0.02 : 0.001;
      const step = Math.max(-0.1, Math.min(0.1, -event.deltaY * scale));
      setVolume(Math.round((volumeRef.current + step) * 100) / 100);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [setVolume]);

  const silent = muted || volume === 0;

  return (
    <div
      className={`volume-control${className ? ` ${className}` : ''}`}
      ref={rootRef}
      title="Scroll to adjust volume"
    >
      <button
        type="button"
        className={`volume-toggle${silent ? ' is-muted' : ''}`}
        onClick={toggleMute}
        aria-label={silent ? 'Unmute' : 'Mute'}
        title={silent ? 'Unmute' : 'Mute'}
      >
        {silent ? <IconVolumeMuted size={16} /> : <IconVolume size={16} />}
      </button>
      <input
        type="range"
        className="volume-range"
        min={0}
        max={1}
        step={0.01}
        value={volume}
        onChange={(event) => setVolume(Number(event.target.value))}
        style={{ '--seek': `${volume * 100}%` } as CSSProperties}
        aria-label="Volume"
      />
    </div>
  );
}
