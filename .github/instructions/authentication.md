---
applyTo: 'backend/src/auth/**'
lastUpdated: '2025-11-04'
relatedFiles: ['backend/src/auth/auth.router.ts', 'backend/src/auth/auth.service.ts', 'backend/src/users/user.router.ts']
---

# Authentication

## Purpose
Documents the authentication flow, JWT usage, middleware, and user roles.

## Location
- Primary: `backend/src/auth/auth.router.ts`
- Related: `backend/src/auth/auth.service.ts`, `backend/src/users/user.router.ts`

## Key Concepts
- JWT-based authentication
- Login, logout, verify endpoints
- Middleware for protected routes
- User roles: student, instructor, advisor, registrar

## How It Works
- Login issues JWT token
- Protected routes require JWT in Authorization header
- Middleware validates token and attaches user to request

## Code Example
```typescript
// Login endpoint
// backend/src/auth/auth.router.ts
router.post('/login', async (req, res) => {
  // ...login logic...
});
```

## Dependencies
- External: `jsonwebtoken`, `express`
- Internal: User model, middleware

## Edge Cases & Gotchas
- JWT secret must be set in .env
- Bypass login for testing

## Testing
- Playwright API tests for login/logout/verify

## Related Documentation
- See also: `api-routes.md`, `business-logic.md`, `frontend-integration.md`
