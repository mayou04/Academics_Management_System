---
applyTo: '**'
lastUpdated: '2025-11-04'
relatedFiles: ['infra/compose.yml', 'infra/Dockerfile', 'backend/.env', 'frontend/.env']
---

# Deployment

## Purpose
Documents build and deployment process, including Docker and environment setup.

## Location
- Primary: `infra/compose.yml`, `infra/Dockerfile`
- Related: `.env` files

## Key Concepts
- Docker Compose for multi-service deployment
- Environment variables for runtime config
- Build steps for backend and frontend

## How It Works
- Build Docker images for app and mongo
- Set env vars in compose file
- Expose ports for app and database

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
- External: `docker`, `pnpm`, `vite`, `express`, `react`

## Edge Cases & Gotchas
- Docker Compose overrides .env values
- MongoDB volume persistence

## Testing
- Run `docker compose up` and verify services

## Related Documentation
- See also: `configuration.md`, `architecture.md`
