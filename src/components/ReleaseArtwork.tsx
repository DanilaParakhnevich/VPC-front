import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { useAppearance } from '../appearance';
import { usePlayer } from '../player';
import { Cover } from './Cover';
import { IconClose, IconExpand, IconPause, IconPlay, IconWaveform } from './Icons';
import { ArtworkBeatBars } from './Visualizer';
import { VolumeControl } from './VolumeControl';

interface ReleaseArtworkProps {
  title: string;
  seed: string;
  imageUrl?: string | null;
  subtitle?: string;
  size: 'sm' | 'xl';
  visualizer?: boolean;
  onToggleVisualizer?: () => void;
}

export function ReleaseArtwork(props: ReleaseArtworkProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="artwork-trigger"
        aria-label={`View artwork: ${props.title}`}
        aria-haspopup="dialog"
        title="View artwork"
        onClick={() => setOpen(true)}
      >
        <Cover title={props.title} seed={props.seed} size={props.size} imageUrl={props.imageUrl} />
        <span className="artwork-expand" aria-hidden="true"><IconExpand size={16} /></span>
      </button>
      {open && createPortal(<ArtworkViewer {...props} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function ArtworkViewer({
  title,
  seed,
  imageUrl,
  subtitle,
  visualizer,
  onToggleVisualizer,
  onClose,
}: ReleaseArtworkProps & { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const { reducedMotion } = useAppearance();
  const { analyser, playing } = usePlayer();
  const [motion, setMotion] = useState(true);
  const moving = motion && !reducedMotion;
  const beatActive = Boolean(visualizer) && playing && moving;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const overflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    closeRef.current?.focus();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus({ preventScroll: true });
    };
  }, []);

  const resetPosition = () => {
    const style = dialogRef.current?.style;
    style?.setProperty('--artwork-x', '0');
    style?.setProperty('--artwork-y', '0');
  };

  const move = (event: PointerEvent<HTMLDialogElement>) => {
    if (!moving || event.pointerType !== 'mouse') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--artwork-x', String((event.clientX - bounds.left) / bounds.width * 2 - 1));
    event.currentTarget.style.setProperty('--artwork-y', String((event.clientY - bounds.top) / bounds.height * 2 - 1));
  };

  return (
    <dialog
      ref={dialogRef}
      className={`artwork-viewer${moving ? '' : ' is-still'}`}
      aria-label={`Artwork: ${title}`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button'));
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        event.preventDefault();
        buttons[(index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
      }}
      onPointerMove={move}
      onPointerLeave={resetPosition}
      onClick={(event) => {
        if (!(event.target instanceof Element) || !event.target.closest('.artwork-picture, .artwork-toolbar')) {
          onClose();
        }
      }}
    >
      <div className="artwork-ambient" aria-hidden="true">
        <Cover title={title} seed={seed} imageUrl={imageUrl} size="fluid" />
      </div>
      <div className="artwork-shade" />
      {visualizer && <ArtworkBeatBars analyser={analyser} active={beatActive} />}
      <div className="artwork-toolbar">
        <VolumeControl className="artwork-volume" />
        {onToggleVisualizer && (
          <button
            type="button"
            className={`artwork-tool${visualizer ? ' is-active' : ''}`}
            aria-pressed={Boolean(visualizer)}
            aria-label={visualizer ? 'Hide beat visuals' : 'Show beat visuals'}
            title={visualizer ? 'Hide beat visuals' : 'Show beat visuals'}
            onClick={onToggleVisualizer}
          >
            <IconWaveform size={18} />
          </button>
        )}
        {!reducedMotion && (
          <button
            type="button"
            className="artwork-tool"
            aria-label={motion ? 'Pause artwork motion' : 'Resume artwork motion'}
            title={motion ? 'Pause motion' : 'Resume motion'}
            onClick={() => { resetPosition(); setMotion((value) => !value); }}
          >
            {motion ? <IconPause size={18} /> : <IconPlay size={18} />}
          </button>
        )}
        <button type="button" className="artwork-tool" aria-label="Close artwork" title="Close (Esc)" onClick={onClose} ref={closeRef}>
          <IconClose size={20} />
        </button>
      </div>
      <div className="artwork-stage">
        <div className="artwork-parallax">
          <div className="artwork-picture" role="img" aria-label={`Cover of ${title}`}>
            <Cover title={title} seed={seed} imageUrl={imageUrl} size="fluid" />
          </div>
        </div>
      </div>
      <div className="artwork-caption">
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </dialog>
  );
}
