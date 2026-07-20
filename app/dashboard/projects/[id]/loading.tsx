export default function Loading() {
  return (
    <div className="max-w-5xl mx-auto p-8 animate-pulse">
      <div className="h-8 bg-white/10 w-64 rounded mb-4"></div>
      <div className="h-4 bg-white/10 w-96 rounded mb-8"></div>
      <div className="grid md:grid-cols-2 gap-6">
        <div className="h-48 bg-zinc-900 rounded-2xl"></div>
        <div className="h-48 bg-zinc-900 rounded-2xl"></div>
      </div>
    </div>
  );
}
