import Link from '@/components/ui/Link';
import { requireReader } from '@/lib/access';
import { listFollows } from '@/lib/data/user';
import FollowButton from '@/components/actions/FollowButton';
import { EmptyState, PageHeader } from '@/components/ui/Primitives';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import SideNav from '@/components/ui/SideNav';
import { ACCOUNT_LINKS } from '@/components/site/page-menus';

export const metadata = { title: 'Following', robots: { index: false } };

export default async function FollowingPage() {
  const { user } = await requireReader('/following', { signedIn: true });
  const follows = await listFollows(user.id);
  return (
    <>
      <PageHeader kicker="Your feed" title="Following" description="Companies, organisations, teams and topics you follow. Important stories about them are boosted in For You and can trigger alerts.">
        <Link href="/topics" className="btn-secondary">Find more to follow</Link>
      </PageHeader>
      <SideLayout
        nav={<SideNav title="Your RocNews" links={ACCOUNT_LINKS} />}
        aside={
          <AsideBox title="Why follow">
            <p>Important stories about the companies and topics you follow are boosted in For You and can trigger alerts.</p>
            <p>
              <Link href="/preferences#device-alerts" className="link">Alert settings</Link>
            </p>
          </AsideBox>
        }
      >
        {!follows.length ? (
          <EmptyState title="You are not following anything yet" action={<Link href="/topics" className="btn-primary">Browse topics & companies</Link>} />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {follows.map((e) => (
              <li key={e.id} className="card flex items-center justify-between gap-2 p-4">
                <div>
                  <Link href={`/topics/${e.slug}`} className="text-[15px] font-bold hover:text-green">{e.name}</Link>
                  <div className="text-[12px] capitalize text-muted">{e.kind}</div>
                </div>
                <FollowButton entityId={e.id} name={e.name} initialFollowing />
              </li>
            ))}
          </ul>
        )}
      </SideLayout>
    </>
  );
}
