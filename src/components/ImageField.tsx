import { useRef, useState, type ChangeEvent } from 'react';
import { api, type ImagePreset } from '../api';
import { useAuth } from '../auth';
import { Cover } from './Cover';
import { IconPhoto } from './Icons';

interface ImageFieldProps {
  value: string;
  onChange: (url: string) => void;
  title: string;
  shape?: 'square' | 'round';
  preset?: ImagePreset;
}

export function ImageField({
  value,
  onChange,
  title,
  shape = 'square',
  preset = 'cover',
}: ImageFieldProps) {
  const { token } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = progress !== null;

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !token) return;
    setError(null);
    setProgress(0);
    try {
      const publicUrl = await api.uploadPhoto(token, file, preset, (fraction) => setProgress(fraction));
      onChange(publicUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not upload the image.');
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="image-field">
      <Cover
        title={title || 'Image'}
        seed={value || title || 'image'}
        size="md"
        shape={shape}
        imageUrl={value || null}
      />
      <div className="image-field-body">
        <div className="image-field-actions">
          <button
            type="button"
            className="btn"
            onClick={() => inputRef.current?.click()}
            disabled={busy || !token}
          >
            <IconPhoto size={14} />
            {busy ? `Uploading… ${Math.round((progress ?? 0) * 100)}%` : value ? 'Replace image' : 'Upload image'}
          </button>
          {value && !busy && (
            <button type="button" className="btn btn-quiet" onClick={() => onChange('')}>
              Remove
            </button>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.bmp"
            onChange={pick}
            hidden
          />
        </div>
        <span className={error ? 'form-error' : 'hint'}>
          {error ?? 'JPEG, PNG, WebP, GIF or BMP. Resized and compressed by the server after upload.'}
        </span>
      </div>
    </div>
  );
}
