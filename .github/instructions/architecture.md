---
applyTo: '**'
lastUpdated: '2025-11-04'
relatedFiles: ['backend/src/index.ts', 'frontend/src/', 'infra/compose.yml']
---


# System Architecture

## Purpose
Describes the overall design and data flow of the Binary Trees course management system, including backend, frontend, and infrastructure.

## Location
- Backend: `backend/src/index.ts`
- Frontend: `frontend/src/`
- Infra: `infra/compose.yml`

## Key Concepts
- Monorepo with Express.js backend and React.js frontend
- Shared TypeScript types in `types/`
- MongoDB database via Docker
- API routes for user, course, auth, schedule, etc.
- Frontend pages for console, import, scraper, roster, enrollment, degrees


## Documentation Update Workflow
- Documentation is updated by the agent when prompted by the user
- Change detection and updates are performed only when requested
- Documentation is validated for accuracy and completeness after each update
- All documentation must align with `.github/instructions/requirements.md` (source of truth)

## How It Works
- Backend serves REST API via Express, connects to MongoDB
- Frontend communicates with backend via API calls
- Docker Compose manages app and database containers
- Shared types ensure type safety across backend and frontend

## Code Examples
```typescript
// Express server entrypoint
// backend/src/index.ts
import express from 'express';
const app = express();
app.listen(process.env.PORT || 8050);
```

## Dependencies
- External: `express@4.x`, `react@18.x`, `mongoose@6.x`, `vite@4.x`, `playwright@1.x`, `tailwindcss@3.x`, `docker`
- Internal: Shared types in `types/`

## Edge Cases & Gotchas
- Environment variables must be set for DB and auth
- Docker Compose overrides some .env values
- Shared types must be kept in sync

## Testing
- Playwright for backend tests
- Manual and automated frontend tests

## Related Documentation
- See also: `api-routes.md`, `database.md`, `frontend-architecture.md`, `deployment.md`, `requirements.md`
