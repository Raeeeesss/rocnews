import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser, requireUser, safeNext } from '@/lib/auth';
import { readingAccess } from '@/lib/billing/access';
import { YEAR_DAYS, addDays, firstChargeTime, indiaPlans, parseCashfreeId } from '@/lib/billing/cashfree';
import { syncCashfreeCheckout } from '@/lib/billing/cashfree-sync';
import { availablePlans, isPrepaidYear, planDetails } from '@/lib/billing/plans';
import { log } from '@/lib/log';
import { formatDate } from '@/lib/format';
import { setupState } from '@/lib/setup';
import { signOutAction } from '@/app/actions/auth';
import AwaitActivation from '@/components/billing/AwaitActivation';
import BackToApp from '@/components/billing/BackToApp';
import PlanPicker from '@/components/billing/PlanPicker';
import UpiPlanPicker from '@/components/billing/UpiPlanPicker';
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
 * checkout it waits for the confirmation and then opens the set-up, so a
 * new reader never has to look for the next page.
 *
 * Readers in India (Vercel's country header) pay in rupees by UPI through
 * Cashfree; everyone else by card in dollars through Dodo. ?pay=upi or
 * ?pay=card switches. Back from Cashfree (?cf=<id>), the payment is checked
 * with Cashfree straight away instead of waiting for its webhook.
 */
export default async function SubscribePage({ searchParams }) {
  const sp = await searchParams;
  const plan = sp?.plan === 'yearly' ? 'yearly' : 'monthly';
  const checkout = sp?.checkout === 'done' ? 'done' : sp?.checkout === 'cancelled' ? 'cancelled' : null;
  // Paid from the Home Screen app: Dodo's page opened in a browser window over the app.
  const fromApp = checkout === 'done' && sp?.app === '1';
  // Back from a checkout that started a free trial (nothing was charged).
  const trialStarted = checkout === 'done' && sp?.trial === '1';
  // Back from Cashfree's UPI page: which subscription or payment to check.
  const cf = checkout === 'done' && typeof sp?.cf === 'string' && parseCashfreeId(sp.cf) ? sp.cf : null;
  const pay = sp?.pay === 'upi' || sp?.pay === 'card' ? sp.pay : null;
  let next = safeNext(typeof sp?.next === 'string' ? sp.next : '/');
  if (next.startsWith('/subscribe') || next.startsWith('/onboarding')) next = '/';

  const query = new URLSearchParams({
    ...(checkout ? { checkout } : {}),
    ...(cf ? { cf } : {}),
    ...(fromApp ? { app: '1' } : {}),
    ...(trialStarted ? { trial: '1' } : {}),
    ...(pay ? { pay } : {}),
    ...(sp?.next ? { next } : {}),
  }).toString();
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
  let upiFailed = false;
  if (cf && parseCashfreeId(cf).userId === user.id && indiaPlans().length) {
    try {
      upiFailed = (await syncCashfreeCheckout(user, cf)).outcome === 'failed';
    } catch (err) {
      // The webhook, or the next check (AwaitActivation), applies it instead.
      log.warn('billing.cashfree_sync_failed', { error: err, ref: cf });
    }
  }
  const access = await readingAccess(user);
  const setupDone = (await setupState(user)).done;
  const continueHref = setupDone ? next : `/onboarding?next=${encodeURIComponent(next)}`;

  // Nothing to pay here: already subscribed, staff, or the paywall is off.
  if (access.ok && checkout !== 'done') redirect(access.reason === 'subscribed' && !sp?.next ? '/account/billing' : continueHref);

  if (checkout === 'done' && access.ok) {
    const sub = access.subscription;
    const p = planDetails(sub);
    const until = sub?.current_period_end ? formatDate(sub.current_period_end) : null;
    const prepaid = isPrepaidYear(sub);
    const upi = sub?.provider === 'cashfree';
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
              {upi ? 'The ₹1 taken to set up UPI AutoPay is given back.' : 'Nothing was charged today.'}{p ? ` From ${until || 'the end of the trial'}, RocNews ${p.label} is ${p.price} a ${p.per}.` : ''} Cancel before
              then in Account → Billing and you pay nothing.
            </p>
          ) : (
            p && (
              <p className="mt-2 text-[15px] text-ink-2">
                RocNews {p.label} · {p.price} a {p.per}
                {until ? (prepaid ? ` · read until ${until}` : ` · renews on ${until}`) : ''}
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
          {upi ? '' : trialStarted ? `A confirmation is on its way to ${user.email}. ` : `A receipt is on its way to ${user.email}. `}
          {prepaid ? 'See it any time in Account → Billing.' : 'Manage or cancel any time from Account → Billing.'}
        </p>
      </FlowPage>
    );
  }

  // Came back from a UPI payment that did not go through: nothing to wait for.
  if (checkout === 'done' && upiFailed) {
    const again = `/subscribe?pay=upi${parseCashfreeId(cf).plan === 'yearly' ? '&plan=yearly' : ''}${sp?.next ? `&next=${encodeURIComponent(next)}` : ''}`;
    return (
      <FlowPage steps={<FlowSteps steps={trialStarted ? JOIN_STEPS : PAY_STEPS} current={2} />} title="Payment didn’t go through">
        {fromApp && <BackToApp />}
        <div role="alert" className="border-2 border-red p-5">
          <p className="text-[18px] font-bold text-red">The UPI payment was not completed.</p>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
            You were not charged. If your bank shows money taken, it comes back to you by itself. You can try again with the same or another UPI app.
          </p>
        </div>
        <a href={again} className="btn-primary mt-6 h-[52px] w-full !text-[16px]">
          Try again <Icon name="arrow-right" size={18} />
        </a>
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

  const cardPlans = availablePlans();
  const upiPlans = indiaPlans();
  const inIndia = (await headers()).get('x-vercel-ip-country') === 'IN';
  // UPI for readers in India (or when asked for, or when it is the only way to pay).
  const upi = upiPlans.length > 0 && (pay === 'upi' || (pay !== 'card' && inIndia) || !cardPlans.length);
  const plans = upi ? upiPlans : cardPlans;
  const switchHref = (to, keepPlan = true) => `/subscribe?pay=${to}${keepPlan && plan === 'yearly' ? '&plan=yearly' : ''}${sp?.next ? `&next=${encodeURIComponent(next)}` : ''}`;
  const ended = access.reason === 'lapsed' && access.subscription?.current_period_end ? formatDate(access.subscription.current_period_end) : null;
  // A first subscription starts with the free trial; subscribing again pays from day one.
  const trial = trialEligible(access.subscription);
  const monthly = plans.find((p) => p.key === 'monthly');
  // The free trial starts with the monthly plan; with only a yearly payment on this page it is not a "free trial" step.
  const freeStart = trial && Boolean(monthly);
  const doneHref = `/subscribe?checkout=done${trial ? '&trial=1' : ''}${sp?.next ? `&next=${encodeURIComponent(next)}` : ''}`;
  const now = new Date();
  return (
    <FlowPage
      steps={<FlowSteps steps={freeStart ? JOIN_STEPS : PAY_STEPS} current={2} />}
      title={access.reason === 'lapsed' ? 'Subscribe again' : freeStart ? 'Start your free trial' : 'Choose your plan'}
      subtitle={
        access.reason === 'lapsed'
          ? `Your subscription ended${ended ? ` on ${ended}` : ''}. Subscribe again to keep reading.`
          : freeStart
            ? `${TRIAL_DAYS} days free, then ${monthly.price} a ${monthly.per}. Cancel before the trial ends and you pay nothing.`
            : 'Every important tech story the moment it breaks, with alerts on your phone.'
      }
    >
      {checkout === 'cancelled' && (
        <div className="mb-6">
          <Notice tone="warn">Payment cancelled. You were not charged. You can try again below.</Notice>
        </div>
      )}
      {upi ? (
        <UpiPlanPicker
          plans={plans}
          initial={plan}
          doneHref={`/subscribe?checkout=done${sp?.next ? `&next=${encodeURIComponent(next)}` : ''}`}
          trialDays={trial ? TRIAL_DAYS : 0}
          trialEnds={trial ? formatDate(firstChargeTime(now, true)) : null}
          monthEnds={formatDate(firstChargeTime(now, false))}
          yearEnds={formatDate(addDays(now, YEAR_DAYS + (trial ? TRIAL_DAYS : 0)))}
          cardHref={cardPlans.length ? switchHref('card', upiPlans.some((p) => p.key === 'monthly')) : null}
          cardMonthly={cardPlans.find((p) => p.key === 'monthly')?.price || null}
        />
      ) : plans.length ? (
        <PlanPicker
          plans={plans}
          initial={plan}
          doneHref={doneHref}
          trialDays={trial ? TRIAL_DAYS : 0}
          trialEnds={trial ? formatDate(trialEndsAt(now)) : null}
          upiHref={upiPlans.length ? switchHref('upi') : null}
        />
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
