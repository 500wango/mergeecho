export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white" aria-label="Loading dashboard" role="status">
      <div className="h-16 border-b border-white/10 bg-zinc-950" />
      <main className="max-w-7xl mx-auto px-6 py-10 animate-pulse">
        <div className="h-8 w-44 rounded bg-white/10" />
        <div className="mt-3 h-4 w-72 max-w-full rounded bg-white/10" />
        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          <div className="h-80 rounded-2xl bg-zinc-900 lg:col-span-5" />
          <div className="space-y-3 lg:col-span-7">
            <div className="h-5 w-36 rounded bg-white/10" />
            <div className="h-24 rounded-2xl bg-zinc-900" />
            <div className="h-24 rounded-2xl bg-zinc-900" />
          </div>
        </div>
      </main>
    </div>
  );
}
