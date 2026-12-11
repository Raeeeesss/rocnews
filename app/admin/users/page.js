import { requireAdmin } from '@/lib/auth';
import { listUsers } from '@/lib/data/admin';
import { setUserRole } from '@/app/actions/admin';
import { formatDate } from '@/lib/format';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';

export const metadata = { title: 'Users' };

export default async function UsersPage({ searchParams }) {
  const actor = await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.trim().slice(0, 100) : null;
  const users = await listUsers({ q });
  return (
    <div className="space-y-4">
      <h1 className="text-[26px] font-extrabold tracking-tight">Users</h1>
      <form className="flex max-w-md gap-2" action="/admin/users">
        <input name="q" defaultValue={q || ''} placeholder="Search email or name" className="flex-1" />
        <button className="btn-secondary">Search</button>
      </form>
      <ul className="card divide-y divide-line">
        {users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-[13.5px]">
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{u.email}</div>
              <div className="text-[12px] text-muted">{u.display_name || '—'} · joined {formatDate(u.created_at)} · {u.bookmarks} bookmarks{u.onboarded ? '' : ' · not onboarded'}</div>
            </div>
            <ActionForm action={setUserRole.bind(null, u.id)} className="flex items-center gap-2">
              <select name="role" defaultValue={u.role} disabled={u.id === actor.id} aria-label={`Role for ${u.email}`}>
                <option value="reader">Reader</option>
                <option value="editor">Editor</option>
                <option value="admin">Admin</option>
              </select>
              {u.id !== actor.id && <SubmitButton className="btn-secondary !py-1">Set</SubmitButton>}
            </ActionForm>
          </li>
        ))}
      </ul>
    </div>
  );
}
