"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, MessageSquare, Mic, Video } from "lucide-react";
import Link from "next/link";
import ReCAPTCHA from "react-google-recaptcha";
import { ChatSocketProvider, useChatActions } from "@/components/chat/ChatSocketProvider";
import { ChatRoom } from "@/components/chat/ChatRoom";
import { INTEREST_OPTIONS, useChatStore } from "@/store/chatStore";
import { fetchAppConfig } from "@/services/api";
import { formatPlace } from "@/lib/country";
import { ThemeToggle, useTheme } from "@/components/theme/ThemeProvider";

export function ChatApp() {
  return (
    <ChatSocketProvider>
      <ChatAppInner />
    </ChatSocketProvider>
  );
}

function ChatAppInner() {
  const phase = useChatStore((s) => s.phase);
  const inChatShell =
    phase === "searching" || phase === "chatting" || phase === "disconnected";

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      {!inChatShell && (
        <header className="flex h-14 items-center justify-between gap-2 border-b border-border px-3 sm:px-4">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 text-sm text-muted hover:text-fg"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="truncate font-semibold text-fg">AnonConnect</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <OnlineBadge />
          </div>
        </header>
      )}

      <div className="flex flex-1 flex-col">
        <AnimatePresence mode="wait">
          {(phase === "idle" || phase === "setup") && (
            <motion.div
              key="setup"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="flex flex-1"
            >
              <SetupPanel />
            </motion.div>
          )}
          {inChatShell && (
            <motion.div
              key="chat-shell"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex min-h-0 flex-1 flex-col"
            >
              {/* Header: brand + theme + online (once). Menu lives only in footer. */}
              <div className="flex h-12 items-center justify-between gap-2 border-b border-border px-3 sm:h-14 sm:px-6">
                <Link
                  href="/"
                  className="shrink-0 font-semibold tracking-tight text-fg"
                >
                  AnonConnect
                </Link>
                <p className="hidden text-sm text-muted sm:block">
                  Talk to strangers
                </p>
                <div className="flex items-center gap-2">
                  <ThemeToggle />
                  <OnlineBadge />
                </div>
              </div>
              <ChatRoom />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function OnlineBadge() {
  const usersOnline = useChatStore((s) => s.usersOnline);
  return (
    <div className="flex items-center gap-1.5 rounded-full border border-border px-2 py-1 text-[11px] text-muted sm:gap-2 sm:px-3 sm:text-xs">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
      <span className="tabular-nums">{usersOnline}</span>
      <span className="hidden min-[400px]:inline">online</span>
    </div>
  );
}

function SetupPanel() {
  const { joinQueue } = useChatActions();
  const { theme } = useTheme();
  const mode = useChatStore((s) => s.mode);
  const interests = useChatStore((s) => s.interests);
  const displayName = useChatStore((s) => s.displayName);
  const country = useChatStore((s) => s.country);
  const countryName = useChatStore((s) => s.countryName);
  const setMode = useChatStore((s) => s.setMode);
  const setInterests = useChatStore((s) => s.setInterests);
  const setDisplayName = useChatStore((s) => s.setDisplayName);
  const setPhase = useChatStore((s) => s.setPhase);
  const setError = useChatStore((s) => s.setError);
  const phase = useChatStore((s) => s.phase);
  const error = useChatStore((s) => s.error);
  const [customInterest, setCustomInterest] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [siteKey, setSiteKey] = useState<string | null>(null);
  const [captchaRequired, setCaptchaRequired] = useState(false);
  const captchaRef = useRef<ReCAPTCHA>(null);

  const place = formatPlace(country, countryName);

  useEffect(() => {
    if (phase === "idle") setPhase("setup");
  }, [phase, setPhase]);

  useEffect(() => {
    void fetchAppConfig().then((cfg) => {
      setCaptchaRequired(cfg.recaptchaEnabled);
      setSiteKey(cfg.recaptchaSiteKey);
    });
  }, []);

  const presetIds = new Set(INTEREST_OPTIONS.map((o) => o.id as string));
  const customSelected = interests.filter((i) => !presetIds.has(i));

  const toggleInterest = (id: string) => {
    if (interests.includes(id)) {
      setInterests(interests.filter((x) => x !== id));
    } else if (interests.length < 3) {
      setInterests([...interests, id]);
    }
  };

  const addCustomInterest = () => {
    const value = customInterest
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s+-]/gi, "")
      .replace(/\s+/g, " ")
      .slice(0, 24);
    if (!value) return;
    if (interests.includes(value)) {
      setCustomInterest("");
      return;
    }
    if (interests.length >= 3) return;
    setInterests([...interests, value]);
    setCustomInterest("");
  };

  const startSearch = () => {
    const name = displayName.trim();
    if (name.length > 0 && name.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }
    if (captchaRequired && !captchaToken) {
      setError("Please complete the captcha.");
      return;
    }
    joinQueue(interests, {
      captchaToken: captchaToken || undefined,
      displayName: name || undefined,
    });
    captchaRef.current?.reset();
    setCaptchaToken(null);
  };

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col justify-center gap-6 px-4 py-8 sm:gap-8 sm:py-10">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-3xl">
          Name & interests
        </h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          Update how you appear, then find a stranger again.
        </p>
      </div>

      <div>
        <label
          className="mb-2 block text-sm font-medium text-muted"
          htmlFor="display-name"
        >
          Display name{" "}
          <span className="font-normal">(shown to strangers)</span>
        </label>
        <input
          id="display-name"
          className="input-field"
          placeholder="e.g. Alex"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value.slice(0, 24))}
          maxLength={24}
          autoComplete="nickname"
        />
        <p className="mt-2 flex items-center gap-2 text-xs text-muted">
          <span className="text-base leading-none" aria-hidden>
            {place.flag}
          </span>
          {place.label === "somewhere" ? "Detecting location…" : place.label}
        </p>
      </div>

      <div>
        <p className="mb-3 text-sm font-medium text-muted">Chat type</p>
        <div className="grid grid-cols-3 gap-2">
          <ModeCard
            active={mode === "text"}
            icon={MessageSquare}
            label="Text"
            onClick={() => setMode("text")}
          />
          <ModeCard
            active={false}
            icon={Mic}
            label="Voice"
            soon
            onClick={() => undefined}
          />
          <ModeCard
            active={false}
            icon={Video}
            label="Video"
            soon
            onClick={() => undefined}
          />
        </div>
      </div>

      <div>
        <p className="mb-3 text-sm font-medium text-muted">
          Interests <span className="font-normal">(optional, max 3)</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {INTEREST_OPTIONS.map((opt) => {
            const on = interests.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => toggleInterest(opt.id)}
                className={`rounded-full border px-3 py-1.5 text-sm transition ${
                  on
                    ? "border-accent bg-accent/15 text-fg"
                    : "border-border text-muted hover:border-accent/40"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
          {customSelected.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => toggleInterest(tag)}
              className="rounded-full border border-accent bg-accent/15 px-3 py-1.5 text-sm text-fg"
              title="Remove"
            >
              {tag} ×
            </button>
          ))}
        </div>

        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            addCustomInterest();
          }}
        >
          <input
            className="input-field !rounded-full"
            placeholder="Write your own interest…"
            value={customInterest}
            onChange={(e) => setCustomInterest(e.target.value)}
            maxLength={24}
            disabled={interests.length >= 3}
            aria-label="Custom interest"
          />
          <button
            type="submit"
            className="btn-ghost !rounded-full !px-4 shrink-0"
            disabled={!customInterest.trim() || interests.length >= 3}
          >
            Add
          </button>
        </form>
      </div>

      {captchaRequired && siteKey && (
        <div className="flex justify-center overflow-x-auto rounded-xl">
          <ReCAPTCHA
            ref={captchaRef}
            sitekey={siteKey}
            theme={theme === "dark" ? "dark" : "light"}
            onChange={(token) => setCaptchaToken(token)}
            onExpired={() => setCaptchaToken(null)}
          />
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      <button type="button" className="btn-primary w-full" onClick={startSearch}>
        Find Stranger
      </button>

      <p className="text-center text-xs text-muted">
        By chatting you agree to our{" "}
        <Link href="/terms" className="underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/safety" className="underline">
          Safety
        </Link>{" "}
        rules.
      </p>
    </div>
  );
}

function ModeCard({
  active,
  icon: Icon,
  label,
  soon,
  onClick,
}: {
  active: boolean;
  icon: typeof MessageSquare;
  label: string;
  soon?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={soon}
      onClick={onClick}
      className={`relative flex flex-col items-center gap-2 rounded-2xl border p-3 text-sm transition sm:p-4 ${
        active ? "border-accent bg-accent/10" : "border-border opacity-80"
      } ${soon ? "cursor-not-allowed opacity-50" : "hover:border-accent/40"}`}
    >
      <Icon className="h-5 w-5" />
      {label}
      {soon && (
        <span className="absolute -top-2 right-1 rounded-full border border-border bg-bg-elevated px-1.5 py-0.5 text-[10px] text-muted sm:right-2">
          Soon
        </span>
      )}
    </button>
  );
}
