---
applyTo: '**'
lastUpdated: '2025-11-04'
relatedFiles: ['backend/playwright.config.ts', 'backend/tests/', 'frontend/src/']
---

# Testing

## Purpose
Documents test strategy, tools, and coverage for backend and frontend.

## Location
- Backend: `backend/tests/`, `backend/playwright.config.ts`
- Frontend: `frontend/src/`

## Key Concepts
- Playwright for backend API tests
- Manual and automated frontend tests
- Test coverage and reporting

## How It Works
- Playwright config in backend
- Tests in `backend/tests/`
- Frontend tests colocated with components/hooks

## Code Example
```typescript
// Playwright test
// backend/tests/user.test.ts
import { test, expect } from '@playwright/test';
test('user login', async () => {
  // ...test logic...
});
```

## Dependencies
- External: `@playwright/test`, `jest`, `react-testing-library`

## Edge Cases & Gotchas
- Backend and frontend tests run separately
- Playwright config must match API routes

## Testing
- Run `pnpm test` in backend/frontend

## Related Documentation
- See also: `api-routes.md`, `business-logic.md`, `frontend-architecture.md`
