import { TRIAL_DAYS } from './trial.js';

/** UPI in India (Cashfree), for the plans that are open (null when UPI is off). */
export function upiFaq(keys) {
  const monthly = keys.includes('monthly');
  const yearly = keys.includes('yearly');
  if (!monthly && !yearly) return null;
  const autopay = 'For the free trial, your UPI app asks you to approve AutoPay, which takes ₹1 and gives it back. Cancel AutoPay any time from Account → Billing or in your UPI app.';
  if (monthly && yearly) return ['Can I pay with UPI?', `Yes, in India: ₹99 a month by UPI AutoPay, or ₹999 a year in one UPI payment, through Cashfree Payments. ${autopay}`];
  if (monthly) return ['Can I pay with UPI?', `Yes, in India: ₹99 a month by UPI AutoPay, through Cashfree Payments. ${autopay}`];
  return [
    'Can I pay with UPI?',
    `Yes, in India: ₹999 a year in one UPI payment, through Cashfree Payments. A first subscription gets ${TRIAL_DAYS} extra days. Nothing renews by itself. Monthly payments by UPI AutoPay are not open yet; until then you can pay monthly by card.`,
  ];
}
