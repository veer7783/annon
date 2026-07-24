"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import {
  Shield,
  Zap,
  EyeOff,
  Flag,
  Ban,
  MessageSquare,
  ChevronDown,
} from "lucide-react";
import { useState } from "react";
import { SiteShell, Section } from "@/components/layout/SiteShell";

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
};

const faqs = [
  {
    q: "Do I need an account?",
    a: "No. You get a temporary anonymous session instantly — no email or phone required.",
  },
  {
    q: "Is chat really anonymous?",
    a: "We never show your name or profile. Country is approximate only. IPs are hashed for safety, not displayed.",
  },
  {
    q: "Is video chat available?",
    a: "Text chat is live now. Voice and video are coming in a later update.",
  },
  {
    q: "How do I report someone?",
    a: "Use Report in the chat sidebar. Repeat offenders are auto-banned.",
  },
];

export function LandingPage() {
  return (
    <SiteShell>
      <Hero />
      <HowItWorks />
      <Safety />
      <Faq />
    </SiteShell>
  );
}

function Hero() {
  return (
    <div className="relative overflow-hidden">
      <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-28 sm:pb-28">
        <motion.div
          {...fadeUp}
          transition={{ duration: 0.5 }}
          className="max-w-3xl"
        >
          <p className="mb-4 text-sm font-medium tracking-wide text-accent">
            AnonConnect
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl sm:leading-[1.05]">
            Talk to strangers.
            <br />
            <span className="text-muted">Stay anonymous.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            Meet people around the world instantly. No sign-up required.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/chat" className="btn-primary">
              Start Chat
            </Link>
            <a href="#how" className="btn-ghost">
              Learn More
            </a>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.55 }}
          className="mt-14 glass rounded-3xl p-4 sm:p-6"
        >
          <div className="flex items-center gap-2 border-b border-border pb-4 text-sm text-muted">
            <span className="h-2 w-2 rounded-full bg-success animate-pulse" />
            Live preview · Text chat
          </div>
          <div className="space-y-3 pt-4">
            <Bubble side="left">Hey — what are you into?</Bubble>
            <Bubble side="right">Coding & indie games. You?</Bubble>
            <Bubble side="left">Same. Just shipped a side project 🚀</Bubble>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function Bubble({
  children,
  side,
}: {
  children: React.ReactNode;
  side: "left" | "right";
}) {
  return (
    <div
      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
        side === "right"
          ? "ml-auto bg-accent text-white"
          : "bg-white/5 text-fg"
      }`}
    >
      {children}
    </div>
  );
}

function HowItWorks() {
  const steps = [
    {
      icon: Zap,
      title: "Click Start",
      desc: "Open chat and pick text mode. Voice & video come later.",
    },
    {
      icon: MessageSquare,
      title: "Add interests",
      desc: "Optional tags help match you with people who share hobbies.",
    },
    {
      icon: EyeOff,
      title: "Chat anonymously",
      desc: "Talk freely. Disconnect or find someone new anytime.",
    },
  ];

  return (
    <Section
      id="how"
      title="How it works"
      subtitle="Three steps. Zero accounts. Instant connection."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {steps.map((s, i) => (
          <motion.div
            key={s.title}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="rounded-2xl border border-border bg-bg-elevated/60 p-5"
          >
            <s.icon className="h-5 w-5 text-accent" />
            <h3 className="mt-4 font-medium">{s.title}</h3>
            <p className="mt-2 text-sm text-muted">{s.desc}</p>
          </motion.div>
        ))}
      </div>
    </Section>
  );
}

function Safety() {
  const items = [
    { icon: Shield, title: "Profanity & spam filters", desc: "Messages are sanitized and rate-limited." },
    { icon: Flag, title: "One-tap reporting", desc: "Flag bad behavior — we review and auto-ban repeats." },
    { icon: Ban, title: "Block & skip", desc: "End any chat instantly and find a new stranger." },
  ];

  return (
    <Section
      id="safety"
      title="Built for safety"
      subtitle="Anonymity shouldn’t mean zero accountability."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {items.map((item) => (
          <div
            key={item.title}
            className="rounded-2xl border border-border p-5"
          >
            <item.icon className="h-5 w-5 text-accent" />
            <h3 className="mt-4 font-medium">{item.title}</h3>
            <p className="mt-2 text-sm text-muted">{item.desc}</p>
          </div>
        ))}
      </div>
      <Link href="/safety" className="mt-6 inline-block text-sm text-accent hover:underline">
        Read our safety guidelines →
      </Link>
    </Section>
  );
}

function Faq() {
  return (
    <Section title="FAQs" subtitle="Quick answers before you jump in.">
      <div className="mx-auto max-w-2xl space-y-2">
        {faqs.map((f) => (
          <FaqItem key={f.q} q={f.q} a={f.a} />
        ))}
      </div>
    </Section>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-border">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="font-medium">{q}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && <p className="border-t border-border px-4 py-3 text-sm text-muted">{a}</p>}
    </div>
  );
}
