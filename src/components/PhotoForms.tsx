import { useState, type FormEvent } from 'react';
import type { PhotoAlbum, Photo } from '../types';
import { localTimestamp, toDateTimeLocal } from '../lib/images';
import { Field, FieldRow, FormActions, FormError, SelectField, TextAreaField, TextField } from './Form';
import { ImageField } from './ImageField';
import { Modal } from './Modal';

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
        <TextField
          id="album-title"
          label="Title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Trip to Italy"
          maxLength={120}
          autoFocus
          required
        />
        <TextAreaField
          id="album-description"
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="2024, Rome and Florence"
          maxLength={300}
        />
        <Field label="Cover">
          <ImageField value={coverUrl} onChange={setCoverUrl} title={title || 'Album'} />
        </Field>
        {error && <FormError>{error}</FormError>}
        <FormActions
          label={initial ? 'Save changes' : 'Create album'}
          busy={busy}
          onCancel={onClose}
          cancelDisabled={busy}
        />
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
        <TextField
          id="photo-title"
          label="Title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={140}
          autoFocus
          required
        />
        <TextAreaField
          id="photo-description"
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={400}
        />
        <FieldRow>
          <SelectField
            id="photo-album"
            label="Album"
            value={albumId}
            options={options}
            onChange={setAlbumId}
          />
          <TextField
            id="photo-taken"
            type="datetime-local"
            label="Taken at"
            value={takenAt}
            onChange={(event) => setTakenAt(event.target.value)}
          />
        </FieldRow>
        {error && <FormError>{error}</FormError>}
        <FormActions label="Save changes" busy={busy} onCancel={onClose} cancelDisabled={busy} />
      </form>
    </Modal>
  );
}
