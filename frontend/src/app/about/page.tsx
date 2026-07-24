import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";

export const metadata: Metadata = {
  title: "About",
  description: "About AnonConnect — anonymous text chat for meeting people worldwide.",
};

export default function AboutPage() {
  return (
    <SiteShell>
      <article className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">About AnonConnect</h1>
        <p className="mt-4 text-muted leading-relaxed">
          AnonConnect is a modern anonymous chat platform inspired by the simplicity of
          classic stranger chat — rebuilt with stronger safety tools, a clean mobile-first
          UI, and text chat that works on shared hosting.
        </p>
        <p className="mt-4 text-muted leading-relaxed">
          Phase 1 focuses on fast, reliable text matching. Voice and video chat are planned
          for a later release when infrastructure allows.
        </p>
        <h2 className="mt-10 text-xl font-semibold">Our principles</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li>No account required for basic chat</li>
          <li>Anonymity by default</li>
          <li>Clear reporting and moderation</li>
          <li>Lightweight stack that stays fast on modest servers</li>
        </ul>
      </article>
    </SiteShell>
  );
}
