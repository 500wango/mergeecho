import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getUsageStatus } from "@/lib/billing";
import { isStripeLiveMode } from "@/lib/stripe";
import { getCapacity, getPlanEntitlements } from "@/lib/entitlements";
import BillingActions from "@/components/BillingActions";
import Link from "next/link";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ workspace?: string }>;
}) {
  const session = await auth();
  if (!session?.user) return <div>Please login.</div>;

  const workspaces = await prisma.workspace.findMany({
    where: { ownerId: session.user.id },
    include: {
      subscription: true,
      _count: { select: { projects: true, members: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  const { workspace: requestedWorkspaceId } = await searchParams;
  const workspace = workspaces.find((item) => item.id === requestedWorkspaceId) || workspaces[0];

  const sub = workspace?.subscription;
  const usage = sub ? getUsageStatus(sub) : null;
  const entitlements = getPlanEntitlements(sub?.plan);
  const projectCapacity = workspace ? getCapacity(workspace._count.projects, entitlements.projectLimit) : null;
  const memberCapacity = workspace ? getCapacity(workspace._count.members, entitlements.memberLimit) : null;

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="max-w-2xl mx-auto p-8">
      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-semibold">Billing</h1>
        {isStripeLiveMode() ? (
          <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400">LIVE</span>
        ) : (
          <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-400">TEST MODE</span>
        )}
      </div>

      {!workspace && <p className="mt-6 text-sm text-white/60">Create a workspace before managing billing.</p>}

      {workspaces.length > 1 && (
        <nav aria-label="Workspace billing" className="mt-6 flex flex-wrap gap-2">
          {workspaces.map((item) => (
            <Link
              key={item.id}
              href={`/dashboard/billing?workspace=${item.id}`}
              className={`rounded-lg border px-3 py-2 text-xs ${item.id === workspace?.id ? "border-white bg-white text-black" : "border-white/20 hover:bg-white/5"}`}
            >
              {item.name}
            </Link>
          ))}
        </nav>
      )}

      {workspace && <div className="mt-8 p-6 bg-zinc-900 rounded-2xl border border-white/10">
        <div className="flex justify-between">
          <div>
            <div className="text-sm text-white/50">Current Plan</div>
            <div className="text-2xl font-semibold">{sub?.plan || "FREE"}</div>
            <div className="mt-1 text-xs text-white/50">Status: {sub?.status || "active"}</div>
          </div>
          <BillingActions hasStripeCustomer={Boolean(sub?.stripeCustomerId)} workspaceId={workspace.id} />
        </div>

        {usage && (
          <div className="mt-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <span>AI generations used: {usage.used} / {usage.limit}</span>
              <span className={usage.level === "exhausted" ? "text-red-300" : usage.level === "warning" ? "text-amber-300" : "text-emerald-300"}>
                {usage.remaining} remaining
              </span>
            </div>
            <div className="w-full bg-white/10 h-2 mt-1 rounded">
              <div className={usage.level === "exhausted" ? "bg-red-400 h-2 rounded" : usage.level === "warning" ? "bg-amber-400 h-2 rounded" : "bg-emerald-400 h-2 rounded"} style={{ width: `${usage.percentage}%` }}></div>
            </div>
            <p className="mt-2 text-xs text-white/50">Usage resets on {usage.resetsAt.toLocaleDateString()}.</p>
            {usage.level === "warning" && <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-200">You are close to your monthly AI generation limit. Upgrade before automation pauses.</p>}
            {usage.level === "exhausted" && <p className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-200">Your AI generation limit is reached. It will reset next cycle, or you can upgrade now.</p>}
          </div>
        )}

        {workspace && projectCapacity && memberCapacity && (
          <div className="mt-6 grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-2">
            <div>
              <div className="text-xs text-white/50">Projects</div>
              <div className="mt-1 text-sm text-white/85">{projectCapacity.used} / {projectCapacity.limit} in use</div>
            </div>
            <div>
              <div className="text-xs text-white/50">Team seats</div>
              <div className="mt-1 text-sm text-white/85">{memberCapacity.used} / {memberCapacity.limit} in use</div>
            </div>
            <div>
              <div className="text-xs text-white/50">Evidence</div>
              <div className="mt-1 text-sm capitalize text-white/85">{entitlements.evidenceLevel} evidence</div>
            </div>
            <div>
              <div className="text-xs text-white/50">Distribution</div>
              <div className="mt-1 text-sm text-white/85">{entitlements.hasRss ? "Public changelog and RSS" : "Public changelog with watermark"}</div>
            </div>
          </div>
        )}
      </div>}

      {workspace && <div className="mt-6 text-xs text-white/50">
        Checkout and subscription changes are managed through Stripe. Stripe webhooks keep the displayed plan and AI allowance in sync.
      </div>
      }
      </div>
    </div>
  );
}
