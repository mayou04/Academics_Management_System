# Migration Summary: Refactor Alignment with Open Issues

This document summarizes the updates made to all migration checklists in `.github/refactor` to ensure every open issue and requirement from `.github/issues` is fully addressed.

## Key Changes & New Requirements

- **Course Catalog & Sections**
  - Multi-criteria search (department, number, credits, SBCs, description, requisites)
  - Classie evaluation links
  - Robust import logic: instructor creation, HTBA/time parsing, upserts/deletes, error handling
- **Import Data**
  - Degree requirements YAML supports AST logic, partial import with error reporting, versioning
  - Academic calendar import allows overwrite with warning
- **User Profile**
  - Displays all info: standing, holds, waived conflicts, GPA/credits, class schedule by term, admission/degree status
  - Audit log with role-based author masking
  - Registration holds (advisor/registrar scope)
- **Registration & Schedule**
  - Enforces schedule windows, class capacity, prerequisites/corequisites/anti-requisites (with waivers and post-term checks), time conflicts, registration holds, waitlists (FIFO, auto-promotion, override)
  - All registration actions are logged
- **Degree Programs**
  - Major/minor declaration limits (2 majors, 3 minors)
  - Approval workflow, admission requirements, calendar dependencies
  - Waiver logic and audit log for all actions
- **Grading**
  - Rosters show grades, instructors submit grades, handle incompletes, all changes logged
- **Auto-Planner**
  - Validates plans, highlights non-required classes, supports manual/auto plan editing
- **Date Service**
  - Real/manual date modes, event-driven updates, auto-advance features
- **Authentication**
  - Google auth covered in migration and test plans
- **System Usability**
  - All features are testable, with clear error/warning flows and robust audit logging

## Checklist Improvements

- All checklists now require:
  - Atomic commits for each migration step
  - Full test coverage (unit, integration, manual smoke tests)
  - Explicit mapping of checklist items to open issues and acceptance criteria
  - Cross-references for features spanning multiple modules

## Verification

- Every open issue in `.github/issues` is now mapped to a migration checklist item in `.github/refactor`.
- All edge cases, error handling, and role-based UI/logic are covered.
- Migration workflow is now robust, testable, and aligned with requirements.

---

**This summary should be reviewed by all contributors before proceeding with further migration work.**
