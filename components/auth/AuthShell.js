import { authProvider } from '@/lib/env';
import { formatDate } from '@/lib/format';
import { SCREENS, SCREENS_CAPTURED } from '@/lib/product-screens';
import { Screen } from '@/components/marketing/Frames';
import Icon from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Primitives';

const POINTS = [
  ['bolt', 'Tech news, checked and ranked', 'From official newsrooms and trusted publications, with how each story was verified.'],
  ['brief', 'The whole story, A to Z', 'What it is, how to get it, price, timeline and answers on one page.'],
  ['gift', 'Free credits and programmes', 'Open startup programmes with their deadlines, never shown as open once they close.'],
  ['bell', 'Alerts on your phone', 'Breaking news and matches for what you follow, the moment they land.'],
];

/** Right half of the sign-in pages on wide screens: what RocNews gives you, with a real story page. */
function WhyPanel() {
  return (
    <aside className="hidden bg-ink p-8 text-white lg:block xl:p-10" aria-label="Why RocNews">
      <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-red-soft">Why RocNews</div>
      <p className="mt-2 font-display text-[30px] font-black leading-[1.1] xl:text-[34px]">Know what matters. Before you miss it.</p>
      <ul className="mt-7 grid gap-5 xl:grid-cols-2">
        {POINTS.map(([icon, title, text]) => (
          <li key={title} className="flex gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center bg-red" aria-hidden>
              <Icon name={icon} size={18} />
            </span>
            <div>
              <div className="text-[15px] font-bold">{title}</div>
              <p className="mt-0.5 text-[13.5px] leading-relaxed text-white/75">{text}</p>
            </div>
          </li>
        ))}
      </ul>
      {SCREENS.story && (
        <figure className="mt-8">
          <div className="border border-white/25">
            <Screen shot={SCREENS.story} alt="A RocNews story page" />
          </div>
          <figcaption className="mt-2 text-[11.5px] text-white/55">A real RocNews story page, captured {formatDate(SCREENS_CAPTURED)}.</figcaption>
        </figure>
      )}
    </aside>
  );
}

export default function AuthShell({ title, subtitle, error, reason, children }) {
  return (
    <div className="container-page grid items-start gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] xl:gap-16">
      <div className="mx-auto w-full max-w-md lg:py-8">
        <h1 className="text-[26px] font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-[14.5px] text-muted">{subtitle}</p>}
        {error === 'link' && (
          <div className="mt-4">
            <Notice tone="error">That link is invalid or has expired. Request a new one.</Notice>
          </div>
        )}
        {error === 'device_limit' && (
          <div className="mt-4">
            <Notice tone="error">This account has reached its limit of 5 new devices in 30 days. Keep using the device you signed in on most recently, or try again later.</Notice>
          </div>
        )}
        {reason === 'device' && (
          <div className="mt-4">
            <Notice>You were signed out here because your account was used on another device. A RocNews subscription works on one device at a time. Signing in again moves it to this device.</Notice>
          </div>
        )}
        <div className="card mt-6 p-5 sm:p-6">{children}</div>
        {authProvider() !== 'supabase' && (
          <p className="mt-4 text-center text-[12px] text-muted">Local authentication mode (development / self-hosted). Email verification and password-reset emails are not available.</p>
        )}
      </div>
      <WhyPanel />
    </div>
  );
}
