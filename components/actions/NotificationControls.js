'use client';

import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { deleteNotification, markAllNotificationsRead, markNotificationRead } from '@/app/actions/user';
import Icon from '@/components/ui/Icon';

/**
 * Per-alert controls: a large tick to mark it read, and a "⋮" button whose
 * menu holds Delete (so a stray tap cannot delete an alert).
 */
export function NotificationActions({ id, read }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={box} className="relative flex shrink-0 items-center gap-1">
      {!read && (
        <button
          type="button"
          disabled={pending}
          onClick={() => start(() => markNotificationRead(id))}
          className="grid h-11 w-11 place-items-center text-green hover:bg-green-soft disabled:opacity-50"
          aria-label="Mark as read"
          title="Mark as read"
        >
          <Icon name="mark-read" size={26} strokeWidth={2} />
        </button>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() => setOpen((v) => !v)}
        className="grid h-11 w-9 place-items-center text-ink-2 hover:bg-paper-2 disabled:opacity-50"
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
      >
        <Icon name="more" size={22} strokeWidth={2.2} />
      </button>
      {open && (
        <div id={menuId} role="menu" className="absolute right-0 top-full z-20 mt-1 min-w-36 border border-line-2 bg-card py-1 shadow-[0_6px_18px_rgba(0,0,0,0.12)]">
          <button
            type="button"
            role="menuitem"
            autoFocus
            onClick={() => {
              setOpen(false);
              start(() => deleteNotification(id));
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[14.5px] font-semibold text-red hover:bg-red-soft"
          >
            <Icon name="trash" size={18} /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

export function MarkAllRead() {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => markAllNotificationsRead())} className="btn-secondary">
      {pending ? 'Marking…' : 'Mark all read'}
    </button>
  );
}
