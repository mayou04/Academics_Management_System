---
applyTo: '**'
lastUpdated: '2025-11-05'
relatedFiles: ['infra/compose.yml', 'infra/Dockerfile', 'backend/.env', 'frontend/.env']
---


# Deployment (Refactor Migration)

## Purpose
Documents build and deployment process, including Docker and environment setup, for the new modular architecture. All deployment steps must comply with migration checklists and atomic commit requirements.

## Location
- Primary: `infra/compose.yml`, `infra/Dockerfile`
- Related: `.env` files

## Key Concepts (Refactor)
- Docker Compose for multi-service deployment
- Modular backend: each domain is a separate module with its own service, models, schemas, and router
- Environment variables for runtime config
- Build steps for backend and frontend
- All migration steps tracked by checklists in `.github/refactor/*.md`

## How It Works (Post-Migration)
- Build Docker images for app and mongo
- Set env vars in compose file
- Expose ports for app and database
- Backend modules are deployed together; all must pass tests before deployment

## Code Example
```yaml
# infra/compose.yml
services:
  app:
    build:
      context: ..
      dockerfile: infra/Dockerfile
    ports:
      - "8050:8050"
    environment:
      DB_NAME: app-db
      DB_HOST: mongo
      DB_PORT: 27017
  mongo:
    image: mongo:8.0.15
    ports:
      - "27017:27017"
```

## Dependencies
- External: `docker`, `pnpm`, `vite`, `express`, `react`, `zod`

## Edge Cases & Gotchas
- Docker Compose overrides .env values
- MongoDB volume persistence
- All backend modules must pass tests before deployment
- All migrations must be tested before merging

## Testing
- Run `docker compose up` and verify services
- All migration checklists require tests to pass before and after refactoring

## Related Documentation
- See also: `.github/refactor/*.md` (migration checklists)
- See also: `configuration.md`, `architecture.md`, `requirements.md`
