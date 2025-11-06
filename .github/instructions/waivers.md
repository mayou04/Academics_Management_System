---
applyTo: "**"
lastUpdated: "2025-11-04"
relatedFiles:
  [
    "backend/src/programs/programs.service.ts",
    "backend/src/requisites/requisite.service.ts",
  ]
---

# Waiver System - Implementation Approach

## Purpose

Documents how SAM handles waivers for admission requirements, degree requirements, and prerequisites per requirements.md.

## Key Principle: Waivers are NOT Separate Objects

Per requirements.md and project design decisions, **waivers are recorded in audit logs as notes**, not stored as separate Waiver database objects (except for degree requirement waivers granted by registrars).

## Three Types of Waivers

### 1. Admission Requirement Waivers (Advisor)

**Workflow:**

1. Student declares a restricted major/minor (e.g., CSE major with GPA requirement)
2. System checks admission requirements WITHOUT considering any waivers
3. If requirements NOT met:
   - Declaration is still created and sent to advisors
   - Message informs student that advisors will review
4. Advisor reviews declaration
5. Advisor can approve despite unsatisfied requirements
   - Approval **implicitly waives** the admission requirements
   - When approving, system re-checks requirements to determine if waiver occurred
   - System creates audit log entry with:
     - `action: LogAction.DECLARE_PROGRAM`
     - `note: "Advisor approved declaration"` (or note about waived requirements if applicable)
     - `performingUser: advisorId`
     - `student: studentId`
6. Program added to student's academic record

**Implementation Status:**

- ✅ Admission requirement checking (without waivers) - `programs.service.ts::checkAdmissionRequirements()`
- ✅ Declaration creation - `programs.service.ts::declareProgram()`
- ⏳ Advisor approval endpoints - TODO
- ⏳ Audit log creation on approval - TODO

**Code Location:**

- `backend/src/programs/programs.service.ts` - See `checkAdmissionRequirements()` and TODO comments

### 2. Degree Requirement Waivers (Registrar)

**Workflow:**

1. Registrar identifies a course that can be waived for a student
2. Registrar creates a Waiver object:
   ```typescript
   {
     type: WaiverType.DEGREEREQUIREMENT,
     description: "Waived CSE316 for transfer student",
     grantedByUser: registrarSBU_ID,
     grantedAt: new Date(),
     target: { courseCode: "CSE316" },
     note: "Student completed equivalent course at previous institution"
   }
   ```
3. Waiver added to student's `academicRecord.degreeRequirementWaivers`
4. System creates virtual StudentSemesterEntry treating course as completed with grade "B"
5. Waived course counts toward:
   - ✅ Major-specific requirements (e.g., "12 credits of upper-division CSE")
   - ✅ Prerequisite/corequisite checks for other courses
   - ❌ University minimum credits for graduation
   - ❌ GPA calculations

**Implementation Status:**

- ✅ Virtual course entry creation - `requisite.service.ts::createVirtualCourseEntryFromWaiver()`
- ✅ Waiver filtering - `requisite.service.ts::getWaivedCourses()`
- ✅ Integration with prerequisite checking - `requisite.service.ts::validateStudentSchedule()`
- ✅ Tests - `backend/src/requisites/tests/requisite.test.ts` (6 waiver tests, all passing)
- ⏳ Registrar UI to create waivers - TODO
- ⏳ Audit log creation when waiver granted - TODO

**Code Location:**

- `backend/src/requisites/requisite.service.ts` - See `createVirtualCourseEntryFromWaiver()` and related functions

### 3. Prerequisite/Corequisite Waivers (Advisor/Registrar)

**Workflow:**
Similar to degree requirement waivers, but with `type: WaiverType.PREREQUISITE` or `WaiverType.COREQUISITE`.

**Implementation Status:**

- ✅ Technical infrastructure (reuses degree requirement waiver code)
- ⏳ Request/approval workflow - TODO
- ⏳ UI - TODO

## How Waivers Work Technically

### Virtual Course Entries

When evaluating requisites, the system:

1. Fetches student's completed courses from academic record
2. Fetches student's degree requirement waivers
3. Converts waivers to "virtual" StudentSemesterEntry objects:
   ```typescript
   {
     _id: `waiver-${waiver._id}`,
     courseSection: {
       course: {
         courseCode: "CSE316",
         department: "CSE",
         credits: 3,
         // ... full course data from database
       }
     },
     status: EnrollmentStatus.COMPLETED,
     gradeSymbol: "B"  // Passing grade
   }
   ```
4. Merges virtual entries with real completed courses
5. Evaluates requisites against combined list

### Audit Log Entries

Program declarations and waivers generate audit log entries:

```typescript
// For program declaration approval (with or without waiver)
{
  action: LogAction.DECLARE_PROGRAM,
  note: "Advisor approved declaration" // or "Advisor approved despite unsatisfied admission requirements"
  performingUser: userId,
  student: studentId,
  target: {
    programId: "...",
    programName: "Computer Science"
  }
}

// For degree requirement waivers (registrar)
{
  action: LogAction.WAIVE_DEGREE_REQ,
  note: "Detailed explanation of what was waived and why",
  performingUser: userId,
  student: studentId,
  target: {
    courseCode: "CSE316",
    // other relevant data
  },
  createdAt: new Date()
}
```

## Testing

All waiver functionality is tested in `backend/src/requisites/tests/requisite.test.ts`:

- ✅ Waived course satisfies prerequisite
- ✅ Waived course counts toward QUERY requisite (credit requirements)
- ✅ Multiple waivers satisfy AND requisite
- ✅ Waivers mixed with real completed courses
- ✅ Non-course waiver types ignored (TIMECONFLICT)
- ✅ Invalid waivers ignored (missing courseCode)

**Test Results:** 31/31 passing (100% success rate)

## Future Work (TODO)

### Advisor Approval Endpoints (High Priority)

```
GET /programs/declarations/pending - Get pending declarations for authenticated advisor
PATCH /programs/declarations/:id/approve - Approve declaration (implicitly waive admission reqs if needed)
PATCH /programs/declarations/:id/deny - Deny declaration with reason
```

### Registrar Waiver Management (Medium Priority)

```
POST /waivers/degree-requirement - Create degree requirement waiver
POST /waivers/prerequisite - Create prerequisite waiver
GET /waivers/student/:sbuId - Get all waivers for a student
DELETE /waivers/:waiverId - Remove waiver
```

### Frontend UI (Lower Priority)

- Advisor view: Pending declaration requests with admission requirement status
- Registrar view: Waiver creation form
- Student view: View own waivers in profile

## Related Documentation

- `.github/instructions/requirements.md` - Section 3 (Degree Requirements) and Section 4 (Student Profiles)
- `backend/src/programs/programs.service.ts` - Program declaration logic
- `backend/src/requisites/requisite.service.ts` - Requisite evaluation engine
- `types/enums.ts` - LogAction and WaiverType enums
- `types/academicRecord.types.ts` - Waiver schema

## Important Notes

1. **No explicit waiver requests** - When student fails admission requirements, declaration is created anyway and sent to advisors
2. **Approval = Implicit waiver** - Advisor approving despite unmet requirements is the waiver mechanism
3. **Audit log is the record** - No need to query separate Waiver collection for admission waivers
4. **Registrar waivers ARE objects** - Degree requirement waivers need to persist to affect prerequisite checking
5. **Grade "B" for waivers** - Virtual course entries use passing grade "B" to satisfy requirements
