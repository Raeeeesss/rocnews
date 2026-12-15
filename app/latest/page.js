import { permanentRedirect } from 'next/navigation';

/** There is no separate Latest page: the newest news is on Home (owner's call, 16 Dec 2026). */
export default function Page() {
  permanentRedirect('/');
}
