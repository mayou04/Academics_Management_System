---
applyTo: '**'
lastUpdated: '2025-11-04'
relatedFiles: ['package.json', 'backend/package.json', 'frontend/package.json']
---

# Dependencies

## Purpose
Documents critical external and internal packages used in the monorepo.

## Location
- Primary: `package.json`, `backend/package.json`, `frontend/package.json`

## Key Concepts
- Express, React, Mongoose, Vite, Playwright, Tailwind
- Shared types via TypeScript
- pnpm for workspace management

## How It Works
- Dependencies managed via pnpm
- Shared types imported across backend/frontend

## Code Example
```json
// Example dependencies
{
  "express": "^4.18.2",
  "react": "^18.2.0",
  "mongoose": "^6.8.0"
}
```

## Dependencies
- External: See above
- Internal: Shared types

## Edge Cases & Gotchas
- Dependency versions must match across packages
- pnpm workspace symlinks

## Testing
- Run `pnpm install` and check for errors

## Related Documentation
- See also: `configuration.md`, `architecture.md`
