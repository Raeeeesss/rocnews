import { authProvider } from '../env.js';

/**
 * Is "Continue with Google" switched on? Only when the Supabase project has
 * the Google provider enabled (Authentication → Sign In / Providers → Google),
 * read from Supabase's public settings and kept for 5 minutes. Off means no
 * button at all, never a button that does not work.
 */
export async function googleLoginEnabled() {
  if (authProvider() !== 'supabase' || process.env.GOOGLE_LOGIN === 'off') return false;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, next: { revalidate: 300 }, signal: AbortSignal.timeout(3000) });
    if (!res.ok) return false;
    return (await res.json())?.external?.google === true;
  } catch {
    return false;
  }
}
