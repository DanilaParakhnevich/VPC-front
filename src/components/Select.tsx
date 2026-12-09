import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconCheck, IconChevron } from './Icons';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  id?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  leading?: ReactNode;
  align?: 'start' | 'end';
}

interface Placement {
  left: number;
  top: number;
  width: number;
}

export function Select({
  id,
  value,
  options,
  onChange,
  placeholder = 'Choose…',
  disabled,
  className,
  ariaLabel,
  leading,
  align = 'start',
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [flipUp, setFlipUp] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  const close = () => {
    setOpen(false);
    setPlacement(null);
  };

  useLayoutEffect(() => {
    if (!open) return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const maxWidth = window.innerWidth - 24;
    const width = Math.min(Math.max(rect.width, align === 'end' ? 200 : 0), maxWidth);
    const menuHeight = Math.min(options.length * 34 + 12, 280);
    const spaceBelow = window.innerHeight - rect.bottom;
    const up = spaceBelow < menuHeight + 20 && rect.top > spaceBelow;
    const top = up ? rect.top - menuHeight - 8 : rect.bottom + 8;
    const rawLeft = align === 'end' ? rect.right - width : rect.left;
    const left = Math.max(12, Math.min(rawLeft, window.innerWidth - width - 12));

    setFlipUp(up);
    setPlacement({ left, top, width });
  }, [open, align, options.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    };
    const onScroll = (event: Event) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      close();
    };
    const onResize = () => close();
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !placement) return;
    const buttons = menuRef.current?.querySelectorAll<HTMLButtonElement>('.dd-option');
    buttons?.[Math.max(selectedIndex, 0)]?.focus();
  }, [open, placement, selectedIndex]);

  const commit = (option: SelectOption) => {
    onChange(option.value);
    close();
    triggerRef.current?.focus();
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('.dd-option') ?? []);
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      triggerRef.current?.focus();
      return;
    }
    if (event.key === 'Tab') {
      close();
      triggerRef.current?.focus({ preventScroll: true });
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      buttons[(current + delta + buttons.length) % buttons.length]?.focus();
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      buttons[0]?.focus();
    }
    if (event.key === 'End') {
      event.preventDefault();
      buttons[buttons.length - 1]?.focus();
    }
  };

  return (
    <div className={`dd${align === 'end' ? ' is-end' : ''}`} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        id={id}
        className={`select dd-trigger${className ? ` ${className}` : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {leading}
        <span className={`dd-label${selected ? '' : ' dd-placeholder'}`}>{selected?.label ?? placeholder}</span>
        <IconChevron size={14} className={`dd-chevron${open ? ' is-open' : ''}`} />
      </button>

      {open &&
        placement &&
        createPortal(
          <div
            className={`dd-menu${flipUp ? ' is-up' : ''}`}
            role="listbox"
            ref={menuRef}
            aria-labelledby={id}
            style={{ left: placement.left, top: placement.top, width: placement.width }}
            onKeyDown={onMenuKeyDown}
          >
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={option.value === value}
                className={`dd-option${option.value === value ? ' is-selected' : ''}`}
                onClick={() => commit(option)}
              >
                <span>{option.label}</span>
                {option.value === value && <IconCheck size={14} className="dd-check" />}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
