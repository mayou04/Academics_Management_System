---
applyTo: 'backend/src/**'
lastUpdated: '2025-11-05'
relatedFiles: ['backend/src/users/user.service.ts', 'backend/src/courses/course.service.ts', 'backend/src/programs/programs.service.ts', 'backend/src/schedule/schedule.service.ts']
---


# Business Logic (Refactor Migration)

## Purpose
Documents the new modular business logic architecture for SAM, including service/model/schema/router structure, DTO/model separation, validation, and migration workflow.

## Location
- Backend modules: `backend/src/{auth,users,scraper,schedule,import,grades,programs,course-sections,courses,plan}`

## Key Concepts (Refactor)
- Each domain is a separate module with:
  - `service.ts` (business logic)
  - `models.ts` (backend-only types)
  - `schemas.ts` (Zod validation)
  - `router.ts` (Express router)
- Shared DTOs/types live in `types/` (only DTOs, not backend models)
- Barrel files are abolished; all imports must be direct
- Validation middleware is required for all API endpoints
- All migration steps tracked by checklists in `.github/refactor/*.md`
- All changes must be atomic and tested

## How It Works (Post-Migration)
- Routers delegate to service methods
- Services handle DB queries, validation, and business rules
- Models define backend-only types (not shared DTOs)
- Zod schemas validate all input/output
- Validation middleware enforces schemas on all routes

## Migration Workflow
Each module migration follows a checklist:
1. Test Suite Setup: Create/expand test files, ensure coverage before refactoring
2. Type Architecture: Move backend-only types to module, keep DTOs in shared types, remove barrels
3. Zod Schemas: Add/expand schemas and validation middleware
4. Import Refactoring: Refactor all imports, remove barrels, fix build errors
5. Service Layer Refactoring: Refactor for clarity, error handling, add JSDoc
6. Router/Controller Integration: Use validation middleware, test endpoints
7. Verification: Run full test suite, type checking, manual smoke tests

## Code Example
```typescript
// User service (modular)
// backend/src/users/user.service.ts
import { UserModel } from './user.models';
import { UserProfileDTO } from '@app-types/user.types';
export async function getUserById(id: string): Promise<UserProfileDTO> {
  // ...fetch user from DB and map to DTO...
}
```
```typescript
// Zod schema and validation middleware
// backend/src/users/user.schemas.ts
import { z } from 'zod';
export const UserProfileDTOSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(1),
});
```

## Dependencies
- External: `mongoose`, `zod`, `express`
- Internal: Shared DTOs/types in `types/`, backend-only models in module folders

## Edge Cases & Gotchas
- Validation errors handled via middleware
- Service methods must check permissions
- Barrel files must be removed atomically with import refactoring
- All migrations must be tested before merging

## Testing
- Unit tests in each module (e.g., `backend/src/users/user.service.test.ts`)
- All migration checklists require tests to pass before and after refactoring

## Related Documentation
- See also: `.github/refactor/*.md` (migration checklists)
- See also: `api-routes.md`, `database.md`, `authentication.md`, `architecture.md`, `requirements.md`
