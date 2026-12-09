import { useState, type FormEvent } from 'react';
import type { PlaylistDraft } from '../api';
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
        <div className="field">
          <label htmlFor="playlist-name">Name</label>
          <input
            id="playlist-name"
            className="input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Rainy Sunday"
            maxLength={80}
            autoFocus
            required
          />
        </div>

        <div className="field">
          <label>Cover</label>
          <ImageField value={imageUrl} onChange={setImageUrl} title={name} />
        </div>

        <div className="field">
          <label htmlFor="playlist-description">Description</label>
          <textarea
            id="playlist-description"
            className="textarea"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What this set is for."
            maxLength={200}
          />
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : submitLabel}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
