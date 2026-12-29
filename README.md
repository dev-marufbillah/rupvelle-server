# RUPVELLE — Server (API + Admin Dashboard)

Secure backend API and protected admin dashboard for **RUPVELLE**.

- **Live (target):** https://rupvelle-server.vercel.app
- **Client repo:** https://github.com/dev-marufbillah/rupvelle-client

## Architecture

```
Client Website   -> Secure Backend API -> MongoDB (shared DB)
Admin Dashboard  -> Secure Backend API -> MongoDB
Media Upload     -> Cloudinary
GitHub           -> Vercel automatic deployment
```

The Admin Dashboard and the API live in this single repo/deployment by design.

## Phase status

- [x] Phase 1 — Foundation (`GET /api/health` smoke endpoint)
- [ ] Phase 4 — MongoDB/Mongoose schemas, Auth, API, Zod validation, security
- [ ] Phase 5 — Admin Dashboard (products, orders, inventory, customers, marketing, content, settings)

## Local development (বাংলা নির্দেশনা)

```bash
npm install
cp .env.example .env.local   # আসল Secret এখানে কখনো commit করবেন না
npm run dev                  # http://localhost:3000 , health: /api/health
```

পরীক্ষা: `npm run typecheck`, `npm run lint`, `npm run build`

## Environment variables

See `.env.example`. Secrets (`MONGODB_URI`, `AUTH_SECRET`, Cloudinary keys)
are configured in Vercel dashboard — never committed to git.
