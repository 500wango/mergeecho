export default function PublicChangelogLoading() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white" role="status" aria-label="Loading changelog">
      <main className="max-w-3xl mx-auto px-6 py-12 animate-pulse">
        <div className="h-4 w-28 rounded bg-white/10" />
        <div className="mt-6 h-10 w-72 max-w-full rounded bg-white/10" />
        <div className="mt-3 h-5 w-full max-w-xl rounded bg-white/10" />
        <section className="mt-12 space-y-10">
          <div className="space-y-3"><div className="h-7 w-56 rounded bg-white/10" /><div className="h-4 w-28 rounded bg-white/10" /><div className="h-4 w-full rounded bg-white/10" /><div className="h-4 w-4/5 rounded bg-white/10" /></div>
          <div className="space-y-3"><div className="h-7 w-48 rounded bg-white/10" /><div className="h-4 w-24 rounded bg-white/10" /><div className="h-4 w-11/12 rounded bg-white/10" /></div>
        </section>
      </main>
    </div>
  );
}
