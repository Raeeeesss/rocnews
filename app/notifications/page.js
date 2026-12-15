import Link from '@/components/ui/Link';
import { requireReader } from '@/lib/access';
import { listNotifications } from '@/lib/data/user';
import { timeAgo } from '@/lib/format';
import { MarkAllRead, NotificationActions } from '@/components/actions/NotificationControls';
import Icon from '@/components/ui/Icon';
import { EmptyState, PageHeader } from '@/components/ui/Primitives';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import SideNav from '@/components/ui/SideNav';
import { ACCOUNT_LINKS } from '@/components/site/page-menus';

export const metadata = { title: 'Notifications', robots: { index: false } };

const KIND_LABEL = {
  breaking: 'Breaking',
  opportunity_open: 'Now open',
  deadline: 'Deadline',
  reopened: 'Reopened',
  status_change: 'Status change',
  product_launch: 'Launch',
  followed_entity: 'Following',
  actionable: 'Act now',
  keyword: 'Keyword',
  system: 'RocNews',
};

export default async function NotificationsPage() {
  const { user } = await requireReader('/notifications', { signedIn: true });
  const items = await listNotifications(user.id);
  const unread = items.filter((n) => !n.read_at).length;
  return (
    <>
      <PageHeader kicker="Alerts" title="Notifications" description="Free credits and early access, your keyword matches, breaking news, deadlines and updates on what you follow.">
        <div className="flex gap-2">
          {unread > 0 && <MarkAllRead />}
          <Link href="/preferences#device-alerts" className="btn-secondary">
            <Icon name="bell" size={16} /> Phone & desktop alerts
          </Link>
        </div>
      </PageHeader>
      <SideLayout
        nav={<SideNav title="Your RocNews" links={ACCOUNT_LINKS} />}
        aside={
          <AsideBox title="Alerts on your phone">
            <p>Turn on alerts on this device to get a notification on your phone or computer the moment something matches your settings.</p>
            <p>
              <Link href="/preferences#device-alerts" className="link">Phone & desktop alerts</Link>
            </p>
          </AsideBox>
        }
      >
        {!items.length ? (
          <EmptyState title="No notifications yet">Follow topics, bookmark or track opportunities, and RocNews will alert you when something important changes.</EmptyState>
        ) : (
          <ul className="divide-y divide-line border-b border-line">
            {items.map((n) => (
              <li key={n.id} className={`flex items-start gap-3 py-4 ${n.read_at ? '' : 'border-l-[3px] border-l-green pl-3'}`}>
                {!n.read_at && <span className="sr-only">Unread.</span>}
                <div className="min-w-0 flex-1">
                  <div className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-green">
                    {KIND_LABEL[n.kind] || n.kind} · {timeAgo(n.created_at)}
                  </div>
                  {n.url?.startsWith('/') ? (
                    <Link href={n.url} className="headline text-[17px] leading-snug hover:underline">{n.title}</Link>
                  ) : (
                    <span className="headline text-[17px] leading-snug">{n.title}</span>
                  )}
                  {n.body && <p className="mt-0.5 text-[13.5px] text-muted">{n.body}</p>}
                </div>
                <NotificationActions id={n.id} read={Boolean(n.read_at)} />
              </li>
            ))}
          </ul>
        )}
      </SideLayout>
    </>
  );
}
