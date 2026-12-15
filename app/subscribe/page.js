import { redirect } from 'next/navigation';
import { getCurrentUser, requireUser, safeNext } from '@/lib/auth';
import { readingAccess } from '@/lib/billing/access';
import { PLANS, availablePlans } from '@/lib/billing/plans';
import { formatDate } from '@/lib/format';
import { setupState } from '@/lib/setup';
import { signOutAction } from '@/app/actions/auth';
import AwaitActivation from '@/components/billing/AwaitActivation';
import BackToApp from '@/components/billing/BackToApp';
import PlanPicker from '@/components/billing/PlanPicker';
import FlowPage from '@/components/flow/FlowPage';
import FlowSteps, { JOIN_STEPS, PAY_STEPS } from '@/components/flow/FlowSteps';
import { TRIAL_DAYS, trialEligible, trialEndsAt } from '@/lib/billing/trial';
import Icon from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Primitives';

export const metadata = { title: 'Subscribe', robots: { index: false } };

const INCLUDED = [
  'Every AI, app, developer and security story, minutes after it breaks',
  'A notification on your phone for each story you choose',
  'Free credits, betas and programmes before their deadlines',
  'Sources shown on every story. No ads.',
];

/**
 * Step 2 of 3 on the way in: choose a plan and pay. Coming back from the
 * checkout it waits for Dodo's confirmation and then opens the set-up, so a
 * new reader never has to look for the next page.
 */
export default async function SubscribePage({ searchParams }) {
  const sp = await searchParams;
  const plan = sp?.plan === 'yearly' ? 'yearly' : 'monthly';
  const checkout = sp?.checkout === 'done' ? 'done' : sp?.checkout === 'cancelled' ? 'cancelled' : null;
  // Paid from the Home Screen app: Dodo's page opened in a browser window over the app.
  const fromApp = checkout === 'done' && sp?.app === '1';
  // Back from a checkout that started a free trial (nothing was charged).
  const trialStarted = checkout === 'done' && sp?.trial === '1';
  let next = safeNext(typeof sp?.next === 'string' ? sp.next : '/');
  if (next.startsWith('/subscribe') || next.startsWith('/onboarding')) next = '/';

  const query = new URLSearchParams({ ...(checkout ? { checkout } : {}), ...(fromApp ? { app: '1' } : {}), ...(trialStarted ? { trial: '1' } : {}), ...(sp?.next ? { next } : {}) }).toString();
  const here = query ? `/subscribe?${query}` : '/subscribe';
  // That window is not signed in (on iPhone it keeps no cookies of the app's): no sign-in
  // here, just the way back. The app itself has already moved on (PlanPicker).
  if (fromApp && !(await getCurrentUser())) {
    return (
      <FlowPage steps={<FlowSteps steps={trialStarted ? JOIN_STEPS : PAY_STEPS} current={3} />} title={trialStarted ? 'Free trial started' : 'Payment done'}>
        <div className="border-2 border-green p-5">
          <p className="flex items-center gap-2.5 text-[18px] font-bold text-green">
            <Icon name="check" size={22} /> {trialStarted ? `Your ${TRIAL_DAYS} free days have begun.` : 'Thank you!'}
          </p>
          <p className="mt-2 text-[15.5px] leading-relaxed text-ink-2">
            Close this window to go back to the RocNews app: tap <b>Done</b> or <b>✕</b> at the top. The app opens the next step by itself.
          </p>
        </div>
        <p className="mt-5 text-[14px] text-muted">
          Started in your browser, not in the app?{' '}
          <a className="link" href={`/signin?next=${encodeURIComponent(`/subscribe?checkout=done${trialStarted ? '&trial=1' : ''}`)}`}>
            Sign in to continue
          </a>
          .
        </p>
      </FlowPage>
    );
  }
  const user = await requireUser(here);
  const access = await readingAccess(user);
  const setupDone = (await setupState(user)).done;
  const continueHref = setupDone ? next : `/onboarding?next=${encodeURIComponent(next)}`;

  // Nothing to pay here: already subscribed, staff, or the paywall is off.
  if (access.ok && checkout !== 'done') redirect(access.reason === 'subscribed' && !sp?.next ? '/account/billing' : continueHref);

  if (checkout === 'done' && access.ok) {
    const sub = access.subscription;
    const p = sub ? PLANS[sub.plan] : null;
    const until = sub?.current_period_end ? formatDate(sub.current_period_end) : null;
    return (
      <FlowPage
        steps={<FlowSteps steps={trialStarted ? JOIN_STEPS : PAY_STEPS} current={setupDone ? 4 : 3} />}
        title={trialStarted ? 'Your free trial has started' : 'Payment received'}
      >
        {fromApp && <BackToApp />}
        <div className="border-2 border-green p-5">
          <p className="flex items-center gap-2.5 text-[18px] font-bold text-green">
            <Icon name="check" size={22} /> {trialStarted ? `RocNews is free for ${TRIAL_DAYS} days.` : 'You’re subscribed. Thank you!'}
          </p>
          {trialStarted ? (
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
              Nothing was charged today.{p ? ` From ${until || 'the end of the trial'}, RocNews ${p.label} is ${p.price} a ${p.per}.` : ''} Cancel before
              then in Account → Billing and you pay nothing.
            </p>
          ) : (
            p && (
              <p className="mt-2 text-[15px] text-ink-2">
                RocNews {p.label} · {p.price} a {p.per}
                {until ? ` · renews on ${until}` : ''}
              </p>
            )
          )}
        </div>
        {!setupDone && (
          <p className="mt-6 text-[15.5px] leading-relaxed text-ink-2">
            Last step: set up RocNews. Choose your topics, add the app to your Home Screen and turn on notifications. It takes about a minute.
          </p>
        )}
        <a href={continueHref} className="btn-primary mt-6 h-[52px] w-full !text-[16px]">
          {setupDone ? 'Start reading' : 'Set up RocNews'} <Icon name="arrow-right" size={18} />
        </a>
        <p className="mt-4 text-[13.5px] text-muted">
          {trialStarted ? `A confirmation is on its way to ${user.email}.` : `A receipt is on its way to ${user.email}.`} Manage or cancel any time from Account → Billing.
        </p>
      </FlowPage>
    );
  }

  if (checkout === 'done') {
    return (
      <FlowPage steps={<FlowSteps steps={trialStarted ? JOIN_STEPS : PAY_STEPS} current={2} />} title="Almost there">
        {fromApp && <BackToApp />}
        <AwaitActivation />
      </FlowPage>
    );
  }

  const plans = availablePlans();
  const ended = access.reason === 'lapsed' && access.subscription?.current_period_end ? formatDate(access.subscription.current_period_end) : null;
  // A first subscription starts with the free trial; subscribing again pays from day one.
  const trial = trialEligible(access.subscription);
  const monthly = plans.find((p) => p.key === 'monthly') || plans[0];
  const doneHref = `/subscribe?checkout=done${trial ? '&trial=1' : ''}${sp?.next ? `&next=${encodeURIComponent(next)}` : ''}`;
  return (
    <FlowPage
      steps={<FlowSteps steps={trial ? JOIN_STEPS : PAY_STEPS} current={2} />}
      title={access.reason === 'lapsed' ? 'Subscribe again' : trial ? 'Start your free trial' : 'Choose your plan'}
      subtitle={
        access.reason === 'lapsed'
          ? `Your subscription ended${ended ? ` on ${ended}` : ''}. Subscribe again to keep reading.`
          : trial && monthly
            ? `${TRIAL_DAYS} days free, then ${monthly.price} a ${monthly.per}. Cancel before the trial ends and you pay nothing.`
            : 'Every important tech story the moment it breaks, with alerts on your phone.'
      }
    >
      {checkout === 'cancelled' && (
        <div className="mb-6">
          <Notice tone="warn">Payment cancelled. You were not charged. You can try again below.</Notice>
        </div>
      )}
      {plans.length ? (
        <PlanPicker plans={plans} initial={plan} doneHref={doneHref} trialDays={trial ? TRIAL_DAYS : 0} trialEnds={trial ? formatDate(trialEndsAt()) : null} />
      ) : (
        <p className="border-l-[3px] border-ink py-1 pl-3 text-[15px] text-ink-2">
          Subscriptions open very soon. Your account is ready; come back to this page to subscribe.
        </p>
      )}

      <section className="mt-9 border-t border-line pt-6" aria-labelledby="included">
        <h2 id="included" className="text-[15px] font-bold text-ink">
          Included
        </h2>
        <ul className="mt-3 space-y-2.5">
          {INCLUDED.map((text) => (
            <li key={text} className="flex items-start gap-2.5 text-[15px] leading-snug text-ink-2">
              <Icon name="check" size={18} className="mt-0.5 shrink-0 text-green" />
              {text}
            </li>
          ))}
        </ul>
      </section>

      <form action={signOutAction} className="mt-8 text-[14px] text-muted">
        Signed in as <span className="font-semibold text-ink-2">{user.email}</span>.{' '}
        <button type="submit" className="link">
          Not you? Sign out
        </button>
      </form>
    </FlowPage>
  );
}
