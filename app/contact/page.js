import { submitReport } from '@/app/actions/feedback';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';
import { PageHeader } from '@/components/ui/Primitives';
import SideLayout, { AsideBox } from '@/components/ui/SideLayout';
import SideNav from '@/components/ui/SideNav';
import { INFO_LINKS } from '@/components/site/page-menus';
import Link from '@/components/ui/Link';
import { CONTACT } from '@/lib/contact';

export const metadata = { title: 'Contact, corrections & takedowns', description: 'Report an error, update an opportunity listing, request a takedown or get in touch.', alternates: { canonical: '/contact' } };

const KINDS = [
  ['correction', 'Report an error in a story'],
  ['opportunity_update', 'Update or suggest an opportunity'],
  ['billing', 'Billing, refund or subscription question'],
  ['takedown', 'Publisher takedown / content request'],
  ['general', 'General feedback'],
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ContactPage({ searchParams }) {
  const sp = await searchParams;
  const kind = KINDS.some(([k]) => k === sp.kind) ? sp.kind : 'general';
  const [itemType, itemId] = typeof sp.item === 'string' ? sp.item.split(':') : [];
  const validItem = ['story', 'opportunity', 'discovery'].includes(itemType) && UUID.test(itemId || '');
  const page = typeof sp.page === 'string' && sp.page.startsWith('/') ? sp.page.slice(0, 300) : '';
  return (
    <>
      <PageHeader kicker="Contact" title="Contact RocNews" description="Corrections are reviewed by an editor and logged publicly. Takedown requests from publishers are handled promptly." />
      <SideLayout
        nav={<SideNav title="About RocNews" links={INFO_LINKS} />}
        aside={
          <AsideBox title="What happens next">
            <p>Corrections are reviewed by an editor and logged publicly on the corrections page.</p>
            <p>Publishers: takedown requests are handled promptly. Include the page link and the content concerned.</p>
            <p>Billing questions: write from your account email so we can find your subscription.</p>
            <p>
              <Link href="/corrections" className="link">Corrections log</Link>
            </p>
          </AsideBox>
        }
      >
        <div className="mb-5 border-b border-line pb-5 text-[15.5px] leading-relaxed text-ink-2">
          <p>
            <b className="text-ink">Email:</b>{' '}
            <a href={`mailto:${CONTACT.email}`} className="link">
              {CONTACT.email}
            </a>
          </p>
          <p>
            <b className="text-ink">Phone:</b>{' '}
            <a href={CONTACT.phoneHref} className="link">
              {CONTACT.phone}
            </a>
          </p>
          <p className="mt-1 text-[14px] text-muted">Or use the form below. For billing, write from the email on your account.</p>
        </div>
        <div className="card p-5 sm:p-6">
          <ActionForm action={submitReport} resetOnSuccess>
            {validItem && (
              <>
                <input type="hidden" name="item_type" value={itemType} />
                <input type="hidden" name="item_id" value={itemId} />
              </>
            )}
            <input type="hidden" name="page_url" value={page} />
            <div className="hidden" aria-hidden>
              <label htmlFor="website">Leave this empty</label>
              <input id="website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="kind">What is this about?</label>
              <select id="kind" name="kind" defaultValue={kind}>
                {KINDS.map(([k, l]) => (
                  <option key={k} value={k}>{l}</option>
                ))}
              </select>
            </div>
            {page && <p className="text-[13px] text-muted">About: <span className="font-semibold text-ink-2">{page}</span></p>}
            <div className="flex flex-col gap-1">
              <label htmlFor="message">Message</label>
              <textarea id="message" name="message" rows={6} minLength={10} maxLength={5000} required placeholder="What is wrong or what should change? Include a link to an official source if you can." />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="name">Name (optional)</label>
                <input id="name" name="name" maxLength={120} autoComplete="name" />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="email">Email (for a reply; use your account email for billing)</label>
                <input id="email" name="email" type="email" maxLength={200} autoComplete="email" />
              </div>
            </div>
            <SubmitButton pendingLabel="Sending…">Send</SubmitButton>
          </ActionForm>
        </div>
      </SideLayout>
    </>
  );
}
