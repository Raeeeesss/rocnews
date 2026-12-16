import { TRIAL_DAYS } from './trial.js';

/** Paying in rupees in India (Cashfree), for the plans that are open (null when it is off). */
export function upiFaq(keys) {
  const monthly = keys.includes('monthly');
  const yearly = keys.includes('yearly');
  if (!monthly && !yearly) return null;
  const q = 'Can I pay in rupees?';
  const how = 'through Cashfree Payments, by UPI or the other ways shown on its page';
  const autopay = 'For the free trial you approve AutoPay (UPI, card or bank), which may take ₹1 and give it back. Cancel AutoPay any time from Account → Billing.';
  if (monthly && yearly) return [q, `Yes, in India: ₹99 a month by AutoPay, or ₹999 a year in one payment, ${how}. ${autopay}`];
  if (monthly) return [q, `Yes, in India: ₹99 a month by AutoPay, ${how}. ${autopay}`];
  return [
    q,
    `Yes, in India: ₹999 a year in one payment, ${how}. A first subscription gets ${TRIAL_DAYS} extra days. Nothing renews by itself. Paying monthly in rupees (AutoPay) is not open yet.`,
  ];
}
