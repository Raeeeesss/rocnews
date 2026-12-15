import Link from '@/components/ui/Link';
import { requireReader } from '@/lib/access';
import { listTracking } from '@/lib/data/user';
import { formatDateTime } from '@/lib/format';
import TrackSelect from '@/components/actions/TrackSelect';
import { DeadlineText, StatusPill } from '@/components/opportunities/OpportunityCard';
import { EmptyState, PageHeader } from '@/components/ui/Primitives';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import SideNav from '@/components/ui/SideNav';
import { ACCOUNT_LINKS } from '@/components/site/page-menus';

export const metadata = { title: 'Opportunity tracker', robots: { index: false } };

const GROUPS = [
  ['preparing', 'Preparing'],
  ['interested', 'Interested'],
  ['applied', 'Applied'],
  ['accepted', 'Accepted'],
  ['rejected', 'Not selected'],
  ['withdrawn', 'Withdrawn'],
];

export default async function TrackerPage() {
  const { user } = await requireReader('/opportunities/tracker', { signedIn: true });
  const items = await listTracking(user.id);
  return (
    <>
      <PageHeader kicker="Your workspace" title="Opportunity tracker" description="Programmes you are considering or have applied to. Reminders are sent before each deadline (set the days in Preferences)." />
      <SideLayout
        nav={<SideNav title="Your RocNews" links={ACCOUNT_LINKS} />}
        aside={
          <AsideBox title="Deadline reminders">
            <p>RocNews reminds you before each deadline of a programme you track. Choose how many days ahead in Preferences.</p>
            <p className="flex flex-wrap gap-x-3">
              <Link href="/preferences" className="link">Reminder settings</Link>
              <Link href="/opportunities?status=open" className="link">Open programmes</Link>
            </p>
          </AsideBox>
        }
      >
        {!items.length ? (
          <EmptyState title="Nothing tracked yet" action={<Link href="/opportunities?status=open" className="btn-primary">Browse open programmes</Link>}>
            Open any opportunity and choose a stage under “Track this opportunity”.
          </EmptyState>
        ) : (
          <div className="space-y-8">
            {GROUPS.map(([stage, label]) => {
              const list = items.filter((i) => i.stage === stage);
              if (!list.length) return null;
              return (
                <section key={stage}>
                  <h2 className="mb-3 text-[16px] font-extrabold">{label} <span className="text-muted">{list.length}</span></h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    {list.map((o) => (
                      <article key={o.id} className="card flex flex-col gap-2 p-4">
                        <div className="flex items-center gap-2">
                          <StatusPill status={o.status} />
                        </div>
                        <Link href={`/opportunities/${o.slug}`} className="text-[16px] font-bold hover:text-green">{o.name}</Link>
                        <div className="text-[13px] text-muted">{o.organisation}</div>
                        {o.next_deadline_at ? (
                          <div className="text-[13px]">
                            <DeadlineText at={o.next_deadline_at} label={o.next_deadline_label} compact />
                            <div className="text-[12px] text-muted">{formatDateTime(o.next_deadline_at)}</div>
                          </div>
                        ) : (
                          <div className="text-[13px] text-muted">No upcoming deadline</div>
                        )}
                        <TrackSelect opportunityId={o.id} initialStage={o.stage} />
                      </article>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </SideLayout>
    </>
  );
}
