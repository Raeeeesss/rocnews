'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { getSql, withUser } from '@/lib/db';
import { clientIp, rateLimit } from '@/lib/security/rate-limit';

const schema = z.object({
  kind: z.enum(['correction', 'opportunity_update', 'takedown', 'general', 'billing']),
  item_type: z.enum(['story', 'opportunity', 'discovery', 'other']).optional(),
  item_id: z.uuid().optional().or(z.literal('')),
  page_url: z.string().trim().max(500).optional(),
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().max(200).email('Enter a valid email or leave it blank.').optional().or(z.literal('')),
  message: z.string().trim().min(10, 'Please write at least 10 characters.').max(5000),
  website: z.string().max(0).optional(), // honeypot: must stay empty
});

/** Corrections, opportunity updates, takedown requests and general contact. */
export async function submitReport(_prev, formData) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (!(await rateLimit(`report:${await clientIp()}`, { windowSeconds: 3600, max: 8 }))) {
    return { ok: false, error: 'Too many submissions from this network. Please try again later.' };
  }
  const user = await getCurrentUser();
  const pageUrl = d.page_url && d.page_url.startsWith('/') ? d.page_url : null;
  const insert = (tx) => tx`
    insert into corrections_reports (kind, item_type, item_id, page_url, name, email, message, user_id)
    values (${d.kind}, ${d.item_type || null}, ${d.item_id || null}, ${pageUrl}, ${d.name || null}, ${d.email || null}, ${d.message}, ${user?.id ?? null})`;
  // Insert-only RLS: the submitter can never read reports back. Signed-out
  // visitors are written by the server itself, because the public database role
  // has no access at all (migration 0008): always without a user, status 'new'.
  if (user) await withUser(user.id, insert);
  else await getSql().begin(insert);
  return { ok: true, message: 'Thank you. An editor will review this; corrections are logged publicly on the affected page.' };
}
