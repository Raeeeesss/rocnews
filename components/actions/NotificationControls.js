'use client';

import { useTransition } from 'react';
import { deleteNotification, markAllNotificationsRead, markNotificationRead } from '@/app/actions/user';
import Icon from '@/components/ui/Icon';

export function NotificationActions({ id, read }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex shrink-0 items-center gap-1">
      {!read && (
        <button type="button" disabled={pending} onClick={() => start(() => markNotificationRead(id))} className="btn-ghost h-8 !px-2 text-[12px]" aria-label="Mark as read">
          <Icon name="check" size={15} />
        </button>
      )}
      <button type="button" disabled={pending} onClick={() => start(() => deleteNotification(id))} className="btn-ghost h-8 !px-2 text-[12px]" aria-label="Delete notification">
        <Icon name="trash" size={15} />
      </button>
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
