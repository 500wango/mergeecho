"use client";

import { FormEvent, useState } from "react";

export type ChangelogSubscribeLabels = {
  emailLabel: string;
  emailPlaceholder: string;
  subscribing: string;
  emailMeUpdates: string;
  subscribeSuccess: string;
  subscribeFailed: string;
};

export default function ChangelogSubscribeForm({
  slug,
  labels,
}: {
  slug: string;
  labels: ChangelogSubscribeLabels;
}) {
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");
    setMessage("");
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch(`/api/changelog/${slug}/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || labels.subscribeFailed);
      event.currentTarget.reset();
      setStatus("success");
      setMessage(labels.subscribeSuccess);
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : labels.subscribeFailed);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-4 max-w-md">
      <label htmlFor="changelog-email" className="sr-only">{labels.emailLabel}</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="changelog-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={320}
          placeholder={labels.emailPlaceholder}
          className="min-w-0 flex-1 rounded-lg border border-white/20 bg-zinc-900 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-violet-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={status === "submitting"}
          className="whitespace-nowrap rounded-lg bg-white px-5 py-2.5 text-sm font-medium text-zinc-950 hover:bg-zinc-200 disabled:cursor-wait disabled:opacity-60"
        >
          {status === "submitting" ? labels.subscribing : labels.emailMeUpdates}
        </button>
      </div>
      {message && (
        <p role={status === "error" ? "alert" : "status"} className={`mt-2 text-sm ${status === "error" ? "text-red-300" : "text-emerald-300"}`}>
          {message}
        </p>
      )}
    </form>
  );
}
