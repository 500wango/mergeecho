import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/admin";
import WaitlistCsvExport from "@/components/WaitlistCsvExport";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

export const metadata = {
  title: "Waitlist Insights | MergeEcho",
};

export default async function WaitlistAdminPage({ 
  searchParams 
}: { 
  searchParams: Promise<{ q?: string }> 
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  if (!isAdminEmail(session.user.email)) notFound();

  const { q = "" } = await searchParams;

  const [total, byPlan, recent] = await Promise.all([
    prisma.waitlist.count(),
    prisma.waitlist.groupBy({
      by: ["interestedPlan"],
      _count: { interestedPlan: true },
      orderBy: { _count: { interestedPlan: "desc" } },
    }),
    prisma.waitlist.findMany({
      where: q ? {
        OR: [
          { email: { contains: q, mode: 'insensitive' as const } },
          { name: { contains: q, mode: 'insensitive' as const } },
          { company: { contains: q, mode: 'insensitive' as const } },
          { notes: { contains: q, mode: 'insensitive' as const } },
        ]
      } : undefined,
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const planOrder = ["pro", "team", "starter", "free"];
  const sortedByPlan = [...byPlan].sort((a, b) => {
    const ai = planOrder.indexOf(a.interestedPlan || "");
    const bi = planOrder.indexOf(b.interestedPlan || "");
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  const formatDate = (d: Date) =>
    new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <Link href="/" className="text-sm text-white/50 hover:text-white">← Back to site</Link>
            <h1 className="text-4xl font-semibold tracking-tight mt-2">Waitlist Insights</h1>
            <p className="text-white/60 mt-1">Internal data for demand validation. {total} total signups.</p>
          </div>
          <a
            href="/dashboard"
            className="text-sm px-4 py-2 rounded-lg border border-white/20 hover:bg-white/5"
          >
            Go to Dashboard
          </a>
        </div>

        {/* Summary Cards */}
        <div className="grid md:grid-cols-5 gap-4 mb-10">
          <div className="rounded-2xl border border-white/10 bg-zinc-900 p-6">
            <div className="text-xs text-white/50 tracking-widest">TOTAL</div>
            <div className="mt-2 text-5xl font-semibold tabular-nums">{total}</div>
            <div className="text-emerald-400 text-sm mt-1">people waiting</div>
          </div>

          {sortedByPlan.map((item) => {
            const plan = item.interestedPlan || "unspecified";
            const count = item._count.interestedPlan;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;

            return (
              <div key={plan} className="rounded-2xl border border-white/10 bg-zinc-900 p-6">
                <div className="flex items-baseline justify-between">
                  <div className="uppercase text-xs tracking-[1.5px] text-white/50">{plan}</div>
                  <div className="text-emerald-400 text-sm font-medium">{pct}%</div>
                </div>
                <div className="mt-3 text-4xl font-semibold tabular-nums">{count}</div>
                <div className="text-xs text-white/50 mt-1">interested in {plan} plan</div>
              </div>
            );
          })}

          {sortedByPlan.length === 0 && (
            <div className="col-span-4 text-white/50 text-sm">No signups yet.</div>
          )}
        </div>

        {/* Recent Signups */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Recent signups (latest {recent.length}{q ? ` filtered by "${q}"` : ''})</h2>
          <div className="flex gap-2 items-center">
            <form className="flex">
              <input 
                type="text" 
                name="q" 
                defaultValue={q}
                placeholder="Search email, name..."
                className="rounded-lg border border-white/15 bg-black px-3 py-1.5 text-sm w-64 focus:border-white/40"
              />
              <button type="submit" className="ml-1 px-3 rounded bg-white/10 text-sm">Search</button>
            </form>
            <WaitlistCsvExport rows={recent.map((entry) => ({ ...entry, createdAt: entry.createdAt.toISOString() }))} />
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900 overflow-hidden">
          {recent.length === 0 ? (
            <div className="p-12 text-center text-white/60">
              No signups match your search. 
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-white/50">
                  <th className="py-3 px-6 font-normal">Email</th>
                  <th className="py-3 px-4 font-normal">Name</th>
                  <th className="py-3 px-4 font-normal">Company</th>
                  <th className="py-3 px-4 font-normal">Plan</th>
                  <th className="py-3 px-4 font-normal hidden md:table-cell">Notes</th>
                  <th className="py-3 px-4 font-normal">Source</th>
                  <th className="py-3 px-6 font-normal text-right">Signed up</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {recent.map((entry) => (
                  <tr key={entry.id} className="hover:bg-white/5">
                    <td className="py-3 px-6 font-mono text-xs text-white/90">{entry.email}</td>
                    <td className="py-3 px-4 text-white/80">{entry.name || "—"}</td>
                    <td className="py-3 px-4 text-white/80">{entry.company || "—"}</td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2 py-0.5 rounded bg-white/10 text-xs">
                        {entry.interestedPlan || "unspecified"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-white/70 max-w-[280px] truncate hidden md:table-cell">
                      {entry.notes || "—"}
                    </td>
                    <td className="py-3 px-4 text-xs text-white/50">{entry.source || "—"}</td>
                    <td className="py-3 px-6 text-right text-white/50 tabular-nums text-xs">
                      {formatDate(entry.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <p className="mt-6 text-xs text-white/40">
          This page is for internal use only. Data helps validate demand before launch.
          Total signups: <strong className="text-white/70">{total}</strong>
        </p>
      </div>
    </div>
  );
}
