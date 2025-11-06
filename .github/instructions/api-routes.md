---
applyTo: 'backend/src/**'
lastUpdated: '2025-11-05'
relatedFiles: ['backend/src/auth/auth.router.ts', 'backend/src/users/user.router.ts', 'backend/src/courses/course.router.ts', 'backend/src/course-sections/sections.router.ts', 'backend/src/import/import.router.ts', 'backend/src/schedule/schedule.router.ts', 'backend/src/programs/programs.route.ts', 'backend/src/health/health.router.ts', 'backend/src/date/date.routes.ts', 'backend/src/openapi/openapi.router.ts', 'backend/src/scraper/scraper.router.ts']
---


# API Routes (Refactor Migration)

## Purpose
Documents all REST API endpoints, request/response formats, and related middleware for the new modular architecture. All routes must comply with migration checklists and atomic commit requirements.

## Location
- Backend modules: `backend/src/{auth,users,scraper,schedule,import,grades,programs,course-sections,courses,plan}`

## Key Concepts (Refactor)
- Modular routers: Each domain has its own router file (e.g., `auth.router.ts`, `user.router.ts`)
- Shared DTOs/types only in `types/`; backend-only models/types in module folders
- Zod schemas and validation middleware required for all API endpoints
- Barrel files are abolished; all imports must be direct
- JWT authentication for protected routes
- All migration steps tracked by checklists in `.github/refactor/*.md`

## How It Works (Post-Migration)
- Each module has its own router, service, models, and schemas
- Endpoints use Express route handlers and validation middleware
- All imports use path aliases (`@/`, `@app-types`)

## Path Aliases
- Use `@app-types` for shared DTOs/types (e.g., `import type { CourseDTO } from "@app-types/course.types"`)
- Backend modules import their own models/types directly
- See `backend/tsconfig.json` for alias configuration.

## Example Endpoints
### POST /api/auth/login
**Purpose:** User login
**Authentication:** None
**Request:**
```typescript
{
  email: string;
  password: string;
}
```
**Response (200):**
```typescript
{
  token: string;
  user: UserProfileDTO;
}
```
**Middleware:** Zod validation middleware
**Implementation:** `backend/src/auth/auth.router.ts:16`

### GET /api/users
**Purpose:** List users
**Authentication:** Required (JWT)
**Response (200):** Array of UserProfileDTO
**Implementation:** `backend/src/users/user.router.ts:57`

... (more endpoints documented in full file)

## Dependencies
- External: `express`, `jsonwebtoken`, `zod`
- Internal: Middleware, shared DTOs/types

## Edge Cases & Gotchas
- All endpoints must use Zod validation middleware
- Barrel files must be removed atomically with import refactoring
- Auth routes bypass JWT for login

## Testing
- Playwright API tests in each module (e.g., `backend/src/users/user.service.test.ts`)
- All migration checklists require tests to pass before and after refactoring

## Related Documentation
- See also: `.github/refactor/*.md` (migration checklists)
- See also: `authentication.md`, `business-logic.md`, `frontend-integration.md`, `architecture.md`, `requirements.md`
