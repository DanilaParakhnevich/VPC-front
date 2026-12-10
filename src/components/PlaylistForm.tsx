import { useState, type FormEvent } from 'react';
import type { PlaylistDraft } from '../api';
import { Field, FormActions, FormError, TextAreaField, TextField } from './Form';
import { ImageField } from './ImageField';
import { Modal } from './Modal';

interface PlaylistFormProps {
  title: string;
  eyebrow?: string;
  submitLabel: string;
  initial?: PlaylistDraft;
  onClose: () => void;
  onSubmit: (draft: PlaylistDraft) => Promise<void>;
}

export function PlaylistForm({ title, eyebrow, submitLabel, initial, onClose, onSubmit }: PlaylistFormProps) {
  const [name, setName] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ title: name, description, imageUrl });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the playlist.');
      setBusy(false);
    }
  };

  return (
    <Modal title={title} eyebrow={eyebrow} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <TextField
          id="playlist-name"
          label="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Rainy Sunday"
          maxLength={80}
          autoFocus
          required
        />

        <Field label="Cover">
          <ImageField value={imageUrl} onChange={setImageUrl} title={name} />
        </Field>

        <TextAreaField
          id="playlist-description"
          label="Description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What this set is for."
          maxLength={200}
        />

        {error && <FormError>{error}</FormError>}

        <FormActions label={submitLabel} busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  );
}
