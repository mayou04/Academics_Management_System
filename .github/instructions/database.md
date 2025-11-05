---
applyTo: 'backend/src/db/**'
lastUpdated: '2025-11-04'
relatedFiles: ['backend/src/db/user.schema.ts', 'backend/src/db/course.schema.ts', 'backend/src/db/plan.schema.ts', 'backend/src/db/semester.schema.ts', 'backend/src/db/requisite.schema.ts', 'backend/src/db/academic.schema.ts']
---

# Database Schemas

## Purpose
Documents all Mongoose schemas, relationships, and seeding logic.

## Location
- Primary: `backend/src/db/`

## Key Concepts
- User, Student, Instructor, AcademicAdvisor, Registrar schemas
- Course, CourseSection, GradeEntry, SBC, Grade, Location, CourseGroup, CoursePermission
- Plan, Semester, AcademicRecord, UniversityRequirement, Program, etc.
- Requisite tree nodes for course requirements

## How It Works
- Each schema defined via Mongoose
- Relationships via references and discriminator keys
- Seeding via import scripts

## Example: User Schema
**Location:** `backend/src/db/user.schema.ts`
**Fields:**
- `email` (String, required, unique)
- `passwordHash` (String, required)
- `role` (String, enum)
- ...
**Relationships:**
- Student, Instructor, Advisor, Registrar (discriminators)

## Example: Course Schema
**Location:** `backend/src/db/course.schema.ts`
**Fields:**
- `courseId` (String, required, unique)
- `title` (String, required)
- ...
**Relationships:**
- CourseSection, GradeEntry, etc.

## Dependencies
- External: `mongoose@6.x`
- Internal: Shared types

## Edge Cases & Gotchas
- Discriminator keys for user types
- Requisite tree structure for requirements

## Testing
- Seeding via import endpoints
- Manual DB inspection

## Related Documentation
- See also: `api-routes.md`, `business-logic.md`, `authentication.md`
