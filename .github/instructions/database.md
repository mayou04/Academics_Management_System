---
applyTo: 'backend/src/db/**'
lastUpdated: '2025-11-05'
relatedFiles: ['backend/src/db/user.schema.ts', 'backend/src/db/course.schema.ts', 'backend/src/db/plan.schema.ts', 'backend/src/db/semester.schema.ts', 'backend/src/db/requisite.schema.ts', 'backend/src/db/academic.schema.ts']
---


# Database Schemas (Refactor Migration)

## Purpose
Documents all Mongoose schemas, relationships, and seeding logic for the new modular architecture. All models must comply with migration checklists and atomic commit requirements.

## Location
- Backend modules: `backend/src/{auth,users,scraper,schedule,import,grades,programs,course-sections,courses,plan}`

## Key Concepts (Refactor)
- Modular model boundaries: Each domain has its own models file (e.g., `user.models.ts`, `course.models.ts`)
- Shared DTOs/types only in `types/`; backend-only models/types in module folders
- Zod schemas and validation middleware required for all API endpoints
- Barrel files are abolished; all imports must be direct
- All migration steps tracked by checklists in `.github/refactor/*.md`

## How It Works (Post-Migration)
- Each module defines its own Mongoose schemas and backend-only models
- Relationships via references and discriminator keys
- Seeding via import scripts and endpoints

## Example: User Model
**Location:** `backend/src/users/user.models.ts`
**Fields:**
- `_id` (String, required, unique)
- `email` (String, required, unique)
- `passwordHash` (String, required)
- `role` (String, enum)
- ...
**Relationships:**
- Student, Instructor, Advisor, Registrar (discriminators)

## Example: Course Model
**Location:** `backend/src/courses/course.models.ts`
**Fields:**
- `courseId` (String, required, unique)
- `title` (String, required)
- ...
**Relationships:**
- CourseSection, GradeEntry, etc.

## Dependencies
- External: `mongoose@6.x`, `zod`
- Internal: Shared DTOs/types in `types/`, backend-only models in module folders

## Edge Cases & Gotchas
- Barrel files must be removed atomically with import refactoring
- Discriminator keys for user types
- Requisite tree structure for requirements
- All migrations must be tested before merging

## Testing
- Seeding via import endpoints
- Manual DB inspection
- All migration checklists require tests to pass before and after refactoring

## Related Documentation
- See also: `.github/refactor/*.md` (migration checklists)
- See also: `api-routes.md`, `business-logic.md`, `authentication.md`, `architecture.md`, `requirements.md`
