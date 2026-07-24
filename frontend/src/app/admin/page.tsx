"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { adminFetch } from "@/services/api";
import {
  LayoutDashboard,
  Flag,
  Users,
  MessageSquare,
  Ban,
  BarChart3,
  LogOut,
} from "lucide-react";

type Tab =
  | "dashboard"
  | "reports"
  | "users"
  | "chats"
  | "banned"
  | "analytics";

const TABS: { id: Tab; label: string; icon: typeof Flag }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "reports", label: "Reports", icon: Flag },
  { id: "users", label: "Users", icon: Users },
  { id: "chats", label: "Active Chats", icon: MessageSquare },
  { id: "banned", label: "Banned", icon: Ban },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
];

export default function AdminPage() {
  const [secret, setSecret] = useState("");
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem("anon_admin_secret");
    if (saved) {
      setSecret(saved);
      setAuthed(true);
    }
  }, []);

  const load = useCallback(async () => {
    if (!secret) return;
    setLoading(true);
    setError(null);
    try {
      const pathMap: Record<Tab, string> = {
        dashboard: "/dashboard",
        reports: "/reports",
        users: "/users",
        chats: "/chats",
        banned: "/banned",
        analytics: "/analytics",
      };
      const json = await adminFetch(pathMap[tab], secret);
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
      if (String(e).includes("Unauthorized")) {
        setAuthed(false);
        sessionStorage.removeItem("anon_admin_secret");
      }
    } finally {
      setLoading(false);
    }
  }, [secret, tab]);

  useEffect(() => {
    if (authed) void load();
  }, [authed, load]);

  const login = async () => {
    try {
      await adminFetch("/dashboard", secret);
      sessionStorage.setItem("anon_admin_secret", secret);
      setAuthed(true);
      setError(null);
    } catch {
      setError("Invalid admin secret");
    }
  };

  const banUser = async (userId: string) => {
    await adminFetch("/ban", secret, {
      method: "POST",
      body: JSON.stringify({ userId, reason: "Banned from admin panel" }),
    });
    void load();
  };

  const resolveReport = async (id: string) => {
    await adminFetch(`/reports/${id}`, secret, {
      method: "PATCH",
      body: JSON.stringify({ status: "reviewed" }),
    });
    void load();
  };

  if (!authed) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-bg-elevated p-6">
          <h1 className="text-xl font-semibold">Admin</h1>
          <p className="mt-1 text-sm text-muted">Enter your ADMIN_SECRET</p>
          <input
            type="password"
            className="input-field mt-4"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder="Admin secret"
          />
          {error && <p className="mt-2 text-sm text-danger">{error}</p>}
          <button type="button" className="btn-primary mt-4 w-full" onClick={login}>
            Sign in
          </button>
          <Link href="/" className="mt-4 block text-center text-sm text-muted hover:text-fg">
            ← Back to site
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="border-b border-border lg:w-56 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between p-4">
          <span className="font-semibold">Admin</span>
          <button
            type="button"
            aria-label="Logout"
            onClick={() => {
              sessionStorage.removeItem("anon_admin_secret");
              setAuthed(false);
            }}
          >
            <LogOut className="h-4 w-4 text-muted" />
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-3 lg:flex-col">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm whitespace-nowrap ${
                tab === t.id ? "bg-accent/15 text-fg" : "text-muted hover:bg-white/5"
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold capitalize">{tab}</h1>
          <button type="button" className="btn-ghost !py-1.5 !px-3 text-xs" onClick={load}>
            Refresh
          </button>
        </div>
        {loading && <p className="text-sm text-muted">Loading…</p>}
        {error && <p className="text-sm text-danger">{error}</p>}
        {!loading && data && (
          <AdminContent
            tab={tab}
            data={data}
            onBan={banUser}
            onResolve={resolveReport}
          />
        )}
      </main>
    </div>
  );
}

function AdminContent({
  tab,
  data,
  onBan,
  onResolve,
}: {
  tab: Tab;
  data: Record<string, unknown>;
  onBan: (id: string) => void;
  onResolve: (id: string) => void;
}) {
  if (tab === "dashboard") {
    const cards = [
      ["Total Users", data.totalUsers],
      ["Active Chats", data.activeChats],
      ["Pending Reports", data.pendingReports],
      ["Banned IPs", data.bannedIps],
      ["Chats (24h)", data.chatsToday],
      ["Messages (24h)", data.messagesToday],
    ];
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl border border-border p-4">
            <p className="text-sm text-muted">{String(label)}</p>
            <p className="mt-2 text-2xl font-semibold">{String(value ?? 0)}</p>
          </div>
        ))}
      </div>
    );
  }

  if (tab === "reports") {
    const reports = (data.reports as Array<Record<string, unknown>>) || [];
    return (
      <div className="space-y-3">
        {reports.length === 0 && <p className="text-muted text-sm">No reports</p>}
        {reports.map((r) => (
          <div key={String(r.id)} className="rounded-2xl border border-border p-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium">{String(r.reason)}</p>
                <p className="mt-1 text-muted">{String(r.details || "")}</p>
                <p className="mt-2 text-xs text-muted">Status: {String(r.status)}</p>
              </div>
              {r.status === "pending" && (
                <button
                  type="button"
                  className="btn-ghost !py-1 !px-2 text-xs"
                  onClick={() => onResolve(String(r.id))}
                >
                  Mark reviewed
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (tab === "users") {
    const users = (data.users as Array<Record<string, unknown>>) || [];
    return (
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th className="p-3">Country</th>
              <th className="p-3">Interests</th>
              <th className="p-3">Banned</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={String(u.id)} className="border-b border-border/60">
                <td className="p-3">{String(u.country || "—")}</td>
                <td className="p-3">{String(u.interests || "—")}</td>
                <td className="p-3">{u.isBanned ? "Yes" : "No"}</td>
                <td className="p-3">
                  {!u.isBanned && (
                    <button
                      type="button"
                      className="text-danger hover:underline"
                      onClick={() => onBan(String(u.id))}
                    >
                      Ban
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (tab === "chats") {
    const chats = (data.chats as Array<Record<string, unknown>>) || [];
    return (
      <div className="space-y-2">
        {chats.map((c) => (
          <div key={String(c.id)} className="rounded-xl border border-border p-3 text-sm">
            <p className="font-mono text-xs text-muted">{String(c.id)}</p>
            <p className="mt-1">
              Messages:{" "}
              {String((c._count as { messages?: number })?.messages ?? 0)}
            </p>
          </div>
        ))}
        {chats.length === 0 && <p className="text-sm text-muted">No active chats</p>}
      </div>
    );
  }

  if (tab === "banned") {
    const ips = (data.ips as Array<Record<string, unknown>>) || [];
    const users = (data.users as Array<Record<string, unknown>>) || [];
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 font-medium">Banned IPs</h2>
          <div className="space-y-2">
            {ips.map((ip) => (
              <div key={String(ip.id)} className="rounded-xl border border-border p-3 text-xs">
                <p className="font-mono break-all">{String(ip.ipHash)}</p>
                <p className="mt-1 text-muted">{String(ip.reason)}</p>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-2 font-medium">Banned users</h2>
          <div className="space-y-2">
            {users.map((u) => (
              <div key={String(u.id)} className="rounded-xl border border-border p-3 text-sm">
                <p>{String(u.country || "Unknown")}</p>
                <p className="text-muted text-xs">{String(u.banReason)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (tab === "analytics") {
    const daily = (data.daily as Array<Record<string, unknown>>) || [];
    const countries = (data.countries as Array<Record<string, unknown>>) || [];
    const peakHours = (data.peakHours as Array<Record<string, unknown>>) || [];
    return (
      <div className="space-y-8">
        <div>
          <h2 className="mb-3 font-medium">Daily chats</h2>
          <div className="space-y-1">
            {daily.map((d) => (
              <div key={String(d.date)} className="flex items-center gap-3 text-sm">
                <span className="w-28 text-muted">{String(d.date)}</span>
                <div className="h-2 flex-1 rounded-full bg-white/5">
                  <div
                    className="h-2 rounded-full bg-accent"
                    style={{
                      width: `${Math.min(100, Number(d.chats) * 5)}%`,
                    }}
                  />
                </div>
                <span className="w-10 text-right">{String(d.chats)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="mb-3 font-medium">Countries</h2>
            <ul className="space-y-1 text-sm">
              {countries.map((c) => (
                <li key={String(c.country)} className="flex justify-between">
                  <span>{String(c.country)}</span>
                  <span className="text-muted">{String(c.count)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 font-medium">Peak hours (UTC)</h2>
            <ul className="max-h-64 space-y-1 overflow-y-auto text-sm">
              {peakHours.map((h) => (
                <li key={String(h.hour)} className="flex justify-between">
                  <span>{String(h.hour).padStart(2, "0")}:00</span>
                  <span className="text-muted">{String(h.chats)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
