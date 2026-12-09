import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Photo } from '../types';
import { IconChevron, IconClose, IconPencil, IconTrash } from './Icons';

interface PhotoLightboxProps {
  photos: Photo[];
  startIndex: number;
  onClose: () => void;
  onEdit: (photo: Photo) => void;
  onDelete: (photo: Photo) => void;
}

export function PhotoLightbox({ photos, startIndex, onClose, onEdit, onDelete }: PhotoLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState(Math.min(Math.max(0, startIndex), Math.max(0, photos.length - 1)));
  const [loaded, setLoaded] = useState(false);

  const photo = photos[index];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    setLoaded(false);
  }, [photo?.id]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setIndex((current) => (current + 1) % photos.length);
      else if (event.key === 'ArrowLeft') setIndex((current) => (current - 1 + photos.length) % photos.length);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [photos.length]);

  if (!photo) return null;

  const step = (delta: number) => setIndex((current) => (current + delta + photos.length) % photos.length);

  return createPortal(
    <dialog
      ref={dialogRef}
      className="photo-lightbox"
      aria-label={photo.title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="lightbox-stage" onClick={() => onClose()}>
        <div className="lightbox-frame" onClick={(event) => event.stopPropagation()}>
          {!loaded && <span className="lightbox-loading boot-disc" />}
          <img
            src={photo.imageUrl}
            alt={photo.title}
            className={loaded ? 'is-loaded' : ''}
            onLoad={() => setLoaded(true)}
          />
        </div>
      </div>

      <div className="lightbox-toolbar">
        <div className="lightbox-caption">
          <p className="lightbox-title">{photo.title}</p>
          <p className="lightbox-meta">
            {photo.takenAt ? photo.takenAt.slice(0, 10) : photo.createdAt.slice(0, 10)}
            {photo.width && photo.height ? ` · ${photo.width}×${photo.height}` : ''}
            {photos.length > 1 ? ` · ${index + 1} of ${photos.length}` : ''}
          </p>
          {photo.description && <p className="lightbox-desc">{photo.description}</p>}
        </div>
        <div className="lightbox-actions">
          <button type="button" className="artwork-tool" onClick={() => onEdit(photo)} aria-label="Edit photo" title="Edit">
            <IconPencil size={17} />
          </button>
          <button
            type="button"
            className="artwork-tool"
            onClick={() => onDelete(photo)}
            aria-label="Delete photo"
            title="Delete"
          >
            <IconTrash size={17} />
          </button>
          <button
            ref={closeRef}
            type="button"
            className="artwork-tool"
            onClick={onClose}
            aria-label="Close photo"
            title="Close (Esc)"
          >
            <IconClose size={20} />
          </button>
        </div>
      </div>

      {photos.length > 1 && (
        <>
          <button type="button" className="lightbox-nav is-prev" onClick={() => step(-1)} aria-label="Previous photo">
            <IconChevron size={22} />
          </button>
          <button type="button" className="lightbox-nav is-next" onClick={() => step(1)} aria-label="Next photo">
            <IconChevron size={22} />
          </button>
        </>
      )}
    </dialog>,
    document.body,
  );
}
