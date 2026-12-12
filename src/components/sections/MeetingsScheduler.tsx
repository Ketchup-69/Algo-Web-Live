"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import NextLink from "next/link";
import { cn } from "@/lib/cn";
import { routes, site } from "@/content/site";
import { Button } from "@/components/ui/Button";

const copy = site.bookDemo;
type Phase = "ask" | "loading" | "ready" | "failed" | "none";

/** How long to wait for the calendar before showing the address instead. */
const GIVE_UP_MS = 12000;

const embedSrc = (url: string) => `${url}${url.includes("?") ? "&" : "?"}embed=true`;

/**
 * The CRM's meetings scheduler, drawn in place on /book-a-demo so a visitor
 * picks a slot and books it there and then.
 *
 * Its embed script is added only on this page, after the page has loaded,
 * so no other page carries third-party code for it. With no scheduler
 * address set at build time, or if it does not draw in time, the sales
 * address takes its place. With `askFirst` on, it asks before loading.
 */
export function MeetingsScheduler({ label, className }: { label: string; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>(copy.url ? (copy.askFirst ? "ask" : "loading") : "none");

  const load = useCallback(() => {
    const container = host.current;
    if (!container) return;
    setPhase("loading");
    container.replaceChildren();
    const frame = document.createElement("div");
    frame.className = "meetings-iframe-container";
    frame.dataset.src = embedSrc(copy.url);
    container.appendChild(frame);

    let settled = false;
    const settle = (next: Phase) => {
      if (settled) return;
      settled = true;
      watch.disconnect();
      window.clearTimeout(timer);
      setPhase(next);
    };
    const watch = new MutationObserver(() => {
      if (container.querySelector("iframe")) settle("ready");
    });
    watch.observe(container, { childList: true, subtree: true });
    const timer = window.setTimeout(() => settle("failed"), GIVE_UP_MS);

    // Added fresh each time, so it scans for the new container.
    document.querySelectorAll(`script[src="${copy.scriptSrc}"]`).forEach((old) => old.remove());
    const script = document.createElement("script");
    script.src = copy.scriptSrc;
    script.async = true;
    script.onerror = () => settle("failed");
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    if (copy.url && !copy.askFirst) load();
  }, [load]);

  return (
    <section
      aria-label={label}
      className={cn(
        "relative overflow-hidden rounded-card border border-border bg-surface shadow-(--shadow-overlay)",
        "min-h-[40rem] lg:min-h-[46rem]",
        className,
      )}
    >
      {phase === "loading" ? (
        <p role="status" className="absolute inset-x-0 top-10 text-center text-sm text-fg-muted">
          {copy.loading}
        </p>
      ) : null}
      {phase === "ask" ? (
        <div className="flex min-h-[40rem] flex-col items-center justify-center gap-5 px-8 py-14 text-center">
          <p className="max-w-[46ch] text-base text-fg-muted">
            {copy.consent.body}{" "}
            <NextLink href={routes.privacy} className="text-fg underline underline-offset-4">
              {copy.consent.privacyLabel}
            </NextLink>
          </p>
          <Button onClick={load}>{copy.consent.accept}</Button>
        </div>
      ) : null}
      {phase === "none" || phase === "failed" ? (
        <div className="flex min-h-[40rem] items-center justify-center px-8 py-14 text-center">
          <p className="max-w-[46ch] text-base text-fg-muted">
            {copy.fallback.lead}{" "}
            <a href={`mailto:${site.email.sales}`} className="font-semibold text-fg underline underline-offset-4">
              {site.email.sales}
            </a>{" "}
            {copy.fallback.after}
          </p>
        </div>
      ) : null}
      <div
        ref={host}
        className={cn("book-demo-frame h-full", phase === "ready" || phase === "loading" ? "block" : "hidden")}
      />
    </section>
  );
}
