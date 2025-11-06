---
applyTo: '**'
lastUpdated: '2025-11-05'
relatedFiles: ['backend/src/index.ts', 'frontend/src/', 'infra/compose.yml']
---



# System Architecture (Refactor Migration)

## Purpose
Describes the new modular architecture and migration plan for the SBU Academics Management (SAM) system, including backend, frontend, and infrastructure. This document reflects the migration to the `.github/refactor` architecture.

## Location
- Backend: `backend/src/`
- Frontend: `frontend/src/`
- Infra: `infra/compose.yml`

## Key Concepts (Refactor)
- Modular backend: Each domain (auth, user profile, scraper, registration, import, GPA, degree programs, course sections, course catalog, auto-planner) is a separate module with its own service, models, schemas, and router.
- Shared DTOs/types in `types/` (only DTOs, not backend models)
- Backend-only types/models live in their respective module folders (e.g., `backend/src/auth/auth.models.ts`)
- Zod schemas for validation in each module (e.g., `auth.schemas.ts`, `user.schemas.ts`)
- Validation middleware for all routes
- Barrel files are being abolished; all imports should be direct
- All migration steps tracked by checklists in `.github/refactor/*.md`
- All changes must be atomic and tested (see migration checklists)

## Migration Workflow
Each module migration follows a checklist:
1. **Test Suite Setup:** Create/expand test files, ensure coverage before refactoring
2. **Type Architecture:** Move backend-only types to module, keep DTOs in shared types, remove barrels
3. **Zod Schemas:** Add/expand schemas and validation middleware
4. **Import Refactoring:** Refactor all imports, remove barrels, fix build errors
5. **Service Layer Refactoring:** Refactor for clarity, error handling, add JSDoc
6. **Router/Controller Integration:** Use validation middleware, test endpoints
7. **Verification:** Run full test suite, type checking, manual smoke tests

See `.github/refactor/*.md` for detailed checklists per module.

## How It Works (Post-Migration)
- Backend modules: `auth`, `users`, `scraper`, `schedule`, `import`, `grades`, `programs`, `course-sections`, `courses`, `plan/autoplanner`
- Each module has:
	- `service.ts` (business logic)
	- `models.ts` (backend-only types)
	- `schemas.ts` (Zod validation)
	- `router.ts` (Express router)
- Shared DTOs/types only in `types/`
- Validation middleware in `backend/src/middleware/validate.ts`
- All API endpoints use validation
- Frontend imports only DTOs from shared types

## Path Aliases
- Use `@/` for frontend imports (e.g., `import { apiFetch } from "@/lib/utils"`)
- Use `@app-types` for shared DTOs/types (e.g., `import type { CourseDTO } from "@app-types/course.types"`)
- Backend modules import their own models/types directly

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

## Workspace Conventions (Refactor)
- Always use direct imports, no barrels
- Use Zod schemas and validation middleware for all API endpoints
- Register new pages in `routes.tsx`
- Only run documented pnpm scripts

## Dependencies
- External: `express@4.x`, `react@18.x`, `mongoose@6.x`, `vite@4.x`, `playwright@1.x`, `tailwindcss@3.x`, `docker`, `zod@3.x`
- Internal: Shared DTOs/types in `types/`, backend-only models in module folders

## Edge Cases & Gotchas
- Environment variables must be set for DB and auth
- Docker Compose overrides some .env values
- Shared DTOs/types must be kept in sync
- Barrel files must be removed atomically with import refactoring
- All migrations must be tested before merging

## Testing
- Playwright for backend tests
- Manual and automated frontend tests
- All migration checklists require tests to pass before and after refactoring

## Related Documentation
- See also: `.github/refactor/*.md` (migration checklists)
- See also: `api-routes.md`, `database.md`, `frontend-architecture.md`, `deployment.md`, `requirements.md`
