---
applyTo: 'frontend/src/**'
lastUpdated: '2025-11-04'
relatedFiles: ['frontend/src/pages/', 'frontend/src/components/', 'frontend/src/hooks/', 'frontend/src/context/']
---

# Frontend Architecture

## Purpose
Documents the React component hierarchy, routing, and state management.

## Location
- Primary: `frontend/src/pages/`, `frontend/src/components/`
- Related: `frontend/src/hooks/`, `frontend/src/context/`

## Key Concepts
- Route components in `pages/`
- Reusable UI components in `components/`
- Custom hooks and context for state
- Vite for build and dev server

## How It Works
- React Router defines app routes
- Context and hooks manage global state
- Components render data from API

## Code Example
```typescript
// Example route
// frontend/src/pages/console/ConsolePage.tsx
<Route path="scraper" element={<ScraperCatalogTab />} />
```

## Dependencies
- External: `react`, `react-router-dom`, `tailwindcss`, `vite`
- Internal: Shared types

## Edge Cases & Gotchas
- Route protection for authenticated pages
- Context must be provided at top level

## Testing
- Manual and automated tests

## Related Documentation
- See also: `frontend-integration.md`, `state-management.md`, `ui-components.md`
