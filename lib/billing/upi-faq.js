import { TRIAL_DAYS } from './trial.js';

/** Paying in rupees in India (Cashfree), when it is open (null when it is off). */
export function upiFaq(keys) {
  if (!keys.includes('monthly') && !keys.includes('yearly')) return null;
  return [
    'Can I pay in rupees?',
    `Yes, in India: ₹99 for a month or ₹999 for a year, paid ahead through Cashfree Payments by UPI, card, net banking or wallet. A first subscription gets ${TRIAL_DAYS} extra days. Nothing is taken by itself: you get a reminder before your time ends, and paying again early adds the new month or year after it.`,
  ];
}
