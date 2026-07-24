import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";

export const metadata: Metadata = {
  title: "Safety",
  description: "Safety guidelines for AnonConnect users.",
};

export default function SafetyPage() {
  return (
    <SiteShell>
      <article className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Safety guidelines</h1>
        <p className="mt-4 text-muted">
          Stay anonymous — but stay respectful. Breaking these rules can result in an IP ban.
        </p>
        <ul className="mt-8 space-y-4 text-muted">
          <li>
            <strong className="text-fg">No harassment or threats.</strong> Report and leave
            if someone crosses the line.
          </li>
          <li>
            <strong className="text-fg">No spam or scams.</strong> Do not share phishing
            links or flood the chat.
          </li>
          <li>
            <strong className="text-fg">Protect personal info.</strong> Never share your
            full name, address, phone, or financial details.
          </li>
          <li>
            <strong className="text-fg">Minors.</strong> AnonConnect is for users 18+. Do
            not engage with anyone you believe is underage.
          </li>
          <li>
            <strong className="text-fg">Use Block / Skip.</strong> You can leave any chat
            instantly — you never owe a stranger a conversation.
          </li>
        </ul>
      </article>
    </SiteShell>
  );
}
