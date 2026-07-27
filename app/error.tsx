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
    eyebrow: "Temporary problem",
    title: "We couldn't load this page",
    body: "Please try again. If this keeps happening, return home and try the action once more.",
    reference: "Reference:",
    tryAgain: "Try again",
    goHome: "Go home",
  },
  zh: {
    eyebrow: "临时问题",
    title: "无法加载此页面",
    body: "请重试。如果问题持续出现，请返回首页后再试一次。",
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

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const locale = useSyncExternalStore(
    () => () => {},
    readLocaleFromCookie,
    () => defaultLocale,
  );

  useEffect(() => {
    // Keep diagnostic details in browser/server logs without exposing an error message to visitors.
    console.error(error);
  }, [error]);

  const t = messages[locale];

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950 px-6 text-white" data-testid="error-page">
      <div className="max-w-md text-center">
        <div className="text-xs uppercase tracking-[2px] text-amber-300">{t.eyebrow}</div>
        <h1 className="mt-3 text-4xl font-semibold tracking-tighter">{t.title}</h1>
        <p className="mt-4 text-white/60">{t.body}</p>
        {error.digest ? <p className="mt-3 font-mono text-xs text-white/35">{t.reference} {error.digest}</p> : null}
        <div className="mt-7 flex justify-center gap-3">
          <button onClick={() => reset()} className="rounded-xl bg-white px-5 py-2.5 text-sm font-medium text-black hover:bg-zinc-200">
            {t.tryAgain}
          </button>
          <Link href="/" className="rounded-xl border border-white/20 px-5 py-2.5 text-sm hover:bg-white/5">{t.goHome}</Link>
        </div>
      </div>
    </div>
  );
}
