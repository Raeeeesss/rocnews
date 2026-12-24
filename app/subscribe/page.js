import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser, requireUser, safeNext } from '@/lib/auth';
import { readingAccess } from '@/lib/billing/access';
import { indiaPlans, paidUntil, parseCashfreeId } from '@/lib/billing/cashfree';
import { paymentState } from '@/lib/billing/cashfree-sync';
import { availablePlans, isPaidAhead, planDetails } from '@/lib/billing/plans';
import { log } from '@/lib/log';
import { formatDate } from '@/lib/format';
import { setupState } from '@/lib/setup';
import { signOutAction } from '@/app/actions/auth';
import AwaitActivation from '@/components/billing/AwaitActivation';
import BackToApp from '@/components/billing/BackToApp';
import PlanPicker from '@/components/billing/PlanPicker';
import UpiPlanPicker from '@/components/billing/UpiPlanPicker';
import FlowPage from '@/components/flow/FlowPage';
import FlowSteps, { PAY_STEPS } from '@/components/flow/FlowSteps';
import { TRIAL_DAYS, trialEligible } from '@/lib/billing/trial';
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
 * Readers in India (Vercel's country header) always pay in rupees through
 * Cashfree, by any method it offers (owner, 16 Dec 2026), paid ahead for a
 * month or a year; everyone else in dollars through Dodo. Outside India,
 * ?pay=upi opens the rupee step and ?pay=card goes back. ?renew=1: a reader
 * whose rupee payment still runs pays for more time. Back from Cashfree
 * (?cf=<id>), that payment itself is checked with Cashfree straight away
 * instead of waiting for its webhook.
 */
export default async function SubscribePage({ searchParams }) {
  const sp = await searchParams;
  // Yearly comes chosen: fees take almost half of a $1 payment. Monthly is one tap away.
  const plan = sp?.plan === 'monthly' ? 'monthly' : 'yearly';
  const checkout = sp?.checkout === 'done' ? 'done' : sp?.checkout === 'cancelled' ? 'cancelled' : null;
  // Paid from the Home Screen app: Dodo's page opened in a browser window over the app.
  const fromApp = checkout === 'done' && sp?.app === '1';
  // Back from a checkout that started a free trial (nothing was charged).
  const trialStarted = checkout === 'done' && sp?.trial === '1';
  // Back from Cashfree's payment page: which subscription or payment to check.
  const cf = checkout === 'done' && typeof sp?.cf === 'string' && parseCashfreeId(sp.cf) ? sp.cf : null;
  const pay = sp?.pay === 'upi' || sp?.pay === 'card' ? sp.pay : null;
  const renewAsked = sp?.renew === '1';
  let next = safeNext(typeof sp?.next === 'string' ? sp.next : '/');
  if (next.startsWith('/subscribe') || next.startsWith('/onboarding')) next = '/';

  const query = new URLSearchParams({
    ...(checkout ? { checkout } : {}),
    ...(cf ? { cf } : {}),
    ...(fromApp ? { app: '1' } : {}),
    ...(trialStarted ? { trial: '1' } : {}),
    ...(pay ? { pay } : {}),
    ...(renewAsked ? { renew: '1' } : {}),
    ...(sp?.next ? { next } : {}),
  }).toString();
  const here = query ? `/subscribe?${query}` : '/subscribe';
  // That window is not signed in (on iPhone it keeps no cookies of the app's): no sign-in
  // here, just the way back. The app itself has already moved on (PlanPicker).
  if (fromApp && !(await getCurrentUser())) {
    return (
      <FlowPage steps={<FlowSteps steps={PAY_STEPS} current={3} />} title={trialStarted ? 'You’re subscribed' : 'Payment done'}>
        <div className="border-2 border-green p-5">
          <p className="flex items-center gap-2.5 text-[18px] font-bold text-green">
            <Icon name="check" size={22} /> {trialStarted ? 'Nothing is charged until your free days end.' : 'Thank you!'}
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
  // This Cashfree payment: 'paid', 'failed' or 'waiting' (null: none, or not this reader's).
  let cfState = null;
  if (cf && parseCashfreeId(cf).userId === user.id && indiaPlans().length) {
    try {
      cfState = await paymentState(user, cf);
    } catch (err) {
      // The webhook, or the next check (AwaitActivation), applies it instead.
      log.warn('billing.cashfree_sync_failed', { error: err, ref: cf });
      cfState = 'waiting';
    }
  }
  const access = await readingAccess(user);
  // Reading during the free days is not a payment: only a subscription counts as paid here.
  const subscribed = access.ok && access.reason !== 'trial';
  const setupDone = (await setupState(user)).done;
  const continueHref = setupDone ? next : `/onboarding?next=${encodeURIComponent(next)}`;
  // Paid ahead in rupees and still reading: may pay for more time.
  const renew = renewAsked && access.reason === 'subscribed' && isPaidAhead(access.subscription) && indiaPlans().length > 0;

  // Nothing to pay here: already subscribed, staff, or the paywall is off. During the free days a reader may subscribe early.
  if (subscribed && checkout !== 'done' && !renew) redirect(access.reason === 'subscribed' && !sp?.next ? '/account/billing' : continueHref);

  // Back from paying: a Cashfree payment counts once it is itself through (the reader may
  // have been able to read already); a Dodo checkout once the subscription gives access.
  const paid = cf ? cfState === 'paid' && subscribed : subscribed;
  if (checkout === 'done' && paid) {
    const sub = access.subscription;
    const p = planDetails(sub);
    const until = sub?.current_period_end ? formatDate(sub.current_period_end) : null;
    const prepaid = isPaidAhead(sub);
    const upi = sub?.provider === 'cashfree';
    return (
      <FlowPage
        steps={<FlowSteps steps={PAY_STEPS} current={setupDone ? 4 : 3} />}
        title={trialStarted ? 'You’re subscribed' : 'Payment received'}
      >
        {fromApp && <BackToApp />}
        <div className="border-2 border-green p-5">
          <p className="flex items-center gap-2.5 text-[18px] font-bold text-green">
            <Icon name="check" size={22} /> {trialStarted ? 'All set. Thank you!' : 'You’re subscribed. Thank you!'}
          </p>
          {trialStarted ? (
            <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
              Nothing was charged today.{p ? ` From ${until || 'the end of your free days'}, RocNews ${p.label} is ${p.price} a ${p.per}.` : ''} Cancel before
              then in Account → Billing and you pay nothing.
            </p>
          ) : (
            p && (
              <p className="mt-2 text-[15px] text-ink-2">
                {prepaid
                  ? `Paid ${p.price}${until ? `. You can read until ${until}` : ''}. Nothing is taken by itself.`
                  : `RocNews ${p.label} · ${p.price} a ${p.per}${until ? ` · renews on ${until}` : ''}`}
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

  // Came back from a Cashfree payment that did not go through: nothing to wait for.
  if (checkout === 'done' && cfState === 'failed') {
    const again = `/subscribe?pay=upi${parseCashfreeId(cf).plan === 'yearly' ? '' : '&plan=monthly'}${subscribed ? '&renew=1' : ''}${sp?.next ? `&next=${encodeURIComponent(next)}` : ''}`;
    return (
      <FlowPage steps={<FlowSteps steps={PAY_STEPS} current={2} />} title="Payment didn’t go through">
        {fromApp && <BackToApp />}
        <div role="alert" className="border-2 border-red p-5">
          <p className="text-[18px] font-bold text-red">The payment was not completed.</p>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
            You were not charged. If your bank shows money taken, it comes back to you by itself. You can try again, the same way or another way.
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
      <FlowPage steps={<FlowSteps steps={PAY_STEPS} current={2} />} title="Almost there">
        {fromApp && <BackToApp />}
        <AwaitActivation />
      </FlowPage>
    );
  }

  const cardPlans = availablePlans();
  const upiPlans = indiaPlans();
  const inIndia = (await headers()).get('x-vercel-ip-country') === 'IN';
  // Rupees through Cashfree for readers in India (always), when asked for, or when it is the only way to pay.
  const upi = upiPlans.length > 0 && (inIndia || pay === 'upi' || !cardPlans.length);
  const plans = upi ? upiPlans : cardPlans;
  const switchHref = (to) => `/subscribe?pay=${to}${plan === 'monthly' ? '&plan=monthly' : ''}${sp?.next ? `&next=${encodeURIComponent(next)}` : ''}`;
  const ended = access.reason === 'lapsed' && access.subscription?.current_period_end ? formatDate(access.subscription.current_period_end) : null;
  // Free days still running: by card, Dodo charges only when they end. In rupees, a first
  // payment gets its extra days (`bonus`). Subscribing again pays from day one.
  const trial = trialEligible(access.subscription);
  const free = access.reason === 'trial' ? access.trial : null;
  const freeOver = access.reason === 'no_subscription';
  const doneHref = `/subscribe?checkout=done${free ? '&trial=1' : ''}${sp?.next ? `&next=${encodeURIComponent(next)}` : ''}`;
  const now = new Date();
  // A payment starts now, or for more time, where the time already paid for ends.
  const paidEnd = renew ? new Date(access.subscription.current_period_end) : null;
  const from = paidEnd && paidEnd > now ? paidEnd : now;
  const endsFor = (key) => formatDate(paidUntil(key, from, { bonus: trial }));
  return (
    <FlowPage
      steps={renew ? null : <FlowSteps steps={PAY_STEPS} current={2} />}
      title={renew ? 'Pay for more time' : access.reason === 'lapsed' ? 'Subscribe again' : freeOver ? 'Your free days are over' : 'Keep RocNews'}
      subtitle={
        renew
          ? `You can read until ${formatDate(paidEnd)}. Pay now and the new month or year is added after that.`
          : access.reason === 'lapsed'
            ? `Your subscription ended${ended ? ` on ${ended}` : ''}. Subscribe again to keep reading.`
            : upi && trial
              ? `${free ? `You are reading free until ${formatDate(free.endsAt)}. ` : ''}Pay ahead for a month or a year, in rupees. Your first payment gets ${TRIAL_DAYS} extra days.`
              : free
                ? `You are reading free until ${formatDate(free.endsAt)}. Subscribe now and nothing is charged before then.`
                : 'Nothing was charged. Choose a plan to keep your credits feed, deadlines and alerts.'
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
          monthEnds={endsFor('monthly')}
          yearEnds={endsFor('yearly')}
          renew={renew}
          cardHref={cardPlans.length && !inIndia && !renew ? switchHref('card') : null}
        />
      ) : plans.length ? (
        <PlanPicker
          plans={plans}
          initial={plan}
          doneHref={doneHref}
          trialDays={free ? free.daysLeft : 0}
          trialEnds={free ? formatDate(new Date(now.getTime() + free.daysLeft * 86400000)) : null}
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
