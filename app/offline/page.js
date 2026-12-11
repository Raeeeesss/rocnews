import Icon from '@/components/ui/Icon';

export const metadata = { title: 'Offline', robots: { index: false } };

/** Precached by the service worker and shown when there is no connection. */
export default function OfflinePage() {
  return (
    <div className="container-read flex flex-col items-start gap-3 py-20">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-paper-2 text-muted">
        <Icon name="live" size={22} />
      </span>
      <h1 className="text-[26px] font-bold tracking-tight">You’re offline</h1>
      <p className="text-[15px] text-muted">RocNews needs a connection to show live news. Your alerts will arrive as soon as you’re back online.</p>
    </div>
  );
}
