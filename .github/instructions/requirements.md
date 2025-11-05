---
applyTo: '**'
lastUpdated: '2025-11-04'
documentType: 'Project Requirements - Source of Truth'
priority: 'CRITICAL - This document supersedes all other documentation'
project: 'SBU Academics Management (SAM)'
course: 'CSE 416 Software Engineering Fall 2025'
professor: 'Scott D. Stoller'
version: '2025-11-03'
---

# SAM: SBU Academics Management - Project Requirements (HOLY GRAIL)

**⚠️ CRITICAL: This is the definitive source of truth for the SAM project.**

All implementation decisions must align with this document. When conflicts arise between this document and any other documentation, this document wins.

---

## Overview

SAM supports class registration and checking degree requirements for Stony Brook University. It will be used by students, instructors, academic advisors, and registrars. Its functionality should be consistent with SBU policies and practice except for the limitations stated below.

**Scope:** Sufficient to support undergraduate degree programs in CAS and CEAS.

---

## User Roles

**Four roles exist:**
1. **Student** - Register for classes, plan schedules, view degree progress
2. **Instructor** - View rosters, submit grades
3. **Academic Advisor** - Advise students, waive requirements
   - Levels: **university**, **college**, or **department**
   - Each advisor affiliated with: SBU (university), a college/school (college), or a subject (department)
4. **Registrar** - Manage system data, edit schedules, handle registration

Each user has exactly one role.

---

# FUNCTIONAL REQUIREMENTS

## 1. User Management

### Import User Data
Registrars can import user data from YAML file (`users1.yaml` format).
- Users uniquely identified by SBU ID
- If user already exists: display warning, don't import
- If student's class schedule inconsistent with previously imported schedules: display warnings but keep schedule unchanged
- Student's schedule may include terms without imported class schedule (ignore inconsistencies for degree checking)

### Search for Users
- **Registrars:** Search users by name (prefix match), role, etc.
- **Registrars and Advisors:** Search students by name, major, minor, etc.

### Export User Data
Registrar can download YAML file (`users1.yaml` format) containing data about a selected user.

---

## 2. Course Catalogs, Class Schedules, and Academic Calendars

**General Notes:**
- No UI for editing catalogs/schedules (except registrar can edit class capacities)
- When importing: registrar specifies term and subjects
- If schedule for same term previously imported: old data dropped before new import
- SAM can prohibit changes by allowing import at most once per term+subject

### Scrape Course Catalog
Registrar can scrape part of online undergraduate course catalog for a term.
- Specify term and subjects
- Scrape from: https://catalog.stonybrook.edu/content.php?filter%5B27%5D={SUBJECT}...
- Extract: subject, course number, name, description, prerequisites, corequisites, anti-requisites, advisory prerequisites, SBCs, credits
- Display Classie evaluation link (e.g., https://classie-evals.stonybrook.edu/?SearchKeyword=CSE416&SearchTerm=ALL)
- If course catalog unavailable for a term: use nearest available term

**Required Subjects Support:** BIO, PSY, CSE, ECO, AMS, POL (6 largest majors)
- For courses in other subjects with different prerequisite formats: print warning, mark as unknown

**Special Cases:**
- Simplify placement exam prerequisites with warning (e.g., "Level 2+ or MAT 123" → "MAT 123")

### Import Class Schedule and Edit Class Capacity
Registrar imports schedule from PDF (from SBU Course Offerings by Term page).
- Optionally specify subjects (default: all subjects)
- Allow importing classes whose instructors not in user database
- Set capacity based on room location:
  - If room in capacity database (`rooms1.yaml`): use room capacity
  - Otherwise: default to 20
- Registrar can manually edit capacity
- **Prohibition:** Can prohibit schedule changes after registration opens
- Allow changes to schedule after used in student plans but before registration opens

### Search Course Catalog and Class Schedule
Users can search on multiple fields simultaneously:
- Example: "course description includes 'AI', SBCs include TECH, days are Tue/Thu/Fri"

### Import Academic Calendar
Registrar imports calendar from YAML (`academic_calendar_Fall2025.yaml` format).
- **Simplification:** No time-of-day deadlines (student can add/drop anytime on deadline day)

---

## 3. Degree Requirements, Majors, and Minors

### Import Degree Requirements
Registrars import requirements from YAML file.
- Include: major/minor requirements + admission requirements for restricted majors/minors
- Specify requirements version (term they went into effect)
- Format flexible enough for: BIO BA, PSY BA, CSE, ECO, AMS, POL
- Use Fall 2025 requirements (except CSE: use Fall 2024)
- **University-level requirements** (SBC, minimum credits): read from server YAML (`graduation_requirements.yaml`)
- Can prohibit changes by allowing import at most once per term

### Declare Majors and Minors
Students can declare up to 2 majors and 3 minors.
- Requests submitted between dates in academic calendar
- Require approval from department-level advisor
- **Restricted majors/minors** (e.g., CSE): have course/GPA admission requirements
  - Department advisors can waive these requirements
- **CEAS transfer:** Declaring CEAS major/AOI when not currently in CEAS requires CEAS advisor approval
- **Not supported:** honors programs, specializations, 5-year BS/MS programs

---

## 4. Student Profiles

Student profiles visible to: student, registrars, all advisors (all levels).

**Profile Contains:**
- All user data fields
- Term GPA, cumulative GPA, cumulative credits after each completed term
- Class schedule with meeting times/locations (any term with available schedule)
- Status of admission requirements for declared/planned restricted majors/minors
- Status of degree requirements with specific classes used to satisfy them
- Class standing (U1-U4)
- Registration holds
- Waived time conflicts

**Requirement Status:** "satisfied", "pending" (will satisfy if ongoing class completed), or "unsatisfied"

**Audit Log:**
Tracks all changes to:
- Declared majors/minors
- Major/minor requirement versions
- Waived degree requirements
- Class schedule
- Registration holds
- Waived prerequisites/corequisites
- Waived time conflicts
- Grades

Each log entry: performing user, timestamp, optional note (for registrars/advisors)
- When viewing registrar actions: show as "registrar" (not specific person)

**Waiving Degree Requirements:**
- Registrar waives indirectly by waiving individual courses (as if student took them with adequate grade)
- Waived courses contribute to major-specific requirements (e.g., "12 credits upper-division CSE")
- **Do NOT** contribute to: university-level minimum credits for graduation, GPA
- Registrar cannot waive other requirement types (e.g., mandatory minor for BIO BA)

---

## 5. Registration for and Withdrawal from Classes

Consistent with [Records & Registration](https://catalog.stonybrook.edu/content.php?catoid=7&navoid=101) policies.

**Simplifications (not supported):**
- Restrictions on retaking classes
- Section/credit changes

### Registration Schedule
Registrars specify enrollment period for each student category.
- Categories: class standing + cumulative credit thresholds

### Class Capacity
Capacity determined by room location (see section 2).
- Registrar can edit manually
- Capacity cannot be reduced below current enrollment

### Prerequisites, Corequisites, Anti-requisites
SAM enforces all forms EXCEPT:
- D.E.C. category prerequisites
- Placement exams/other placement
- Honors program membership prerequisites
- "Any other course satisfying X requirement" prerequisites
- Teaching practicum grade prerequisites

**Waivers:**
- Registrars and advisors can waive/un-waive
- Department advisors can grant department permission for their subject

**In-progress Prerequisites:**
- Student can register with prerequisites in progress
- If student doesn't complete with required grade: remove from class, notify student
  - Can happen when grade submitted OR via registrar-run prerequisite check between terms

### Time Conflicts
SAM prevents time conflicts EXCEPT when:
- Student requests waiver
- Approved by: both class instructors + department-level advisor
- Use web-based version of [these PDF forms](https://www.stonybrook.edu/commcms/registrar/forms/forms.php?accordion=content-d19e178)

### Registration Holds
Two types:
1. **Academic advising holds** - managed by advisors
   - Can be placed/removed by:
     - University-level advisor (any student)
     - College-level advisor (same college as student)
     - Department-level advisor (same department as student, based on majors)
2. **Financial holds** - managed by registrars

**Not tracked:** Academic standing (doesn't restrict registration)

### Waitlists
Automated waitlists (like SOLAR).
- Waitlist capacity: 20% of class capacity
- Registrar can give permission to register even if class full and students on waitlist

---

## 6. Rosters and Grading

**Grades:** Support all from [Grading and the Grading System](https://catalog.stonybrook.edu/content.php?catoid=7&navoid=81) EXCEPT Q grade.

**Roster Access:**
- Registrars: all rosters
- Advisors: rosters for classes in their academic unit
- Instructors: their own class rosters

**Grade Submission:**
- Instructors submit grades
- Grades visible in rosters and student profiles

**Incomplete Grades (Simplified):**
- Instructor can replace "I" grade anytime (no registrar approval needed)
- No grade changes for other grades

---

## 7. Class Schedule Planning ⭐ (12 POINTS!)

### Manual Planning
Students enter planned schedules ("plans") for future semesters.
- SAM warns of unsatisfied prerequisites/corequisites, violated anti-requisites
- Shows expected final status of each degree requirement (assuming all classes completed with adequate grades)
- Can highlight non-required classes (don't contribute to prerequisites or degree requirements, except minimum credits)

### Auto-Planner ⭐⭐⭐ **CRITICAL FEATURE**

**Purpose:** Automatically complete student's plan to satisfy all degree requirements (except minimum credits for graduation).

**Student Inputs:**
- Planned term of graduation
- Workload limit per term (can differ per term, e.g., 0 for internship summer)
  - Default workload: number of credits
  - Can customize: provide workload estimates for specific courses (e.g., CSE 416 = 3.2 instead of 3)
- Desired courses (must include)
- Courses to avoid

**Auto-Planner Behavior:**
- Adds only: desired courses + courses satisfying prerequisites/corequisites/degree requirements
- Displays proposed plan
- Asks student if satisfactory
  - If yes: update plan
  - If no: leave unchanged

**Assumptions:**
- Most recent course catalog remains unchanged in future terms
- For terms with available class schedule: ensure plan consistent
- For terms without class schedule: assume same courses offered as most recent same-semester schedule
  - Example: Fall 2026 courses = Fall 2025 courses (even if Spring 2026 available)
  - Optimistically ignore time conflicts for unavailable schedules

**DESIGN DECISION - TOPOLOGICAL SORT:**
The auto-planner MUST use topological sort on the prerequisite DAG (Directed Acyclic Graph) to determine course ordering. This ensures:
1. Prerequisites taken before dependent courses
2. Courses with higher prerequisite chains scheduled earlier (more dependencies = higher priority)
3. Optimal scheduling respecting the prerequisite dependency chain

**Algorithm Approach:**
1. Build prerequisite graph from course data (DAG structure)
2. Identify all courses needed for degree requirements
3. Perform topological sort to get valid ordering
4. Assign courses to terms respecting:
   - Topological order (prerequisites first)
   - Workload limits per term
   - Desired courses (must include)
   - Avoided courses (don't include)
   - Class schedule availability (when known)
   - Prerequisite completion timing

### Validate Plan
Students can validate their plan.
- Checks if plan is valid
- If invalid: lists reasons
- Plans can become invalid from: new schedule/catalog uploads, low grades, etc.

---

## 8. Other Requirements

### Authentication
- All users login with Google
- **Deployment:** Limited to @stonybrook.edu emails
- **Testing:** Allow any Google account
- **Recommended:** Configuration option to bypass Google login (for automated testing and demos)

### Usability
- Easy-to-use, user-friendly web interface
- Consistent with UI design principles
- Handle invalid inputs gracefully
- Provide informative error messages
  - Example: Invalid YAML entries → import valid ones, alert about invalid ones with reasons
- Display help text where appropriate

### Current Date (for Testing)
- Always determine current date via wrapper function
- Registrar UI to configure wrapper:
  - Return actual current date
  - OR return manually specified date

### Deployment
- End users access via web interface
- No software installation needed (except web browser)

---

## Key Constraints & Simplifications

**Supported:**
- Undergraduate programs in CAS and CEAS only
- Subjects: BIO, PSY, CSE, ECO, AMS, POL (minimum)

**NOT Supported:**
- Honors programs, specializations, 5-year BS/MS
- Academic standing tracking
- Retaking restrictions
- Section/credit changes
- D.E.C. category prerequisites
- Placement exam prerequisites (simplified with warnings)
- Q grade
- Grade changes (except I → final grade)
- Time-of-day deadlines
- Additional features for colleges outside CAS/CEAS

---

## Reference Documents

The following sample data files define formats (located in Google Classroom):
- `users1.yaml` - User data format
- `academic_calendar_Fall2025.yaml` - Academic calendar format
- `rooms1.yaml` - Room capacity format
- `graduation_requirements.yaml` - University-level requirements format

---

## Success Criteria

**Total Available Points:** 84 points

**Feature Categories:**
1. User Management (5 points)
2. Course Catalogs, Schedules, Calendars (14 points)
3. Degree Requirements, Majors, Minors (6 points)
4. Student Profiles (12 points)
5. Registration and Withdrawal (14 points)
6. Rosters and Grading (5 points)
7. **Class Schedule Planning (20 points)**
   - **Auto-planner alone: 12 points** ⭐
8. Other Requirements (8 points)

**Grading Thresholds:**
- 28 points: Basic functionality
- 59 points: Most features working
- 84 points: Complete system

---

## Important Notes

**For Implementation:**
- Read `architecture.md` for system design decisions
- Read `api-routes.md` for endpoint patterns
- Read `common-patterns.md` for coding conventions
- Read `database.md` for data modeling
- Read other `.github/instructions/*.md` files for specific guidance

**When in doubt:**
- This document defines WHAT to build
- Other docs define HOW to build it
- If conflicts arise: this document wins
