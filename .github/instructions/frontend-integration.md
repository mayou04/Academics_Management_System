---
applyTo: 'frontend/src/**'
lastUpdated: '2025-11-04'
relatedFiles: ['frontend/src/lib/', 'frontend/src/hooks/', 'frontend/src/context/']
---

# Frontend Integration

## Purpose
Documents how the frontend communicates with the backend API, including API client, hooks, and context usage.

## Location
- Primary: `frontend/src/lib/`
- Related: `frontend/src/hooks/`, `frontend/src/context/`

## Key Concepts
- API client for HTTP requests
- Custom hooks for data fetching
- Context for user/session state
- Vite dev proxy for API calls

## How It Works
- API client uses base URL from env var
- JWT token sent in Authorization header
- Hooks fetch and cache data from backend

## Code Example
```typescript
// API client usage
// frontend/src/lib/api.ts
const courses = await api.get<Course[]>("/courses");
```

## Dependencies
- External: `axios`, `react`
- Internal: Shared types

## Edge Cases & Gotchas
- API errors must be handled in hooks
- Proxy config required for local dev

## Testing
- Manual API call tests

## Related Documentation
- See also: `api-routes.md`, `authentication.md`, `state-management.md`
