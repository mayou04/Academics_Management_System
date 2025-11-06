---


# Common Patterns (Refactor Migration)

## Purpose
Documents code conventions, idioms, and best practices for the new modular architecture. All patterns must comply with the migration checklists and atomic commit requirements.

## Location
- Backend: `backend/src/{auth,users,scraper,schedule,import,grades,programs,course-sections,courses,plan}`
- Frontend: `frontend/src/`
- Shared DTOs/types: `types/`

## Key Patterns (Refactor)
- Modular folder structure: Each domain is a separate module with service/model/schema/router
- Shared DTOs/types only in `types/`; backend-only models/types in module folders
- Zod schemas and validation middleware required for all API endpoints
- Barrel files are abolished; all imports must be direct
- All migration steps tracked by checklists in `.github/refactor/*.md`
- All changes must be atomic and tested

## TypeScript Path Aliases
- Use `@/` for frontend imports (e.g., `import { apiFetch } from "@/lib/utils"`)
- Use `@app-types` for shared DTOs/types (e.g., `import type { CourseDTO } from "@app-types/course.types"`)
- Backend modules import their own models/types directly
- See `frontend/tsconfig.app.json` and `backend/tsconfig.json` for alias configuration.

## API Integration
- Use hooks: `useApiResourceState`, `useManualApiResource` from `frontend/src/hooks/api.ts`
- Use `apiFetch` utility from `frontend/src/lib/utils.ts`
- Do NOT use raw fetch; always use hooks/utilities
- Use `apiFetch` from `src/lib/utils.ts` for authenticated requests.
- Do not use raw `fetch` in React components.

## Routing and Page Registration
- Register new pages in `frontend/src/routes.tsx` using path aliases.
- Example:
  ```tsx
  import AutoPlannerPage from "@/pages/AutoPlannerPage";
  // ...
  {
    path: "autoplanner",
    element: <AutoPlannerPage />,
  }
  ```

## pnpm Scripts
- Only run scripts defined in package.json
- Common scripts:
  - `pnpm dev` (root/backend/frontend): start dev servers
  - `pnpm build` (root/backend/frontend): build packages
  - `pnpm lint` (root): lint all packages
  - `pnpm format` (root): format all packages
  - `pnpm scrape:courses` (backend): scrape courses
  - `pnpm mongo` (backend): start MongoDB
  - `pnpm test` (backend/frontend): run tests
> **Note:** There are no scripts named `test:e2e` or `test:integration` unless explicitly added.

## Testing
- Backend: `pnpm test` (unit tests)
- Frontend: `pnpm test` (unit tests)
- All migration checklists require tests to pass before and after refactoring
- Playwright config: see `backend/playwright.config.ts`

## Workspace Conventions (Refactor)
- Always use direct imports, no barrels
- Use Zod schemas and validation middleware for all API endpoints
- Register new pages in `routes.tsx`
- Only run documented pnpm scripts

## Code Example
```typescript
// Shared DTO usage
// types/user.types.ts
export interface UserProfileDTO {
  id: string;
  email: string;
  name: string;
}
```
```typescript
// Backend-only model usage
// backend/src/users/user.models.ts
export interface UserModel {
  _id: string;
  email: string;
  name: string;
  passwordHash: string;
}
```

## Dependencies
- External: `typescript`, `eslint`, `prettier`, `zod`

## Edge Cases & Gotchas
- Keep shared DTOs/types up to date
- Consistent naming and folder structure
- Barrel files must be removed atomically with import refactoring
- All migrations must be tested before merging

## Related Documentation
- See also: `.github/refactor/*.md` (migration checklists)
- See also: `architecture.md`, `frontend-architecture.md`, `business-logic.md`, `requirements.md`
