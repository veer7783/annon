"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import clsx from "clsx";
import { ThemeToggle } from "@/components/theme/ThemeProvider";

const links = [
  { href: "/#how", label: "How it works" },
  { href: "/safety", label: "Safety" },
  { href: "/about", label: "About" },
];

export function Navbar() {
  const pathname = usePathname();
  const hideCta = pathname?.startsWith("/chat");

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 glass">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-3 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2 font-semibold tracking-tight">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent">
            <MessageCircle className="h-4 w-4" />
          </span>
          <span className="truncate">AnonConnect</span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm text-muted md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-fg transition-colors">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          {!hideCta && (
            <Link href="/chat" className="btn-primary text-sm !py-2 !px-3 sm:!px-4">
              Start Chat
            </Link>
          )}
          {hideCta && (
            <Link href="/" className="text-sm text-muted hover:text-fg">
              Home
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border mt-24">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-semibold">AnonConnect</p>
          <p className="mt-1 text-sm text-muted">
            Anonymous chat. Stay kind. Stay safe.
          </p>
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-muted">
          <Link href="/privacy" className="hover:text-fg">Privacy</Link>
          <Link href="/terms" className="hover:text-fg">Terms</Link>
          <Link href="/safety" className="hover:text-fg">Safety</Link>
          <Link href="/about" className="hover:text-fg">About</Link>
        </div>
      </div>
    </footer>
  );
}

export function Section({
  id,
  title,
  subtitle,
  children,
}: {
  id?: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <div className="mb-10 max-w-2xl">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-3 text-muted">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

export function cn(...args: Parameters<typeof clsx>) {
  return clsx(...args);
}
