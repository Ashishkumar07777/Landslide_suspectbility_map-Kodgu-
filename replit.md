# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.
This project is a **Kodagu Landslide Early Warning System** — a full-stack web application for landslide susceptibility mapping, real-time monitoring, and early warning alerts for the Kodagu (Coorg) region of Karnataka, India.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind CSS + Shadcn/ui
- **Mapping**: Leaflet + react-leaflet
- **Auth**: Cookie-based (userId cookie + SHA-256 hashed password)

## Features

1. **Login / Register** — Email+password authentication with cookies
2. **Dashboard** — Real-time location detection, active alert banner, weather card, stats, historical events
3. **Map** — Interactive Leaflet map showing susceptibility zones for Kodagu with color-coded risk markers
4. **Upload & Predict** — Drag-and-drop image upload + location/elevation/rainfall data → AI risk prediction
5. **Alerts** — Early warning alert page with color-coded danger levels (green/yellow/orange/red)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── kodagu-landslide/   # React + Vite frontend (served at /)
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Database Schema

- `users` — id, name, email, password_hash, phone, location, created_at
- `landslide_events` — id, latitude, longitude, date, severity, casualties, area, description, created_at

## API Routes

- `GET /api/healthz` — health check
- `POST /api/auth/register` — user registration
- `POST /api/auth/login` — user login (sets userId cookie)
- `POST /api/auth/logout` — logout (clears cookie)
- `GET /api/auth/me` — get current user (requires cookie)
- `GET /api/landslide/susceptibility` — susceptibility points for map
- `POST /api/landslide/predict` — AI risk prediction from image+data
- `GET /api/landslide/alerts` — current alert level + recommendations
- `GET /api/landslide/history` — historical landslide events
- `GET /api/weather/current` — current weather for Kodagu

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API client and Zod schemas
- `pnpm --filter @workspace/db run push` — push DB schema changes
