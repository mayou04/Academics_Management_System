# Course Registration Approval System Implementation

## Overview

This implementation adds comprehensive support for prerequisite waivers and time conflict approvals as specified in SAM sections 6.3-6.6.

## Components Created/Modified

### 1. Registration Service (`backend/src/course-sections/registration.service.ts`)

New service with the complete registration flow:

#### `registerForCourseSection(student, courseSectionId, requestWaiverIfNeeded)`

Main registration function that:

- Validates student academic record and checks for holds
- Finds or creates planned semester
- Validates prerequisites using `validateScheduleAgainstRecord`
- Checks course capacity and waitlist
- Detects time conflicts with existing schedule
- **Creates prerequisite waiver requests** if validation fails and student requests it
- **Creates time conflict approval requests** if conflicts detected and student requests it
- Completes registration if all checks pass

Returns:

```typescript
{
  success: boolean;
  message: string;
  requiresPrerequisiteWaiver?: boolean;
  prerequisiteWaiverRequestId?: string;
  requiresTimeConflictApproval?: boolean;
  timeConflictRequestId?: string;
}
```

#### `createPrerequisiteWaiverRequest(studentId, courseSectionId, course, errors)`

- Creates a `Waiver` record with type `PREREQUISITE`
- Finds department-level advisors for the course's department
- Adds request to advisors' `permissionRequests` arrays
- Adds waiver to student's academic record

#### `createTimeConflictRequest(studentId, requestedSectionId, conflictingSectionId, course)`

- Creates a `CoursePermission` record with both section IDs
- Finds instructors for **both** conflicting sections
- Finds department-level advisor for the department
- Adds request to all parties' `permissionRequests` arrays
- Uses `approvals: Map<string, boolean>` to track multi-party approval

#### `handlePrerequisiteWaiverApproval(waiverId, approverId, approved)`

- If approved: marks waiver as granted with timestamp and approver
- If rejected: deletes the waiver request
- Removes from advisor's permission requests

#### `handleTimeConflictApproval(permissionId, approverId, approved)`

- Records the approver's decision in the `approvals` map
- If rejected: cleans up and removes request
- If approved: checks if **all required approvers** have approved:
  - Instructors from **both** conflicting sections
  - Department-level advisor
- Only grants permission when all parties approve
- Creates a `Waiver` with type `TIMECONFLICT` when fully approved

### 2. Advisor Routes (`backend/src/advisor/advisor.route.ts`)

Extended with new endpoints:

#### `POST /api/advisor/waivers/:waiverId/approve`

- Accessible to: Academic Advisors, Registrars
- Approves a prerequisite waiver request

#### `POST /api/advisor/waivers/:waiverId/reject`

- Accessible to: Academic Advisors, Registrars
- Rejects a prerequisite waiver request

#### `POST /api/advisor/permissions/:permissionId/approve`

- Accessible to: Academic Advisors, Registrars
- Approves a time conflict request (requires all parties to approve)

#### `POST /api/advisor/permissions/:permissionId/reject`

- Accessible to: Academic Advisors, Registrars
- Rejects a time conflict request

### 3. Instructor Routes (`backend/src/instructor/instructor.route.ts`)

New router for instructor-specific functionality:

#### `GET /api/instructor/permissions`

- Accessible to: Instructors only
- Returns all pending time conflict permission requests
- Populates section, conflicting section, course, and student details

#### `POST /api/instructor/permissions/:permissionId/approve`

- Accessible to: Instructors only
- Records instructor's approval for time conflict
- Returns whether all required approvals are obtained

#### `POST /api/instructor/permissions/:permissionId/reject`

- Accessible to: Instructors only
- Rejects the time conflict request

### 4. Course Section Router (`backend/src/course-sections/sections.router.ts`)

Updated registration endpoint:

#### `POST /api/course-sections/:courseSectionId/register`

- Body: `{ requestWaiverIfNeeded: boolean }`
- Checks registration period and holds
- Calls `registerForCourseSection` from the new service
- Returns detailed response with request IDs if waivers/approvals needed

## Workflow Examples

### Prerequisite Waiver Workflow

1. **Student attempts registration** with missing prerequisites:

   ```
   POST /api/course-sections/{sectionId}/register
   Body: { requestWaiverIfNeeded: true }
   ```

2. **System creates waiver request**:
   - Creates `Waiver` record with validation errors
   - Notifies department advisors and registrars
   - Returns request ID to student

3. **Advisor reviews and approves**:

   ```
   POST /api/advisor/waivers/{waiverId}/approve
   ```

   - Marks waiver as granted
   - Student can now register

4. **Student re-attempts registration**:
   - System validates again with granted waiver
   - Registration succeeds

### Time Conflict Approval Workflow

1. **Student attempts registration** with time conflict:

   ```
   POST /api/course-sections/{sectionId}/register
   Body: { requestWaiverIfNeeded: true }
   ```

2. **System creates permission request**:
   - Creates `CoursePermission` with both section IDs
   - Notifies:
     - Instructor of requested section
     - Instructor of conflicting section
     - Department advisor
   - Returns request ID to student

3. **First instructor approves**:

   ```
   POST /api/instructor/permissions/{permissionId}/approve
   ```

   - Records approval in map
   - Response: "Waiting for remaining approvals"

4. **Second instructor approves**:

   ```
   POST /api/instructor/permissions/{permissionId}/approve
   ```

   - Records approval
   - Still waiting for advisor

5. **Advisor approves**:

   ```
   POST /api/advisor/permissions/{permissionId}/approve
   ```

   - Records approval
   - Checks all required approvers
   - Creates time conflict waiver
   - Response: "All approvals obtained"

6. **Student registers**:
   - System checks granted waivers
   - Registration succeeds with conflict allowed

## Key Design Decisions

### 1. Single vs Batch Registration

- Implemented single course registration (simpler, clearer error handling)
- Can be extended to batch by wrapping in a loop

### 2. Approval Tracking

- Uses `Map<string, boolean>` for flexible multi-party approval
- Each approver's decision is recorded independently
- All required approvers must approve for success

### 3. Request Routing

- Prerequisite waivers → Department advisors + Registrars
- Time conflicts → Both instructors + Department advisor
- Department-level routing ensures appropriate oversight

### 4. Waiver Types

- `PREREQUISITE`: For missing/failed prerequisites
- `TIMECONFLICT`: For overlapping course times
- Both use same `Waiver` schema with different types

### 5. Request State Management

- Pending: Request exists in `permissionRequests` arrays
- Approved: Waiver created, request removed
- Rejected: Request deleted, no waiver created

## Integration Points

### Database Models Used

- `StudentSemester` - Planned schedules
- `StudentSemesterEntry` - Individual course enrollments
- `GradeEntry` - Grade records
- `CourseSection` - Section details with capacity
- `Waiver` - Granted waivers (prerequisite or time conflict)
- `CoursePermission` - Pending approval requests
- `AcademicRecord` - Student's record with waivers
- `Instructor` - Instructor with permission requests
- `AcademicAdvisor` - Advisor with permission requests

### Services Used

- `validateScheduleAgainstRecord` - Prerequisite validation
- Authentication middleware - User identity
- Role-based authorization - Access control

## Future Enhancements

1. **Notification System**: Email/push notifications when requests created/approved
2. **Batch Registration**: Support registering for multiple courses at once
3. **Department Permissions**: Add explicit department permission requirements
4. **Auto-removal**: Background job to remove students who fail in-progress prerequisites
5. **Audit Trail**: Track approval history and reasons for decisions
6. **Expiration**: Time-limit approval requests
7. **Comments**: Allow approvers to add notes when approving/rejecting
