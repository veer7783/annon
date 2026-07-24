# AnonConnect

Modern anonymous stranger chat (Omegle-inspired) — **text chat first**, built for **cPanel shared hosting + MySQL**.

> Voice / video: UI marked “Coming Soon” — ship later when you move off shared hosting or add WebRTC infra.

## Stack (minimum & fast)

| Layer | Choice | Why |
|-------|--------|-----|
| Frontend | Next.js 15 + Tailwind + Framer Motion + Zustand | Modern UI, mobile-first |
| Backend | Express + Socket.IO | Real-time chat |
| DB | **MySQL** + Prisma | Matches cPanel MySQL |
| Queue | **In-memory** matchmaking | No Redis needed on shared hosting |
| Deploy | cPanel Node apps / optional Docker + PM2 | See `docs/CPANEL.md` |

## Features

- Landing page + Start Chat flow (text only; voice/video soon)
- Interest-based matchmaking with 10s fallback
- Typing indicator, read receipts, emoji picker
- Report / block / skip / end chat
- Spam + profanity filters, rate limits, hashed IP bans
- Admin dashboard (`/admin`)
- PWA manifest, keyboard shortcuts, transcript copy

## Quick start (local)

### 1. MySQL

Create a database `anonconnect`, then set `backend/.env`:

```
DATABASE_URL="mysql://USER:PASS@localhost:3306/anonconnect"
FRONTEND_URL="http://localhost:3006"
ADMIN_SECRET="dev-admin-secret-change-me"
```

### 2. Backend

```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run db:seed   # optional
npm run dev
```

### 3. Frontend

```bash
cd frontend
npm install
# .env.local already points to http://localhost:3005
npm run dev
```

Open [http://localhost:3006](http://localhost:3006) → **Start Chat**.  
Use two browsers to test matching.

Admin: [http://localhost:3006/admin](http://localhost:3006/admin) with `ADMIN_SECRET`.

## Docker (optional local)

```bash
docker compose up -d --build
```

Uses MySQL 8 — **not Redis**. For production on cPanel, prefer `docs/CPANEL.md`.

## Production

**Full guide (push → build → go live → update):** **[docs/PRODUCTION.md](docs/PRODUCTION.md)**

- cPanel shared hosting: also [docs/CPANEL.md](docs/CPANEL.md)
- VPS: `nginx/anonconnect.conf` + `ecosystem.config.js` + `scripts/build-production.sh`

## Project layout

```
/frontend   Next.js App Router UI
/backend    Express + Socket.IO + Prisma (MySQL)
/docs       PRODUCTION + CPANEL + API docs
/nginx      Reverse proxy sample
/scripts    Production build script
```

## Environment

**Backend** — see `backend/.env.example`  
**Frontend** — `NEXT_PUBLIC_API_URL` (set **before** `npm run build`)

## Scaling note

In-memory matchmaking = **one API instance**. Fine for shared hosting and early traffic.  
When you outgrow it: add Redis queues and multiple Node workers (Phase 2).

## License

Private / your project — update as needed.
