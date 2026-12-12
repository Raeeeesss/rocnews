import { sourceHealth } from '@/lib/data/admin';
import { requireStaff } from '@/lib/auth';
import { syncBuiltInSources, updateSource } from '@/app/actions/admin';
import { timeAgo } from '@/lib/format';
import { ActionForm, SubmitButton } from '@/components/ui/Forms';
import FetchNowButton from '@/components/admin/FetchNowButton';

export const metadata = { title: 'Sources' };

export default async function AdminSources() {
  const user = await requireStaff(); // checked here too: a layout does not stop a page from rendering
  const sources = await sourceHealth();
  return (
    <div className="space-y-4">
      <h1 className="text-[26px] font-extrabold tracking-tight">Sources <span className="text-muted">{sources.length}</span></h1>
      <p className="text-[13.5px] text-muted">Tier controls credibility and auto-publication (tier 4 stays in draft). Failing sources back off exponentially (up to 24 h). Changes are audit-logged.</p>
      {user.role === 'admin' && (
        <ActionForm action={syncBuiltInSources} className="card flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[13.5px]">
          <p className="min-w-0 flex-1 text-ink-2">
            <strong>Built-in sources.</strong> Adds every source in RocNews&apos;s registry that is missing here (new feeds and official YouTube channels) and refreshes the others. Nothing is deleted.
          </p>
          <SubmitButton className="btn-secondary">Add built-in sources</SubmitButton>
        </ActionForm>
      )}
      <div className="space-y-2">
        {sources.map((s) => (
          <details key={s.id} className={`card ${s.consecutive_failures > 0 && s.is_active ? 'border-amber/50' : ''}`}>
            <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-[13.5px]">
              <span className={`h-2 w-2 rounded-full ${!s.is_active ? 'bg-line-2' : s.consecutive_failures ? 'bg-amber' : 'bg-green-2'}`} aria-hidden />
              <span className="min-w-48 font-semibold">{s.name}</span>
              <span className="text-muted">T{s.tier} · {s.kind} · {s.default_category} · {s.region}{s.region_scope === 'mixed' ? ' (mixed)' : ''}</span>
              <span className="text-muted">{s.items_24h} items/24h</span>
              <span className="text-muted">{s.last_success_at ? `ok ${timeAgo(s.last_success_at)}` : 'never succeeded'}</span>
              {s.consecutive_failures > 0 && <span className="font-semibold text-amber">{s.consecutive_failures} failures</span>}
            </summary>
            <div className="grid gap-4 border-t border-line px-4 py-4 md:grid-cols-[1fr_320px]">
              <div className="space-y-1 text-[13px] text-ink-2">
                <div><span className="text-muted">Feed:</span> <span className="break-all">{s.feed_url || '—'}</span></div>
                <div><span className="text-muted">Interval:</span> {s.fetch_interval_minutes} min · next {s.next_fetch_at ? timeAgo(s.next_fetch_at) : '—'} · avg {s.avg_ms ?? '—'} ms</div>
                {s.last_error && <div className="text-red"><span className="text-muted">Last error:</span> {s.last_error}</div>}
                {s.notes && <div><span className="text-muted">Notes:</span> {s.notes}</div>}
                <FetchNowButton sourceId={s.id} />
              </div>
              <ActionForm action={updateSource.bind(null, s.id)} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">Tier
                    <select name="tier" defaultValue={s.tier}>{[1, 2, 3, 4].map((t) => <option key={t} value={t}>{t}</option>)}</select>
                  </label>
                  <label className="flex flex-col gap-1">Interval (min)
                    <input name="interval" type="number" min={5} max={1440} defaultValue={s.fetch_interval_minutes} />
                  </label>
                </div>
                <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={s.is_active} /> Active</label>
                <SubmitButton className="btn-secondary">Save</SubmitButton>
              </ActionForm>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
