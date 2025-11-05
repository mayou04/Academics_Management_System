---
applyTo: 'backend/src/**'
lastUpdated: '2025-11-04'
relatedFiles: ['backend/src/users/user.service.ts', 'backend/src/courses/course.service.ts', 'backend/src/programs/programs.service.ts', 'backend/src/schedule/schedule.service.ts']
---

# Business Logic

## Purpose
Documents services, repositories, and validation logic for core features.

## Location
- Primary: `backend/src/features/`
- Related: See above

## Key Concepts
- Service files for users, courses, programs, schedule
- Validation via zod schemas and middleware
- Separation of concerns: routers vs services

## How It Works
- Routers delegate to service methods
- Services handle DB queries, validation, and business rules
- Repositories abstract DB access

## Code Example
```typescript
// User service
// backend/src/users/user.service.ts
export async function getUserById(id: string) {
  // ...fetch user from DB...
}
```

## Dependencies
- External: `mongoose`, `zod`
- Internal: Shared types, repositories

## Edge Cases & Gotchas
- Validation errors handled via middleware
- Service methods must check permissions

## Testing
- Unit tests in `backend/tests/`

## Related Documentation
- See also: `api-routes.md`, `database.md`, `authentication.md`
