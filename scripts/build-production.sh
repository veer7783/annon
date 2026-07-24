#!/usr/bin/env bash
set -euo pipefail

echo "==> AnonConnect production build"

# Backend
cd backend
npm ci
npx prisma generate
npm run build
cd ..

# Frontend
cd frontend
npm ci
npm run build
cd ..

echo "==> Done. Start with: pm2 start ecosystem.config.js"
echo "    Or on cPanel: use Setup Node.js App for backend + frontend (see docs/CPANEL.md)"
