---
applyTo: '**'
lastUpdated: '2025-11-04'
relatedFiles: ['backend/.env', 'frontend/.env', 'infra/compose.yml', 'pnpm-workspace.yaml', 'vite.config.ts', 'vite.config.mts', 'tailwind.config.ts']
---

# Configuration

## Purpose
Documents environment variables, build config, and workspace setup.

## Location
- Primary: `.env` files, `infra/compose.yml`, `vite.config.ts`, `tailwind.config.ts`

## Key Concepts
- Environment variables for DB, auth, API
- Docker Compose for infra
- Vite and Tailwind config for frontend
- pnpm workspace for monorepo

## How It Works
- .env files set runtime config
- Docker Compose overrides for containers
- Vite config for frontend build

## Code Example
```properties
# backend/.env
HOST="0.0.0.0"
PORT="8050"
BASE_URL="https://binarytrees.dev"
DB_NAME="app-db"
DB_HOST="0.0.0.0"
DB_PORT="27017"
```

## Dependencies
- External: `dotenv`, `docker`, `vite`, `tailwindcss`, `pnpm`

## Edge Cases & Gotchas
- Secrets stored in .env.local (not committed)
- Docker Compose may override .env values

## Testing
- Check env vars loaded at runtime

## Related Documentation
- See also: `deployment.md`, `architecture.md`, `dependencies.md`
