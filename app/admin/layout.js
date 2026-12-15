import Link from '@/components/ui/Link';
import { requireStaff } from '@/lib/auth';

export const metadata = { title: { default: 'Admin', template: '%s · Admin · RocNews' }, robots: { index: false, follow: false } };

const NAV = [
  ['/admin', 'Dashboard'],
  ['/admin/editorial', 'Editorial'],
  ['/admin/opportunities', 'Opportunities'],
  ['/admin/sources', 'Sources'],
  ['/admin/reports', 'Reports'],
  ['/admin/jobs', 'Jobs'],
  ['/admin/users', 'Users', true],
  ['/admin/audit', 'Audit log', true],
];

export default async function AdminLayout({ children }) {
  const user = await requireStaff(); // 404 for non-staff
  return (
    <div className="container-page py-6">
      <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-line pb-3">
        <span className="mr-2 rounded bg-ink px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-paper">Admin</span>
        {NAV.filter(([, , adminOnly]) => !adminOnly || user.role === 'admin').map(([href, label]) => (
          <Link key={href} href={href} className="rounded-full px-3 py-1 text-[13px] font-semibold text-ink-2 hover:bg-paper-2">
            {label}
          </Link>
        ))}
        <span className="ml-auto text-[12px] text-muted">{user.email} · {user.role}</span>
      </div>
      {children}
    </div>
  );
}
