import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";

export const metadata: Metadata = {
  title: "Privacy",
  description: "AnonConnect privacy policy.",
};

export default function PrivacyPage() {
  return (
    <SiteShell>
      <article className="mx-auto max-w-2xl px-4 py-16 sm:px-6 prose-invert">
        <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
        <p className="mt-4 text-sm text-muted">Last updated: July 24, 2026</p>
        <div className="mt-8 space-y-4 text-muted leading-relaxed">
          <p>
            AnonConnect is designed for anonymity. We do not require names, emails, or
            phone numbers for basic chat.
          </p>
          <h2 className="text-lg font-semibold text-fg">What we store</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>A random session ID in your browser (localStorage)</li>
            <li>Approximate country (when available from CDN headers)</li>
            <li>Hashed IP addresses for abuse prevention</li>
            <li>Chat messages and reports needed for moderation</li>
          </ul>
          <h2 className="text-lg font-semibold text-fg">What we don’t sell</h2>
          <p>We do not sell personal data. Session data is used to operate and secure the service.</p>
          <h2 className="text-lg font-semibold text-fg">Contact</h2>
          <p>For privacy requests, contact the site operator via your hosting account email.</p>
        </div>
      </article>
    </SiteShell>
  );
}
