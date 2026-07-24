# AnonConnect — Production Guide

End-to-end guide: **push code → build → go live → update safely**.

Pick your host:

| Host | Guide section |
|------|----------------|
| **cPanel** (shared / Node.js apps) | [A. cPanel deploy](#a-cpanel-deploy) |
| **VPS** (Ubuntu + Nginx + PM2) | [B. VPS deploy](#b-vps-deploy-nginx--pm2) |
| **Any host** — updates after first deploy | [C. Push updates](#c-push-updates-every-release) |

Related: [cPanel details](./CPANEL.md) · [API](./API.md)

---

## Before you push (checklist)

- [ ] App works locally (two browsers can match and chat)
- [ ] MySQL database ready on production
- [ ] Domains / SSL ready (`yourdomain.com` + optional `api.yourdomain.com`)
- [ ] Strong `ADMIN_SECRET` (not the local default)
- [ ] Production env files prepared (never commit real secrets)
- [ ] reCAPTCHA keys for your **live domain** (optional but recommended)

**Do not commit:**

- `backend/.env`
- `frontend/.env.local`
- uploads / secrets / private keys

---

## Production environment

### Backend (`backend/.env` on the server)

```env
PORT=3005
NODE_ENV=production
FRONTEND_URL=https://yourdomain.com
ADMIN_SECRET=use-a-long-random-string-here
DATABASE_URL="mysql://DB_USER:DB_PASSWORD@localhost:3306/DB_NAME"

GEOIP_ENABLED=true

# Optional — reCAPTCHA v2 (domain must match live site)
RECAPTCHA_SITE_KEY=your_site_key
RECAPTCHA_SECRET_KEY=your_secret_key
```

### Frontend (set **before** `npm run build`)

```env
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

> `NEXT_PUBLIC_*` is baked in at **build time**. If you change the API URL, rebuild the frontend.

### Domain layout (recommended)

| URL | App |
|-----|-----|
| `https://yourdomain.com` | Frontend (Next.js) |
| `https://api.yourdomain.com` | Backend (Express + Socket.IO) |

CORS: `FRONTEND_URL` must match the site origin exactly (scheme + host, no trailing slash issues).

---

## A. cPanel deploy

### 1. Create MySQL

cPanel → **MySQL Databases**:

1. Create DB (e.g. `user_anonconnect`)
2. Create user + strong password
3. Grant **ALL PRIVILEGES**
4. Host is usually `localhost`

```
DATABASE_URL="mysql://USER:PASS@localhost:3306/DB_NAME"
```

### 2. Put code on the server

**Option A — Git (preferred)**

```bash
cd ~
git clone https://github.com/YOUR_USER/AnnChat.git anonconnect
cd anonconnect
```

**Option B — Upload**

Zip the repo (without `node_modules`), upload via File Manager / SFTP, unzip to `~/anonconnect/`.

You should have:

```
~/anonconnect/
  backend/
  frontend/
  docs/
  ...
```

### 3. Backend Node app

cPanel → **Setup Node.js App** → Create:

| Field | Value |
|-------|--------|
| Application root | `anonconnect/backend` |
| Application URL | `api.yourdomain.com` (or chosen API host) |
| Application startup file | `dist/index.js` |
| Node.js version | **18** or **20** |
| Port | `3005` (or cPanel-assigned) |

Add env vars in the Node app UI (same as backend `.env` above).

Then in **SSH** or the app’s terminal:

```bash
cd ~/anonconnect/backend
npm ci
npx prisma generate
npx prisma db push
npm run build
# optional: npm run db:seed
```

Click **Restart** in Setup Node.js App.

### 4. Frontend Node app

Create a **second** Node app:

| Field | Value |
|-------|--------|
| Application root | `anonconnect/frontend` |
| Application URL | `yourdomain.com` |
| Startup | Next start (see below) |
| Node.js version | **18** or **20** |

Env in cPanel:

```
NODE_ENV=production
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```

Build:

```bash
cd ~/anonconnect/frontend
npm ci
npm run build
```

**Start command** (typical):

```bash
npx next start -p 3006
```

Or point the startup file to Next’s bin with args `start -p 3006`. Restart the app.

### 5. SSL + WebSockets

- Enable **AutoSSL** / Let’s Encrypt for both hosts
- If using Cloudflare: enable WebSockets; do **not** cache `/socket.io/`
- Socket.IO falls back to long-polling if WS is blocked

### 6. Smoke test

1. Open `https://yourdomain.com` → Start Chat  
2. Two devices / browsers → should match and send messages  
3. `https://yourdomain.com/admin` → login with `ADMIN_SECRET`  
4. Check browser console for failed API / socket errors  

---

## B. VPS deploy (Nginx + PM2)

Assumes Ubuntu 22.04+, Node 20, MySQL, Nginx, PM2, domain DNS pointed at the VPS.

### 1. Server packages

```bash
sudo apt update
# Install Node 20 (via NodeSource or nvm), MySQL, Nginx, git
sudo npm i -g pm2
```

### 2. Clone & env

```bash
sudo mkdir -p /var/www/anonconnect
sudo chown $USER:$USER /var/www/anonconnect
cd /var/www/anonconnect
git clone https://github.com/YOUR_USER/AnnChat.git .
```

Create env files:

```bash
cp backend/.env.example backend/.env
# edit DATABASE_URL, FRONTEND_URL, ADMIN_SECRET, captcha…

# frontend
echo 'NEXT_PUBLIC_API_URL=https://api.yourdomain.com' > frontend/.env.production.local
```

### 3. Database

```bash
mysql -u root -p -e "CREATE DATABASE anonconnect CHARACTER SET utf8mb4; CREATE USER 'anon'@'localhost' IDENTIFIED BY 'STRONG_PASS'; GRANT ALL ON anonconnect.* TO 'anon'@'localhost'; FLUSH PRIVILEGES;"
```

Update `DATABASE_URL` in `backend/.env`.

### 4. Build

```bash
chmod +x scripts/build-production.sh
./scripts/build-production.sh

cd backend
npx prisma db push
# optional: npm run db:seed
cd ..
```

### 5. PM2

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup   # follow the printed command
```

Check:

```bash
pm2 status
pm2 logs anonconnect-api --lines 50
```

### 6. Nginx

Copy and edit `nginx/anonconnect.conf` for your domains, then:

```bash
sudo cp nginx/anonconnect.conf /etc/nginx/sites-available/anonconnect
sudo ln -s /etc/nginx/sites-available/anonconnect /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

SSL:

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com -d api.yourdomain.com
```

Ensure proxy supports WebSockets (`Upgrade` / `Connection` headers — already in the sample config).

---

## C. Push updates (every release)

Use this after the first deploy whenever you ship changes.

### 1. On your machine

```bash
git status
git add .
git commit -m "Describe the change"
git push origin main
```

### 2. On the server

```bash
cd ~/anonconnect          # or /var/www/anonconnect
git pull origin main
```

### 3. Backend

```bash
cd backend
npm ci
npx prisma generate
npx prisma db push        # apply schema changes
npm run build
```

**cPanel:** Restart the backend Node app.  
**PM2:** `pm2 restart anonconnect-api`

### 4. Frontend

```bash
cd ../frontend
# Confirm NEXT_PUBLIC_API_URL is still correct
npm ci
npm run build
```

**cPanel:** Restart the frontend Node app.  
**PM2:** `pm2 restart anonconnect-web`

### One-liner (VPS / PM2)

```bash
cd /var/www/anonconnect && git pull && ./scripts/build-production.sh && \
  cd backend && npx prisma db push && cd .. && \
  pm2 restart ecosystem.config.js
```

---

## GitHub → production (simple workflow)

1. Protect `main` (optional): reviews / CI before merge  
2. Always deploy from `main` (or a `production` branch)  
3. Never put production secrets in the repo — set them only on the server / cPanel env UI  
4. Tag releases when useful:

```bash
git tag -a v1.0.0 -m "Production release"
git push origin v1.0.0
```

Optional later: GitHub Actions SSH deploy that runs `git pull` + build + restart.

---

## Security (production)

- [ ] Change `ADMIN_SECRET` from any local/dev value  
- [ ] Use HTTPS everywhere  
- [ ] MySQL user has a strong password; no remote root if not needed  
- [ ] reCAPTCHA enabled on live domain  
- [ ] Don’t run **multiple** API instances (in-memory matchmaking = **one** process)  
- [ ] Keep Node and OS packages updated  
- [ ] Restrict `/admin` if you can (VPN / IP allowlist via Cloudflare)

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Frontend can’t reach API | Rebuild frontend after setting `NEXT_PUBLIC_API_URL`; check CORS / `FRONTEND_URL` |
| CORS errors | `FRONTEND_URL` must equal browser origin (`https://yourdomain.com`) |
| Socket won’t connect | Enable WebSockets on proxy/CDN; don’t cache `/socket.io/` |
| Prisma / DB errors | Check `DATABASE_URL`, user grants, MySQL running |
| No matches | Need **two** clients in queue; confirm **one** API process |
| Admin 401 | Wrong `ADMIN_SECRET` |
| Blank site after update | Frontend build failed — check `npm run build` logs, then restart |
| Old API URL in browser | Hard refresh / rebuild — `NEXT_PUBLIC_*` is compile-time |

---

## Rollback

```bash
cd ~/anonconnect   # or /var/www/anonconnect
git log --oneline -5
git checkout <previous-commit-sha>

# rebuild + restart same as update steps
cd backend && npm ci && npx prisma generate && npm run build && cd ..
cd frontend && npm ci && npm run build && cd ..
# cPanel: Restart both apps  |  PM2: pm2 restart ecosystem.config.js
```

If a DB migration broke things, restore a MySQL backup first, then roll back code.

---

## Quick reference

| Step | Command / action |
|------|------------------|
| Push code | `git push origin main` |
| Pull on server | `git pull origin main` |
| Backend build | `cd backend && npm ci && npx prisma generate && npx prisma db push && npm run build` |
| Frontend build | `cd frontend && npm ci && npm run build` |
| Restart (PM2) | `pm2 restart ecosystem.config.js` |
| Restart (cPanel) | Setup Node.js App → Restart (API + web) |
| Logs (PM2) | `pm2 logs` |
| Health check | Open site → chat → admin |

First-time cPanel walkthrough: **[CPANEL.md](./CPANEL.md)**.
