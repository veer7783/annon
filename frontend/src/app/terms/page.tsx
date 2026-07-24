import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";

export const metadata: Metadata = {
  title: "Terms",
  description: "AnonConnect terms of use.",
};

export default function TermsPage() {
  return (
    <SiteShell>
      <article className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Terms of Use</h1>
        <p className="mt-4 text-sm text-muted">Last updated: July 24, 2026</p>
        <div className="mt-8 space-y-4 text-muted leading-relaxed">
          <p>
            By using AnonConnect you agree to follow our Safety guidelines and applicable
            laws. The service is provided “as is” without guarantees of availability or
            match quality.
          </p>
          <p>
            You must be at least 18 years old. We may suspend access for abuse, spam, or
            illegal activity. Chat content may be reviewed when reported.
          </p>
          <p>
            Voice and video features, when released, will have additional terms.
          </p>
        </div>
      </article>
    </SiteShell>
  );
}
