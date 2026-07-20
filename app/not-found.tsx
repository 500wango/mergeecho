import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-white" data-testid="not-found-page">
      <div className="text-center">
        <h1 className="text-6xl font-semibold tracking-tighter" data-testid="not-found-heading">404</h1>
        <p className="mt-4 text-xl text-white/60" data-testid="not-found-message">Page not found</p>
        <Link href="/" className="mt-6 inline-block text-sm underline" data-testid="not-found-go-home">Go home</Link>
      </div>
    </div>
  );
}
