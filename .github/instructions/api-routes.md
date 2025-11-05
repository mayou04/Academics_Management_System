---
applyTo: 'backend/src/**'
lastUpdated: '2025-11-04'
relatedFiles: ['backend/src/auth/auth.router.ts', 'backend/src/users/user.router.ts', 'backend/src/courses/course.router.ts', 'backend/src/course-sections/sections.router.ts', 'backend/src/import/import.router.ts', 'backend/src/schedule/schedule.router.ts', 'backend/src/programs/programs.route.ts', 'backend/src/health/health.router.ts', 'backend/src/date/date.routes.ts', 'backend/src/openapi/openapi.router.ts', 'backend/src/scraper/scraper.router.ts']
---

# API Routes

## Purpose
Documents all REST API endpoints, request/response formats, and related middleware.

## Location
- Primary: `backend/src/`
- Related: See above


## Key Concepts
- Feature-based routers for users, auth, courses, sections, import, etc.
- Request validation via middleware
- JWT authentication for protected routes
- Path aliases for all imports (see below)
- Only use documented pnpm scripts for backend API testing


## How It Works
- Each feature has its own router file
- Endpoints use Express route handlers
- Middleware for validation and authentication
- All imports use path aliases (`@/`, `@app-types`)

## Path Aliases
- Use `@app-types` for shared types (e.g., `import type { Course } from "@app-types/course.types"`)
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
  user: User;
}
```
**Middleware:** validateRequest
**Implementation:** `backend/src/auth/auth.router.ts:16`

### GET /api/users
**Purpose:** List users
**Authentication:** Required (JWT)
**Response (200):** Array of users
**Implementation:** `backend/src/users/user.router.ts:57`

... (more endpoints documented in full file)

## Dependencies
- External: `express`, `jsonwebtoken`, `zod`
- Internal: Middleware, shared types

## Edge Cases & Gotchas
- Some endpoints require specific request schemas
- Auth routes bypass JWT for login

## Testing
- Playwright API tests in `backend/tests/`

## Related Documentation
- See also: `authentication.md`, `business-logic.md`, `frontend-integration.md`
