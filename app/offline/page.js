export const metadata = { title: 'Offline', robots: { index: false } };

/** Precached by the service worker and shown when there is no connection. */
export default function OfflinePage() {
  return (
    <div className="container-read flex min-h-[60vh] flex-col items-center justify-center gap-3 py-20 text-center">
      <div className="kicker">No connection</div>
      <h1 className="headline text-[32px]">You’re offline</h1>
      <p className="text-[15px] text-muted">RocNews needs a connection to show live news. Your alerts will arrive as soon as you’re back online.</p>
    </div>
  );
}
