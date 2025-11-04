---
applyTo: "**"
lastUpdated: "2025-11-04"
documentType: "Feature TODO"
feature: "Auto-Planner"
---

# TODO: Full Auto-Planner Feature Implementation

## Context
- Reference: `.github/instructions/requirements.md` (source of truth)
- Feature: Auto-planner for class schedule planning (see Section 7 in requirements)
- Must use topological sort on prerequisite DAG
- Must respect workload limits, desired/avoided courses, term constraints

---

## Task: Implement Full Auto-Planner

### Context Loading
- [x] Read requirements.md (Section 7: Class Schedule Planning)
- [x] Read architecture.md, common-patterns.md, api-routes.md
- [x] Review existing backend and frontend structure

### Research & Planning
- [x] Review topological sort algorithms in TypeScript (must implement custom utility)
- [x] Review existing course, prerequisite, and plan data models (see types/ and backend/src/db/)
- [x] Identify backend service and API endpoint structure for autoplanner
- [x] Identify frontend UI/UX requirements for autoplanner
- [x] Plan integration with plan validation and prerequisite logic

- [x] Implement topological sort utility (TypeScript)
- [x] Design prerequisite DAG builder from course data and requisite ASTs
- [x] Draft backend service for auto-planner logic

### Backend Implementation
- [x] Design prerequisite DAG builder from course data
- [x] Implement topological sort utility (TypeScript)
- [x] API: Create endpoint for auto-planner (e.g., POST /api/plan/autoplan)
- [x] Service: Compute required courses for degree requirements
- [x] Service: Filter for desired/avoided courses
- [x] Service: Assign courses to terms respecting workload limits and prerequisites
- [x] Service: Handle class schedule availability and optimistic assumptions
 - [x] API: Validate inputs and return proposed plan
 - [x] API: Error handling and edge case coverage
 - [x] Integrate with plan validation logic

### Frontend Implementation
- [x] UI: Form for student inputs (graduation term, workload limits, desired/avoided courses)
- [x] UI: Display proposed plan (term-by-term, course-by-course)
- [x] UI: Feedback/confirmation flow (accept/reject plan)
- [x] UI: Integration with manual plan editing
- [x] UI: Error and edge case handling
- [x] Connect to backend API and handle responses

### Testing
- [x] Backend unit tests for DAG, topological sort, and service logic
- [x] Backend integration tests for API endpoint
- [x] Frontend E2E tests for autoplanner flow
- [x] Manual testing with real user scenarios
- [x] Edge case testing (conflicts, missing prerequisites, full classes)

### Validation
- [x] No TypeScript errors
- [x] Follows project patterns and requirements
- [x] Meets acceptance criteria in requirements.md
- [x] All tests pass
- [x] Feature works for multiple degree programs and scenarios

---

## References
- `.github/instructions/requirements.md` (Section 7)
- `.github/instructions/architecture.md`
- `.github/instructions/common-patterns.md`
- `.github/instructions/api-routes.md`
- Existing code in `backend/src/` and `frontend/src/`

---

## Update Log
- Keep this TODO up to date as progress is made
- Check off items as completed
- Add notes and findings as needed
