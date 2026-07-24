# AnonConnect Backend

Copy `.env.example` to `.env` and fill MySQL credentials from cPanel.

```bash
npm install
npx prisma generate
npx prisma db push
npm run db:seed   # optional
npm run dev       # development
npm run build && npm start
```
