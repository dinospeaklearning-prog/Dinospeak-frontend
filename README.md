# DinoSpeak Frontend

Frontend monorepo for **DinoSpeak** (Expo Web, Android & iOS clients + shared `@dinospeak/ui` design system).

## Structure

```text
DinoSpeak-frontend/
├── frontend/
│   ├── web/         # Expo Web + React Native Web (Student Portal & local Admin)
│   └── mobile/      # Expo + React Native mobile app (Android & iOS)
├── packages/
│   └── ui/          # Shared DinoSpeak components, themes, hooks & assets (@dinospeak/ui)
└── package.json     # npm workspaces configuration
```

## Quick Start

```powershell
# 1. Install workspace dependencies
npm install

# 2. Configure API URL templates (never commit .env files)
Copy-Item frontend\web\.env.example frontend\web\.env
Copy-Item frontend\mobile\.env.example frontend\mobile\.env

# 3. Run locally
npm run dev:web
npm run dev:mobile

# 4. Verify TypeScript & build static Web output
npm run typecheck
npm run export:web
```

## Vercel Deployment (`vercel.json` included)

Import this repository into **Vercel** with **Root Directory** left as `.` (repo root):
- `vercel.json` automatically configures:
  - **Install Command:** `npm install`
  - **Build Command:** `npm run export:web`
  - **Output Directory:** `frontend/web/dist`
  - **SPA Rewrites:** Routes client paths cleanly to `/index.html`
- **Environment variable in Vercel Project Settings:**
  - `EXPO_PUBLIC_API_URL=https://<your-deployed-backend-domain>/api/v1`

## Cloudflare Pages Deployment (`frontend/web`)

- **Framework preset:** None
- **Build command:** `npm install && npm run export:web`
- **Build output directory:** `frontend/web/dist`
- **Environment variable:** `EXPO_PUBLIC_API_URL=https://<your-backend-api-domain>/api/v1`
