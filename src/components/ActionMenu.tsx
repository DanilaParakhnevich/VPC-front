import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { IconMore, IconPencil, IconTrash } from './Icons';

interface ActionMenuProps {
  label: string;
  onEdit: () => void;
  onDelete: () => void;
}

export function ActionMenu({ label, onEdit, onDelete }: ActionMenuProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<{ left: number; top: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const firstItemRef = useRef(0);

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setPlacement(null);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;
    const anchor = trigger.getBoundingClientRect();
    const bounds = menu.getBoundingClientRect();
    const below = anchor.bottom + 6;
    const top = below + bounds.height <= window.innerHeight - 8 ? below : anchor.top - bounds.height - 6;
    setPlacement({
      left: Math.max(8, Math.min(anchor.right - bounds.width, window.innerWidth - bounds.width - 8)),
      top: Math.max(8, Math.min(top, window.innerHeight - bounds.height - 8)),
    });
  }, [open]);

  useLayoutEffect(() => {
    if (!placement) return;
    menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[firstItemRef.current]?.focus({ preventScroll: true });
  }, [placement]);

  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: Event) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    };
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      close();
    };
    const onResize = () => close();
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open, close]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === 'Tab') {
      close(true);
      return;
    }
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      buttons[event.key === 'Home' ? 0 : buttons.length - 1].focus();
    }
  };

  const select = (action: () => void) => {
    close(true);
    action();
  };

  return (
    <>
      <button
        ref={triggerRef}
        id={`${id}-trigger`}
        type="button"
        className="action-menu-trigger"
        aria-label={`Actions for ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        title="More actions"
        onClick={() => {
          if (open) close(true);
          else { firstItemRef.current = 0; setOpen(true); }
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          firstItemRef.current = event.key === 'ArrowUp' ? 1 : 0;
          setOpen(true);
        }}
      >
        <IconMore size={18} />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          id={id}
          className="action-menu-popup"
          role="menu"
          aria-labelledby={`${id}-trigger`}
          style={{ left: placement?.left ?? 0, top: placement?.top ?? 0, visibility: placement ? 'visible' : 'hidden' }}
          onKeyDown={onKeyDown}
        >
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => select(onEdit)}>
            <IconPencil size={15} />
            Edit
          </button>
          <button type="button" role="menuitem" tabIndex={-1} className="is-danger" onClick={() => select(onDelete)}>
            <IconTrash size={15} />
            Delete
          </button>
        </div>,
        document.body,
      )}
    </>
  );
}
