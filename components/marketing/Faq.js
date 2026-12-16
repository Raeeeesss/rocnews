import { DEVICE_SWITCH_LIMIT, DEVICE_WINDOW_DAYS } from '@/lib/auth/devices';
import { TRIAL_DAYS } from '@/lib/billing/trial';
import { cashfreeConfigured } from '@/lib/env';

export const FAQ = [
  ['Is there a free trial?', `Yes. New subscribers get ${TRIAL_DAYS} days free. Dodo Payments asks for your card to start, but nothing is charged until the trial ends. Cancel before then from Account → Billing and you pay nothing.`],
  ['Why is it paid?', 'RocNews has no ads and doesn’t sell your data. The subscription pays for checking dozens of official newsrooms and publications around the clock and sending alerts within minutes.'],
  ['What does “one device” mean?', `Your subscription works on one phone or computer at a time. Signing in somewhere new signs the old device out. You can move to a new device up to ${DEVICE_SWITCH_LIMIT} times in ${DEVICE_WINDOW_DAYS} days.`],
  ['Can I cancel?', 'Yes, any time, from Account → Billing. You keep access until the end of the period you’ve already paid for, and you won’t be charged again.'],
  ['How do I pay?', 'Checkout is run by Dodo Payments, our merchant of record, which handles the payment and any sales tax. The payment methods offered depend on your country and are shown at checkout.'],
  ['Is it only tech?', 'Yes: AI, apps and platforms, developer tools, devices, security, startups and the tech industry. No politics, sport or celebrity news.'],
  ['How fast are alerts?', 'Sources are checked every few minutes. An alert goes out as soon as a story is confirmed by its first source and matches what you chose to be alerted about.'],
];

/** UPI in India (Cashfree), shown once it is switched on. */
const UPI_FAQ = [
  'Can I pay with UPI?',
  'Yes, in India: ₹99 a month by UPI AutoPay, or ₹999 a year in one UPI payment, through Cashfree Payments. For the free trial, your UPI app asks you to approve AutoPay, which takes ₹1 and gives it back. Cancel AutoPay any time from Account → Billing or in your UPI app.',
];

/** The questions, with the UPI one after "How do I pay?" when UPI is open. */
export function faqItems() {
  if (!cashfreeConfigured()) return FAQ;
  const i = FAQ.findIndex(([q]) => q === 'How do I pay?');
  return [...FAQ.slice(0, i + 1), UPI_FAQ, ...FAQ.slice(i + 1)];
}

export default function Faq({ items = faqItems(), title = 'Questions' }) {
  return (
    <div>
      <h2 className="border-t-[3px] border-ink pt-3 text-[15px] font-extrabold uppercase tracking-[0.05em]">{title}</h2>
      <dl className="mt-2 divide-y divide-line border-b border-line">
        {items.map(([q, a]) => (
          <div key={q} className="py-4">
            <dt className="headline text-[18px]">{q}</dt>
            <dd className="mt-1 text-[14.5px] leading-relaxed text-muted">{a}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
