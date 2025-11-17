### 1. **Core Relinking Service** (`relink.service.ts`)

- **Purpose:** Automatically fix and update relationships after any import operation
- **Location:** `backend/src/scraper/relink.service.ts`

### 2. **Four Relinking Functions:**

#### A. `relinkCourseSections()`

- **What it does:** Ensures course sections have valid course references
- **When to run:** After importing courses or sections
- **Fixes:** Missing or broken course → section links

#### B. `relinkInstructorSchedules()`

- **What it does:** Updates instructor teaching schedules with current section assignments
- **When to run:** After importing sections or instructors
- **Fixes:** Instructor → section references in instructor.schedules

#### C. `relinkStudentEnrollments()`

- **What it does:** Updates student enrollment records with current section enrollments
- **When to run:** After importing sections or students
- **Fixes:** Student → section references in student.enrollments

#### D. `relinkCourseMetadata()`

- **What it does:** Updates course metadata with offered sections
- **When to run:** After importing sections
- **Fixes:** Course → section references (if schema supports it)

### 3. **Integration with Schedule Import**

- **Automatically runs** after every schedule PDF import
- **Scope:** Can filter by semesterId and subjects
- **Reports:** Returns warnings, errors, and stats for each relinking operation
