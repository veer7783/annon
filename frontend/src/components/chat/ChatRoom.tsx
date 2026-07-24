"use client";

import { useEffect, useRef, useState } from "react";
import {
  Send,
  Smile,
  Flag,
  Ban,
  ImagePlus,
  Loader2,
  MoreHorizontal,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useChatActions } from "@/components/chat/ChatSocketProvider";
import { useChatStore } from "@/store/chatStore";
import { mediaUrl, uploadChatImage, getSocket } from "@/services/api";
import { formatPlace } from "@/lib/country";

const EMOJIS = ["😀", "😂", "🔥", "❤️", "👍", "😎", "🎉", "🤔", "👋", "✨"];

/**
 * Omegle-style layout — mobile-first, theme-aware.
 */
export function ChatRoom() {
  const {
    sendMessage,
    sendImage,
    setTypingStatus,
    disconnectChat,
    nextUser,
    reportUser,
    blockUser,
  } = useChatActions();

  const phase = useChatStore((s) => s.phase);
  const chatId = useChatStore((s) => s.chatId);
  const stranger = useChatStore((s) => s.stranger);
  const messages = useChatStore((s) => s.messages);
  const strangerTyping = useChatStore((s) => s.strangerTyping);
  const interests = useChatStore((s) => s.interests);
  const sessionId = useChatStore((s) => s.sessionId);
  const inQueue = useChatStore((s) => s.inQueue);
  const setError = useChatStore((s) => s.setError);
  const setPhase = useChatStore((s) => s.setPhase);

  const isChatting =
    phase === "chatting" || (!!chatId && phase !== "disconnected");
  const isSearching = phase === "searching" && !chatId;
  const isDisconnected = phase === "disconnected";
  const canSend = isChatting && !!chatId;

  const [text, setText] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [uploading, setUploading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const place = formatPlace(stranger?.country, stranger?.countryName);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, strangerTyping, phase]);

  useEffect(() => {
    if (canSend) inputRef.current?.focus();
  }, [canSend, stranger?.id, chatId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (isChatting) disconnectChat();
        else if (isDisconnected || isSearching) nextUser(interests);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    disconnectChat,
    nextUser,
    interests,
    isChatting,
    isDisconnected,
    isSearching,
  ]);

  const onChange = (v: string) => {
    if (!canSend) return;
    setText(v);
    setTypingStatus(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => setTypingStatus(false), 1200);
  };

  const submit = () => {
    if (!canSend || !text.trim()) return;
    sendMessage(text);
    setText("");
    setTypingStatus(false);
    setShowEmoji(false);
  };

  const onSkip = () => {
    if (isSearching) return;
    if (isChatting) {
      nextUser(interests);
      return;
    }
    if (isDisconnected) nextUser(interests);
  };

  const onPickMedia = async (file: File | undefined) => {
    if (!canSend || !file || !sessionId) return;
    if (!file.type.startsWith("image/")) {
      setError("Only images are allowed.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Image must be under 2MB.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadChatImage(sessionId, file);
      sendImage(uploaded.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const skipLabel = isSearching ? "Wait" : isDisconnected ? "Next" : "Skip";
  const skipHint = isSearching ? "…" : "Esc";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative mx-2 mt-2 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-bg-chat sm:mx-6 sm:mt-4 sm:rounded-2xl">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(ellipse at top, var(--accent-soft), transparent 55%)",
          }}
        />

        <div className="scrollbar-thin relative z-[1] flex-1 space-y-2.5 overflow-y-auto px-3 py-4 sm:space-y-3 sm:px-6 sm:py-5">
          <AnimatePresence>
            {isSearching && !isChatting && messages.length === 0 && (
              <motion.p
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="text-sm leading-relaxed text-fg/90 sm:text-[15px]"
              >
                Connecting to a stranger
                <span className="text-muted">…</span>
                {inQueue > 1 && (
                  <span className="text-muted"> ({inQueue} searching)</span>
                )}
              </motion.p>
            )}
          </AnimatePresence>

          {isDisconnected && messages.every((m) => m.type === "system") && (
            <p className="text-sm text-muted sm:text-[15px]">
              Chat ended. Press <span className="text-fg">Next</span> or{" "}
              <kbd className="rounded border border-border px-1.5 py-0.5 text-[11px]">
                Esc
              </kbd>{" "}
              to find someone new.
            </p>
          )}

          {messages.map((m) => {
            if (m.type === "system") {
              return (
                <p
                  key={m.id}
                  className="text-sm leading-relaxed text-fg/85 sm:text-[15px]"
                >
                  {m.message.includes("from") ? (
                    <>
                      You&apos;re now talking to a stranger from{" "}
                      <span className="font-semibold text-accent">
                        {place.label}
                      </span>{" "}
                      <span aria-hidden className="text-base leading-none">
                        {place.flag}
                      </span>
                    </>
                  ) : (
                    <span className="text-muted">{m.message}</span>
                  )}
                </p>
              );
            }

            const isYou = m.self;
            return (
              <div
                key={m.id}
                className="text-sm leading-relaxed sm:text-[15px]"
              >
                <span
                  className={`font-semibold ${
                    isYou ? "text-accent" : "text-stranger"
                  }`}
                >
                  {isYou ? "You:" : "Stranger:"}
                </span>{" "}
                {m.type === "image" && m.mediaUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <a
                    href={mediaUrl(m.mediaUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block"
                  >
                    <img
                      src={mediaUrl(m.mediaUrl)}
                      alt="Shared"
                      className="mt-1 max-h-48 max-w-[min(100%,18rem)] rounded-xl border border-border object-cover sm:max-h-52 sm:max-w-[min(100%,20rem)]"
                    />
                  </a>
                ) : (
                  <span className="break-words whitespace-pre-wrap text-fg/95">
                    {m.message}
                  </span>
                )}
              </div>
            );
          })}

          {isChatting && strangerTyping && (
            <p className="text-sm text-muted">
              <span className="font-semibold text-stranger/80">Stranger</span> is
              typing…
            </p>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Bottom bar — mobile-first */}
      <div className="relative z-[2] mx-2 mt-2 safe-pb sm:mx-6 sm:mb-2 sm:mt-3">
        {showEmoji && canSend && (
          <div className="mb-2 flex flex-wrap gap-1 rounded-2xl border border-border bg-bg-elevated p-2 shadow-xl">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                className="rounded-lg p-1.5 text-lg hover:bg-[var(--hover-soft)]"
                onClick={() => setText((t) => t + e)}
              >
                {e}
              </button>
            ))}
          </div>
        )}

        <div
          className="flex items-stretch gap-1.5 rounded-2xl border border-border bg-bg-elevated/95 p-1.5 backdrop-blur-md sm:gap-2 sm:p-2"
          style={{ boxShadow: "var(--shadow-bar)" }}
        >
          <button
            type="button"
            onClick={onSkip}
            disabled={isSearching}
            className="group flex w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-accent px-1 py-2 text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:w-24 sm:px-2 sm:py-2.5"
          >
            <span className="text-xs font-semibold sm:text-base">
              {skipLabel}
            </span>
            <span className="text-[9px] font-medium text-white/70 sm:text-[10px]">
              {skipHint}
            </span>
          </button>

          <div className="relative flex min-w-0 flex-1 items-center gap-0.5 rounded-xl border border-border bg-bg-input px-1 sm:gap-1 sm:px-2">
            {canSend && (
              <>
                <button
                  type="button"
                  className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-[var(--hover-soft)] hover:text-fg sm:p-2"
                  onClick={() => setShowEmoji((v) => !v)}
                  aria-label="Emoji"
                >
                  <Smile className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="hidden shrink-0 rounded-lg p-2 text-muted hover:bg-[var(--hover-soft)] hover:text-fg disabled:opacity-50 sm:inline-flex"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  aria-label="Image"
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImagePlus className="h-4 w-4" />
                  )}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={(e) => void onPickMedia(e.target.files?.[0])}
                />
              </>
            )}

            <input
              ref={inputRef}
              className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-fg outline-none placeholder:text-muted disabled:opacity-50 sm:py-3"
              placeholder={
                canSend
                  ? "Type a message…"
                  : isSearching
                    ? "Waiting for a match…"
                    : "Press Next…"
              }
              value={text}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              disabled={!canSend}
              maxLength={2000}
              autoComplete="off"
            />
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              className="flex h-full min-w-10 flex-col items-center justify-center rounded-xl border border-border bg-[var(--hover-soft)] px-1.5 py-2 text-muted hover:text-fg sm:min-w-12 sm:px-2 sm:py-2.5"
              onClick={() => setShowMore((v) => !v)}
              aria-label="Menu"
              aria-expanded={showMore}
            >
              <MoreHorizontal className="h-5 w-5" />
              <span className="hidden text-[10px] sm:inline">Menu</span>
            </button>
            {showMore && (
              <>
                <button
                  type="button"
                  className="fixed inset-0 z-40 cursor-default"
                  aria-label="Close menu"
                  onClick={() => setShowMore(false)}
                />
                <div className="absolute bottom-full right-0 z-50 mb-2 w-48 overflow-hidden rounded-xl border border-border bg-bg-elevated py-1 shadow-2xl">
                  {canSend && (
                    <MoreItem
                      icon={ImagePlus}
                      label={uploading ? "Uploading…" : "Send image"}
                      onClick={() => {
                        if (!uploading) fileRef.current?.click();
                        setShowMore(false);
                      }}
                    />
                  )}
                  {isChatting && (
                    <>
                      <MoreItem
                        icon={Flag}
                        label="Report"
                        onClick={() => {
                          setShowReport(true);
                          setShowMore(false);
                        }}
                      />
                      <MoreItem
                        icon={Ban}
                        label="Block"
                        danger
                        onClick={() => {
                          blockUser();
                          setShowMore(false);
                        }}
                      />
                    </>
                  )}
                  <MoreItem
                    label="Name & interests"
                    onClick={() => {
                      try {
                        getSocket().emit("disconnect_chat");
                      } catch {
                        // ignore
                      }
                      setPhase("setup");
                      setShowMore(false);
                    }}
                  />
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={submit}
            disabled={!canSend || !text.trim()}
            className="flex w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-border bg-[var(--hover-soft)] px-1 py-2 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:w-24 sm:px-2 sm:py-2.5"
          >
            <span className="flex items-center gap-1 text-xs font-semibold sm:text-base">
              <Send className="h-4 w-4 sm:hidden" />
              <span className="hidden sm:inline">Send</span>
            </span>
            <span className="hidden text-[10px] font-medium text-muted sm:inline">
              Enter
            </span>
          </button>
        </div>
      </div>

      {showReport && (
        <ReportModal
          onClose={() => setShowReport(false)}
          onSubmit={(reason, details) => {
            reportUser(reason, details);
            setShowReport(false);
            alert("Report submitted. Thank you.");
          }}
        />
      )}
    </div>
  );
}

function MoreItem({
  icon: Icon,
  label,
  onClick,
  danger,
}: {
  icon?: typeof Flag;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-[var(--hover-soft)] ${
        danger ? "text-danger" : "text-fg"
      }`}
    >
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {label}
    </button>
  );
}

function ReportModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (reason: string, details?: string) => void;
}) {
  const [reason, setReason] = useState("harassment");
  const [details, setDetails] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-bg-elevated p-4 sm:p-5">
        <h3 className="text-lg font-semibold">Report user</h3>
        <p className="mt-1 text-sm text-muted">Help keep chats safe.</p>
        <select
          className="input-field mt-4"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        >
          <option value="harassment">Harassment</option>
          <option value="spam">Spam</option>
          <option value="sexual">Sexual content</option>
          <option value="hate">Hate speech</option>
          <option value="other">Other</option>
        </select>
        <textarea
          className="input-field mt-3 min-h-24 resize-none"
          placeholder="Optional details"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
        />
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary flex-1"
            onClick={() => onSubmit(reason, details)}
          >
            Submit
          </button>
        </div>
      </div>
    </div>
  );
}
