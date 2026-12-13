import AuthShell from '@/components/auth/AuthShell';
import AuthFinish from '@/components/auth/AuthFinish';

export const metadata = { title: 'Opening your link', robots: { index: false } };

/** Where Supabase email links that bring the session after "#" are finished (see AuthFinish). */
export default function AuthFinishPage() {
  return (
    <AuthShell title="Opening your link">
      <AuthFinish />
    </AuthShell>
  );
}
