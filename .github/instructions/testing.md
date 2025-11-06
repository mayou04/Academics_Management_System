---
applyTo: '**'
lastUpdated: '2025-11-05'
relatedFiles: ['backend/playwright.config.ts', 'backend/tests/', 'frontend/src/']
---


# Testing (Refactor Migration)

## Purpose
Documents test strategy, tools, and coverage for backend and frontend in the new modular architecture. All tests must comply with migration checklists and atomic commit requirements.

## Location
- Backend: `backend/tests/`, `backend/playwright.config.ts`, module test files (e.g., `backend/src/users/user.service.test.ts`)
- Frontend: `frontend/src/`

## Key Concepts (Refactor)
- Playwright for backend API tests
- Manual and automated frontend tests
- Test coverage and reporting
- Each backend module has its own test file (see migration checklists)
- All migration steps tracked by checklists in `.github/refactor/*.md`

## How It Works (Post-Migration)
- Playwright config in backend
- Tests in `backend/tests/` and module test files
- Frontend tests colocated with components/hooks
- All modules must pass tests before merging or deployment

## Code Example
```typescript
// Playwright test
// backend/tests/user.test.ts
import { test, expect } from '@playwright/test';
test('user login', async () => {
  // ...test logic...
});
```
```typescript
// Module test file
// backend/src/users/user.service.test.ts
import { UserService } from './user.service';
describe('UserService', () => {
  // ...test cases...
});
```

## Dependencies
- External: `@playwright/test`, `jest`, `react-testing-library`, `zod`

## Edge Cases & Gotchas
- Backend and frontend tests run separately
- Playwright config must match API routes
- All modules must pass tests before merging or deployment

## Testing
- Run `pnpm test` in backend/frontend
- All migration checklists require tests to pass before and after refactoring

## Related Documentation
- See also: `.github/refactor/*.md` (migration checklists)
- See also: `api-routes.md`, `business-logic.md`, `frontend-architecture.md`, `architecture.md`, `requirements.md`
