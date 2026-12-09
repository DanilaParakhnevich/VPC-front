import { useMemo, useState } from 'react';
import { IconCheck, IconClose } from './Icons';

export interface PickerItem {
  id: number;
  label: string;
  meta?: string;
}

interface MultiPickerProps {
  items: PickerItem[];
  selectedIds: number[];
  onToggle: (id: number) => void;
  placeholder: string;
  emptyText?: string;
  onCreate?: (label: string) => Promise<number>;
  createNoun?: string;
  createMaxLength?: number;
}

export function MultiPicker({
  items,
  selectedIds,
  onToggle,
  placeholder,
  emptyText = 'Nothing in the catalogue yet.',
  onCreate,
  createNoun = 'entry',
  createMaxLength,
}: MultiPickerProps) {
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = useMemo(
    () => selectedIds.map((id) => items.find((item) => item.id === id)).filter((item): item is PickerItem => Boolean(item)),
    [items, selectedIds],
  );
  const needle = query.trim().toLowerCase();
  const visible = useMemo(
    () => items.filter((item) => !needle || item.label.toLowerCase().includes(needle)).slice(0, 80),
    [items, needle],
  );
  const exact = needle.length > 0 && items.some((item) => item.label.toLowerCase() === needle);

  const create = async () => {
    if (!onCreate) return;
    const label = query.trim();
    if (!label || busy) return;
    setBusy(true);
    setError(null);
    try {
      const id = await onCreate(label);
      onToggle(id);
      setQuery('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not create the ${createNoun}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="picker">
      {selected.length > 0 && (
        <div className="picker-selected">
          {selected.map((item) => (
            <button type="button" key={item.id} className="chip is-active" onClick={() => onToggle(item.id)}>
              {item.label}
              <IconClose size={10} />
            </button>
          ))}
        </div>
      )}

      <input
        className="input"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setError(null);
        }}
        placeholder={placeholder}
        maxLength={onCreate ? createMaxLength : undefined}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && onCreate && needle && !exact) {
            event.preventDefault();
            void create();
          }
        }}
      />

      {visible.length > 0 && (
        <div className="picker-list" role="listbox" aria-multiselectable="true">
          {visible.map((item) => {
            const active = selectedIds.includes(item.id);
            return (
              <button
                type="button"
                key={item.id}
                role="option"
                aria-selected={active}
                className={`picker-option${active ? ' is-selected' : ''}`}
                onClick={() => onToggle(item.id)}
              >
                <span className="picker-label">{item.label}</span>
                {item.meta && <span className="picker-meta">{item.meta}</span>}
                {active && <IconCheck size={13} />}
              </button>
            );
          })}
        </div>
      )}

      {visible.length === 0 && items.length === 0 && !needle && <span className="hint">{emptyText}</span>}
      {visible.length === 0 && needle && !onCreate && <span className="hint">No matches.</span>}

      {onCreate && needle && !exact && (
        <div className="quick-create">
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void create()}>
            {busy ? 'Creating…' : `Create “${query.trim()}”`}
          </button>
        </div>
      )}

      {error && <span className="form-error">{error}</span>}
    </div>
  );
}
