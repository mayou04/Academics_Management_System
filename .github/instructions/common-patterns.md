---
applyTo: '**'
lastUpdated: '2025-11-04'
relatedFiles: ['backend/src/', 'frontend/src/', 'types/']
---


# Common Patterns

## Purpose
Documents code conventions, idioms, and best practices used across the monorepo. Documentation is updated by the agent when prompted by the user, not automatically.

## Location
- Backend: `backend/src/`
- Frontend: `frontend/src/`
- Shared: `types/`

## Key Concepts
- Feature-based folder structure
- Separation of routers, services, models
- Shared TypeScript types
- React hooks and context
- API client abstraction
- Documentation is validated for accuracy and completeness after every update
- All documentation must align with `.github/instructions/requirements.md` (source of truth)

## How It Works
- Backend features in `src/features/`
- Frontend pages in `src/pages/`, components in `src/components/`
- Shared types imported as needed
- Change detection and updates are performed only when requested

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
