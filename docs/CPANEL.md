# AnonConnect — cPanel / Shared Hosting Deploy

> Full production workflow (git push, updates, VPS, security): **[PRODUCTION.md](./PRODUCTION.md)**

Optimized for **shared hosting with MySQL** (no Redis, no PostgreSQL, no Docker required).

## Requirements

- cPanel with **Setup Node.js App** (Node 18+)
- MySQL database from **MySQL Databases**
- Ability to keep a Node process running (Passenger / Node selector)

> Pure PHP-only shared hosting cannot run Socket.IO. You need Node.js support.

## 1. Create MySQL database

In cPanel → MySQL Databases:

1. Create database e.g. `user_anonconnect`
2. Create user + strong password
3. Add user to database with ALL PRIVILEGES
4. Note host (usually `localhost`)

Connection string:

```
mysql://DB_USER:DB_PASSWORD@localhost:3306/DB_NAME
```

## 2. Upload code

Upload the repo (or git clone via SSH if available) so you have:

```
~/anonconnect/
  backend/
  frontend/
```

## 3. Backend Node app

cPanel → Setup Node.js App → Create:

| Field | Value |
|-------|--------|
| Root | `anonconnect/backend` |
| Startup file | `dist/index.js` (after build) or use `src/index.ts` with a start script |
| Node version | 18 or 20 |
| Application port | `3005` |

Environment variables:

```
PORT=3005
NODE_ENV=production
FRONTEND_URL=https://yourdomain.com
ADMIN_SECRET=long-random-string
DATABASE_URL=mysql://USER:PASS@localhost:3306/DB_NAME
```

In the app terminal / SSH:

```bash
cd ~/anonconnect/backend
npm install
npx prisma generate
npx prisma db push
npm run build
# optional: npm run db:seed
```

Start/Restart the Node app in cPanel.

## 4. Frontend Node app

Create a second Node app:

| Field | Value |
|-------|--------|
| Root | `anonconnect/frontend` |
| Startup | `server.js` or `node_modules/next/dist/bin/next` with args `start -p 3006` |
| Application URL | your domain / subdomain |

Env:

```
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

Or if API is on same host different port / path, point to the public API URL.

Build:

```bash
cd ~/anonconnect/frontend
npm install
npm run build
```

**Important:** `NEXT_PUBLIC_API_URL` is baked in at **build time**. Set it before `npm run build`.

## 5. Domains (recommended)

- `yourdomain.com` → frontend Node app  
- `api.yourdomain.com` → backend Node app  

In frontend `.env` / build env:

```
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

In backend:

```
FRONTEND_URL=https://yourdomain.com
```

Enable SSL (AutoSSL) for both.

## 6. WebSockets on cPanel

Socket.IO needs WebSocket (or long-polling fallback). Most modern cPanel Node apps support this. If WS fails, the client falls back to polling automatically.

If you use a reverse proxy / Cloudflare:

- Enable WebSockets
- Do not cache `/socket.io/`

## 7. Admin panel

Open `https://yourdomain.com/admin` and sign in with `ADMIN_SECRET`.

## 8. Performance tips (shared hosting)

- Single Node process for API (in-memory matchmaking — **do not** run multiple API instances without Redis)
- Keep message retention lean; prune old chats periodically
- Use Cloudflare free CDN in front of the frontend
- Text chat only (video later) keeps CPU/bandwidth low

## 9. Without two Node apps

If you can only run **one** Node process, run the **backend** on Node and serve a static Next export only if you rewrite the frontend for static hosting. Prefer two Node apps when possible.

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Prisma can't connect | Check `DATABASE_URL`, remote MySQL host, user privileges |
| CORS errors | Set `FRONTEND_URL` exactly to your site origin |
| No matches | Need ≥2 browsers/devices in queue |
| Admin 401 | Wrong `ADMIN_SECRET` / header |
