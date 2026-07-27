'use client'

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  defaultLocale,
  isLocale,
  localeCookieName,
  type Locale,
} from "@/lib/i18n/config";

const messages: Record<Locale, {
  eyebrow: string
  title: string
  body: string
  reference: string
  tryAgain: string
  goHome: string
}> = {
  en: {
    eyebrow: "Workspace unavailable",
    title: "Your dashboard couldn't load",
    body: "No changes were made. Check your connection and try again.",
    reference: "Reference:",
    tryAgain: "Try again",
    goHome: "Go home",
  },
  zh: {
    eyebrow: "工作区不可用",
    title: "无法加载控制台",
    body: "未做任何更改。请检查网络连接后重试。",
    reference: "参考编号：",
    tryAgain: "重试",
    goHome: "返回首页",
  },
};

function readLocaleFromCookie(): Locale {
  if (typeof document === "undefined") return defaultLocale;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${localeCookieName}=`));
  const value = match?.split("=")[1];
  return isLocale(value) ? value : defaultLocale;
}

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const locale = useSyncExternalStore(
    () => () => {},
    readLocaleFromCookie,
    () => defaultLocale,
  );

  useEffect(() => {
    console.error(error);
  }, [error]);

  const t = messages[locale];

  return (
    <div className="min-h-screen bg-zinc-950 px-6 py-20 text-white">
      <div className="max-w-xl mx-auto rounded-3xl border border-white/10 bg-zinc-900 p-8">
        <div className="text-xs uppercase tracking-[2px] text-amber-300">{t.eyebrow}</div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tighter">{t.title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/60">{t.body}</p>
        {error.digest ? <p className="mt-3 font-mono text-xs text-white/35">{t.reference} {error.digest}</p> : null}
        <div className="mt-7 flex flex-wrap gap-3">
          <button onClick={() => reset()} className="rounded-xl bg-white px-5 py-2.5 text-sm font-medium text-black hover:bg-zinc-200">{t.tryAgain}</button>
          <Link href="/" className="rounded-xl border border-white/20 px-5 py-2.5 text-sm hover:bg-white/5">{t.goHome}</Link>
        </div>
      </div>
    </div>
  );
}
