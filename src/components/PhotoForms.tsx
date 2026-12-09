import { useState, type FormEvent } from 'react';
import type { PhotoAlbum, Photo } from '../types';
import { localTimestamp, toDateTimeLocal } from '../lib/images';
import { ImageField } from './ImageField';
import { Modal } from './Modal';
import { Select } from './Select';

interface AlbumFormProps {
  initial?: PhotoAlbum;
  onClose: () => void;
  onSubmit: (draft: { title: string; description: string; coverUrl: string }) => Promise<void>;
}

export function AlbumForm({ initial, onClose, onSubmit }: AlbumFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [coverUrl, setCoverUrl] = useState(initial?.coverUrl ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ title, description, coverUrl });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the album.');
      setBusy(false);
    }
  };

  return (
    <Modal title={initial ? 'Edit album' : 'New album'} eyebrow={initial ? 'Album' : 'Photo library'} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <div className="field">
          <label htmlFor="album-title">Title</label>
          <input
            id="album-title"
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Trip to Italy"
            maxLength={120}
            autoFocus
            required
          />
        </div>
        <div className="field">
          <label htmlFor="album-description">Description</label>
          <textarea
            id="album-description"
            className="textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="2024, Rome and Florence"
            maxLength={300}
          />
        </div>
        <div className="field">
          <label>Cover</label>
          <ImageField value={coverUrl} onChange={setCoverUrl} title={title || 'Album'} />
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : initial ? 'Save changes' : 'Create album'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface PhotoFormProps {
  photo: Photo;
  albums: PhotoAlbum[];
  onClose: () => void;
  onSubmit: (patch: {
    title: string;
    description: string;
    albumId: number | null;
    takenAt: string;
  }) => Promise<void>;
}

export function PhotoForm({ photo, albums, onClose, onSubmit }: PhotoFormProps) {
  const [title, setTitle] = useState(photo.title);
  const [description, setDescription] = useState(photo.description ?? '');
  const [albumId, setAlbumId] = useState(photo.albumId === null ? '' : String(photo.albumId));
  const [takenAt, setTakenAt] = useState(toDateTimeLocal(photo.takenAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options = [
    { value: '', label: 'No album' },
    ...albums.map((album) => ({ value: String(album.id), label: album.title })),
  ];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        title,
        description,
        albumId: albumId ? Number(albumId) : null,
        takenAt: takenAt ? localTimestamp(new Date(takenAt)) : '',
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the photo.');
      setBusy(false);
    }
  };

  return (
    <Modal title="Edit photo" eyebrow="Details" onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <div className="field">
          <label htmlFor="photo-title">Title</label>
          <input
            id="photo-title"
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={140}
            autoFocus
            required
          />
        </div>
        <div className="field">
          <label htmlFor="photo-description">Description</label>
          <textarea
            id="photo-description"
            className="textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={400}
          />
        </div>
        <div className="form-row">
          <div className="field">
            <label htmlFor="photo-album">Album</label>
            <Select id="photo-album" value={albumId} options={options} onChange={setAlbumId} />
          </div>
          <div className="field">
            <label htmlFor="photo-taken">Taken at</label>
            <input
              id="photo-taken"
              className="input"
              type="datetime-local"
              value={takenAt}
              onChange={(event) => setTakenAt(event.target.value)}
            />
          </div>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
