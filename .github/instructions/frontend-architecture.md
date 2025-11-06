---
applyTo: 'frontend/src/**'
lastUpdated: '2025-11-05'
relatedFiles: ['frontend/src/pages/', 'frontend/src/components/', 'frontend/src/hooks/', 'frontend/src/context/']
---


# Frontend Architecture (Refactor Migration)

## Purpose
Documents the React component hierarchy, routing, and state management for the new modular backend architecture. All API integration must comply with migration checklists and atomic commit requirements.

## Location
- Primary: `frontend/src/pages/`, `frontend/src/components/`
- Related: `frontend/src/hooks/`, `frontend/src/context/`

## Key Concepts (Refactor)
- Route components in `pages/`
- Reusable UI components in `components/`
- Custom hooks and context for state
- Vite for build and dev server
- Path aliases for all imports (see below)
- API calls via React hooks/utilities (see below)
- Backend is modular: each domain has its own router, service, models, and schemas
- Shared DTOs/types only in `types/`; backend-only models/types in module folders

## How It Works (Post-Migration)
- React Router defines app routes (see `src/routes.tsx`)
- Context and hooks manage global state
- Components render data from API using hooks/utilities
- All imports use path aliases (`@/`, `@app-types`)
- API endpoints use Zod validation middleware and direct imports (no barrels)

## Path Aliases
- Use `@/` for frontend imports (e.g., `import { apiFetch } from "@/lib/utils"`)
- Use `@app-types` for shared DTOs/types (e.g., `import type { CourseDTO } from "@app-types/course.types"`)
- See `frontend/tsconfig.app.json` for alias configuration.

## API Integration Patterns
- Use provided hooks for API calls:
  - `useApiResourceState(resource: string)`
  - `useManualApiResource(resource: string)`
- Use `apiFetch` for custom requests:
  ```typescript
  // src/lib/utils.ts
  import { apiFetch } from "@/lib/utils";
  const result = await apiFetch("/api/plan", { method: "POST", body: {...} });
  ```
- Do NOT use raw fetch; always use hooks/utilities.

## Workspace Conventions (Refactor)
- Always use path aliases for imports (`@/`, `@app-types`)
- Use provided hooks/utilities for API calls
- Register new pages in `routes.tsx`
- Only run documented pnpm scripts

## Routing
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

## Code Example
```typescript
// Example route
// frontend/src/pages/console/ConsolePage.tsx
<Route path="scraper" element={<ScraperCatalogTab />} />
```

## Dependencies
- External: `react`, `react-router-dom`, `tailwindcss`, `vite`
- Internal: Shared DTOs/types in `types/`

## Edge Cases & Gotchas
- Route protection for authenticated pages
- Context must be provided at top level
- All API endpoints must use Zod validation middleware and direct imports

## Testing
- Manual and automated tests
- All migration checklists require tests to pass before and after refactoring

## Related Documentation
- See also: `.github/refactor/*.md` (migration checklists)
- See also: `frontend-integration.md`, `state-management.md`, `ui-components.md`, `architecture.md`, `requirements.md`
