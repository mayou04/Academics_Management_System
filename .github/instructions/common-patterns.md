---

# Common Patterns

## Purpose
Documents code conventions, idioms, and best practices used across the monorepo. Documentation is updated by the agent when prompted by the user, not automatically.

## Location
- Backend: `backend/src/`
- Frontend: `frontend/src/`
- Shared: `types/`

## Key Patterns
- Feature-based folder structure (backend/src/features, frontend/src/pages/components)
- Path aliases for imports (`@/`, `@app-types`) (see below)
- API calls via React hooks/utilities (see below)
- Use pnpm scripts from package.json only (see below)

## TypeScript Path Aliases
- Use `@/` for frontend imports (e.g., `import { apiFetch } from "@/lib/utils"`)
- Use `@app-types` for shared types (e.g., `import type { Course } from "@app-types/course.types"`)
- See `frontend/tsconfig.app.json` and `backend/tsconfig.json` for alias configuration.

## Path Aliases
- Use `@/` for frontend imports (e.g., `import { apiFetch } from "@/lib/utils"`)
- Use `@app-types` for shared types (e.g., `import type { Course } from "@app-types/course.types"`)
- See `frontend/tsconfig.app.json` and `backend/tsconfig.json` for alias configuration.

### Backend (`backend/package.json`)
- `pnpm dev` - Start backend server
- `pnpm build` - Build backend
- `pnpm test` - Run backend tests
- `pnpm scrape:courses` - Scrape courses
## API Integration
- Use hooks: `useApiResourceState`, `useManualApiResource` from `frontend/src/hooks/api.ts`
- Use `apiFetch` utility from `frontend/src/lib/utils.ts`
- Do NOT use raw fetch; always use hooks/utilities
- Use `apiFetch` from `src/lib/utils.ts` for authenticated requests.
- Do not use raw `fetch` in React components.

## Routing and Page Registration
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

## Testing
- Backend: `pnpm test` (unit tests), `pnpm test:parser` (parser tests)
- Frontend: `pnpm test` (unit tests)
- No default E2E or integration test scripts unless added.
- Playwright config: see `backend/playwright.config.ts`

## Workspace Conventions
- Always use path aliases for imports (`@/`, `@app-types`)
- Use provided hooks/utilities for API calls
- Register new pages in `routes.tsx`
- Only run documented pnpm scripts

## Code Example
```typescript
// Shared type usage
// types/user.types.ts
export interface User {
  id: string;
  email: string;
  role: string;
}
```

## Dependencies
- External: `typescript`, `eslint`, `prettier`

## Edge Cases & Gotchas
- Keep shared types up to date
- Consistent naming and folder structure

## Testing
- Lint and format checks

## Related Documentation
- See also: `architecture.md`, `frontend-architecture.md`, `business-logic.md`, `requirements.md`

## Testing
- Lint and format checks

## Related Documentation
- See also: `architecture.md`, `frontend-architecture.md`, `business-logic.md`, `requirements.md`
