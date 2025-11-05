---
applyTo: '**'
lastUpdated: '2025-11-04'
relatedFiles: ['backend/src/index.ts', 'frontend/src/', 'infra/compose.yml']
---


# System Architecture

## Purpose
Describes the overall design and data flow of the Binary Trees course management system, including backend, frontend, and infrastructure.

## Location
- Backend: `backend/src/index.ts`
- Frontend: `frontend/src/`
- Infra: `infra/compose.yml`


## Key Concepts
- Monorepo with Express.js backend and React.js frontend
- Shared TypeScript types in `types/`
- MongoDB database via Docker
- API routes for user, course, auth, schedule, etc.
- Frontend pages for console, import, scraper, roster, enrollment, degrees
- Path aliases for all imports (see below)
- Monorepo pnpm scripts (see below)
- API calls via React hooks/utilities (see below)


## Documentation Update Workflow
- Documentation is updated by the agent when prompted by the user
- Change detection and updates are performed only when requested
- Documentation is validated for accuracy and completeness after each update
- All documentation must align with `.github/instructions/requirements.md` (source of truth)


## How It Works
- Backend serves REST API via Express, connects to MongoDB
- Frontend communicates with backend via API calls using hooks/utilities
- Docker Compose manages app and database containers
- Shared types ensure type safety across backend and frontend
- All imports use path aliases (`@/`, `@app-types`)

## Path Aliases
- Use `@/` for frontend imports (e.g., `import { apiFetch } from "@/lib/utils"`)
- Use `@app-types` for shared types (e.g., `import type { Course } from "@app-types/course.types"`)
- See `frontend/tsconfig.app.json` and `backend/tsconfig.json` for alias configuration.

## Monorepo Scripts
### Root (`package.json`)
- `pnpm dev` - Start all dev servers
- `pnpm build` - Build all packages
- `pnpm lint` - Lint all packages
- `pnpm format` - Format all packages

### Backend (`backend/package.json`)
- `pnpm dev` - Start backend server
- `pnpm build` - Build backend
- `pnpm test` - Run backend tests
- `pnpm scrape:courses` - Scrape courses
- `pnpm mongo` - Start MongoDB

### Frontend (`frontend/package.json`)
- `pnpm dev` - Start frontend Vite dev server
- `pnpm build` - Build frontend
- `pnpm test` - Run frontend tests

> **Note:** There are no scripts named `test:e2e` or `test:integration` unless explicitly added.

## Workspace Conventions
- Always use path aliases for imports (`@/`, `@app-types`)
- Use provided hooks/utilities for API calls
- Register new pages in `routes.tsx`
- Only run documented pnpm scripts
```typescript
// Express server entrypoint
// backend/src/index.ts
import express from 'express';
const app = express();
app.listen(process.env.PORT || 8050);
```

## Dependencies
- External: `express@4.x`, `react@18.x`, `mongoose@6.x`, `vite@4.x`, `playwright@1.x`, `tailwindcss@3.x`, `docker`
- Internal: Shared types in `types/`

## Edge Cases & Gotchas
- Environment variables must be set for DB and auth
- Docker Compose overrides some .env values
- Shared types must be kept in sync

## Testing
- Playwright for backend tests
- Manual and automated frontend tests

## Related Documentation
- See also: `api-routes.md`, `database.md`, `frontend-architecture.md`, `deployment.md`, `requirements.md`
