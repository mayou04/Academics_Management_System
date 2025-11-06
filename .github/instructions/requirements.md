applyTo: '**'
lastUpdated: '2025-11-05'
documentType: 'Project Requirements - Source of Truth'
priority: 'CRITICAL - This document supersedes all other documentation'
project: 'SBU Academics Management (SAM)'
course: 'CSE 416 Software Engineering Fall 2025'
professor: 'Scott D. Stoller'
version: '2025-11-05'
---

# SAM: SBU Academics Management - Project Requirements (HOLY GRAIL)

**⚠️ CRITICAL: This is the definitive source of truth for the SAM project.**

All implementation decisions must align with this document. When conflicts arise between this document and any other documentation, this document wins.

---

## 1 Overview

SAM supports class registration and checking degree requirements, as detailed below. It will be used by students, instructors, academic advisors, and registrars. Its functionality should be consistent with SBU policies and practice except for the limitations stated below. It’s sufficient for SAM to support undergraduate degree programs in CAS and CEAS. SAM does not explicitly exclude other colleges and schools but does not need to support any additional features (e.g., additional kinds of degree requirements) required to fully support them.

---

## 2 User Management

SAM supports four roles: student, instructor, academic advisor, and registrar. Each user has exactly one role. Academic advisors have a level: university, college, or department. Each advisor is affiliated with an academic unit: SBU for university-level advisors, a college/school for college-level advisors, and a subject for department-level (a.k.a. subject-level) advisors.

2.1 Import user data. Registrars can import user data from an uploaded YAML file, whose format is defined by the sample data file users1.yaml in Google Classroom. Users are uniquely identified by their SBU ID. If a user listed in the file already exists in the database, SAM displays a warning and does not import the entry for that user. During import of user data, if a student’s class schedule is inconsistent with previously imported class schedules for the relevant terms, display warnings indicating the inconsistencies, but keep the student’s class schedule unchanged. Similarly, a student’s imported class schedule may include terms for which no class schedule has been imported. Degree requirement checking should ignore these inconsistencies.

2.2 Search for users. Registrars can search for users by name (including matching a prefix of the name), role, etc. Registrars and academic advisors can search for students using a variety of filter criteria: name, major, minor, etc.

2.3 Export user data. A registrar can download a yaml file, in the format defined by users1.yaml, containing data about a selected user.

---

## 3 Course catalogs, class schedules, and academic calendars

SAM provides searchable course catalogs and class schedules. A *class* is an offering of a course: a particular section in a particular term. A *term* is identified by semester and year. The searches are performed on SAM’s internal database, which is populated by importing data. SAM does not provide a UI for editing course catalogs, class schedules, or academic calendars, except that the registrar can edit class capacities (enrollment limits). When importing a course catalog or class schedule, the registrar specifies the term it is for and a set of subjects (e.g., MAT); SAM imports courses or classes for only those subjects. If a class schedule for the same term was previously imported, the old data is dropped before the new data is imported.

3.1 Scrape course catalog. A registrar can scrape part of the online undergraduate course catalog for a term. The registrar specifies a term and a set of subjects. SAM scrapes information about all courses in those subjects from SBU’s online course catalog and associates it with the specified term. For example, information about CSE courses can be scraped from [this page](https://catalog.stonybrook.edu/content.php?filter%5B27%5D=CSE&filter%5B29%5D=&filter%5Bkeyword%5D=&filter%5B32%5D=1&filter%5Bcpage%5D=1&cur_cat_oid=7&expand=&navoid=225&search_database=Filter&filter%5Bexact_match%5D=1#acalog_template_course_filter). Scraped information includes the subject (e.g., CSE), course number, course name, description, prerequisites, corequisites, anti-requisites, advisory prerequisites, SBCs satisfied, and number of credits. Displayed information about a course includes a link that opens a new tab showing evaluations of offerings of the course in Classie; for example, the entry for CSE 416 would include [this link](https://classie-evals.stonybrook.edu/?SearchKeyword=CSE416&SearchTerm=ALL) (the student needs to login to Classie manually). If SAM needs course information for a term whose course catalog has not been scraped, SAM uses the information from the nearest term for which a course catalog is available. For example, if only the Fall 2025 course catalog has been scraped, then SAM will use the information from it when checking prerequisites for classes in other terms as well. SAM can prohibit changes to the course catalog for a given subject and term by allowing it to be scraped at most once.

It's sufficient for SAM to correctly interpret course descriptions for the following subjects: [BIO](https://catalog.stonybrook.edu/preview_program.php?catoid=7&poid=282&returnto=224) [PSY](https://catalog.stonybrook.edu/preview_program.php?catoid=7&poid=429&returnto=224) [CSE](https://catalog.stonybrook.edu/preview_program.php?catoid=7&poid=318&returnto=224) [ECO](https://catalog.stonybrook.edu/preview_program.php?catoid=7&poid=328&returnto=224) [AMS](https://catalog.stonybrook.edu/preview_program.php?catoid=7&poid=255&returnto=224) [POL](https://catalog.stonybrook.edu/preview_program.php?catoid=7&poid=434&returnto=224) (based on data from [here](https://www.stonybrook.edu/commcms/irpe/fact_book/data_and_reports/enrollment.php), these are the 6 largest majors in CAS or CEAS).  For courses in other subjects whose prerequisites (or other information) are in a format different from those in the subjects listed above, it's OK for the system to print a warning and mark the information as unknown.  SAM simplifies prerequisites involving placement exams, with a warning. For example, for AMS 103, the prerequisite “Level 2+ or higher on the mathematics placement examination or MAT 123 or higher” should be simplified to "MAT 123 or higher", with a warning.

3.2 Import class schedule and edit class capacity. A registrar can import the schedule of undergraduate classes for a term by uploading a PDF obtained from SBU’s [Course Offerings by Term](https://www.stonybrook.edu/commcms/registrar/registration/schedules.php) page and optionally specifying a set of subjects for which class schedules should be imported (by default, classes for all subjects are imported). SAM allows importing classes whose instructors are not listed in the user database. A registrar can edit the capacity of a class. For simplicity, SAM can prohibit changes to the class schedules for a term after class registration for that term has opened.  SAM should allow changes to a class schedule after the schedule has been used in the construction of some students' plans for the next term and before registration for that term has opened.

3.3 Search the course catalog and class schedule. Users can search the course catalog and class schedule on multiple fields simultaneously, for example, search a class schedule for classes whose course description includes “AI”, SBCs include TECH, and days-of-week are among Tue,Thu,Fri.

3.4 Import academic calendar. A registrar can import the academic calendar for a term by uploading a YAML file whose format is defined by the sample data file academic\_calendar\_Fall2025.yaml in Google Classroom. SAM does not support time-of-day deadlines in academic calendars; for example, a student can add or drop a course any time (even after 4pm) on the day that late registration ends.

### 4 Degree requirements, majors, and minors

4.1 Import degree requirements. Registrars can import degree requirements for majors and minors from an uploaded YAML file. The file also specifies the requirements for admission to restricted majors and minors. The file should specify the requirements version, i.e., the term in which those requirements went into effect. The format is left to the discretion of SAM’s developers. It is sufficient for the format to be flexible enough to express the degree and admission requirements for majors and minors in the six subjects listed in Section 3.1 (for BIO and PSY, it is sufficient to support the BA). File(s) containing the requirements for those 6 subjects should be included in your hw9-code3 submission. Use the current (Fall 2025\) degree requirements, except use the [Fall 2024 degree requirements](https://www.stonybrook.edu/sb/bulletin/current-fall24/academicprograms/cse/degreesandrequirements.php) for CSE. SAM can prohibit changes to these requirements for a given term by allowing them to be imported at most once. University-level degree requirements, such as the [Stony Brook Curriculum (SBC)](https://catalog.stonybrook.edu/content.php?catoid=7&navoid=117) and minimum total credits for graduation, are read from a YAML file on the server, whose format is defined by the sample data file graduation\_requirements.yaml in Google Classroom. SAM can assume the university-level graduation requirements do not change.

4.2 Declare majors and minors. Students can declare up to 2 majors and 3 minors, consistent with the policies in the Undergraduate Bulletin, especially the [Selecting an Academic Program](https://catalog.stonybrook.edu/content.php?catoid=7&navoid=104) section. Requests to declare a major or minor effective in a particular term can be submitted between the dates specified in the university’s academic calendars and require approval from a department-level academic advisor. Restricted majors and minors (such as CSE) have course requirements or GPA requirements for admission; department-level academic advisors can waive these requirements. Requests to transfer into CEAS (where all majors are restricted), by declaring an AOI or a major in CEAS without currently being an AOI or a major in CEAS, requires approval of a CEAS academic advisor. SAM does not support honors programs, specializations, or 5-year BS/MS programs.

# 5 Student profiles

SAM displays student profiles that contain the following information. A student’s profile is visible to the student, registrars, and all academic advisors at all levels (not only academic advisors in the student’s department or college; this supports advising students considering changing majors or colleges).

* all of the kinds of information about students in user data files.
* term GPA, cumulative GPA and cumulative credits as of the end of each completed term
* class schedule, with class meeting times and locations, for any term for which the schedule of classes is available
* status of each requirement for admission to the student’s declared or planned restricted majors and restricted minors.
* status of each degree requirement for the student’s declared or planned majors and minors, indicating the specific class(es) used to satisfy the requirements, where appropriate. Registrars can waive and un-waive degree requirements (see details below).
* [class standing](https://www.stonybrook.edu/ugrdbulletin/policiesandregulations/policies_expectations/academic_standing.php) (U1-U4)
* registration holds
* waived time conflicts

The status of a requirement can be “satisfied”, “pending” (will be satisfied if an ongoing class is completed with an adequate grade), or “unsatisfied”.

A profile also includes an audit log of all changes to a student’s declared majors and minors, major and minor requirement versions, waived degree requirements, class schedule, registration holds, waived course prerequisites and corequisites, waived time conflicts, and grades. Each log entry includes the performing user and a timestamp. When a registrar or academic advisor performs one of these logged actions, they can write a note that is included in the log entry. When a student or academic advisor views a log entry for an action performed by a registrar, the performing user is shown simply as “registrar”.

The registrar waives a degree requirement indirectly, by waiving individual courses as if the student had taken the courses and received an adequate grade.  Such courses contribute to satisfying major-specific degree requirements such as "at least 12 credits of upper-division CSE classes".  They do not contribute to satisfying the university-level minimum credits needed for graduation.  They do not affect the student's GPA. SAM does not need to allow the registrar to waive other types of degree requirements, such as the mandatory minor within CAS for the BIO BA.

# 6 Registration for and withdrawal from classes

Students can register for and withdraw from classes, consistent with the policies in the [Records & Registration](https://catalog.stonybrook.edu/content.php?catoid=7&navoid=101) section of the Undergraduate Bulletin, except that (for simplicity) SAM does not support (1) restrictions on registering for a class to retake it or (2) section/credit changes (using the Section/Credit Change Form).

6.1 Registration schedule. Registrars specify the enrollment period for each category of students. The categories of students are defined by class standing and registrar-specified thresholds on cumulative credits.

6.2 Class capacity. Unfortunately, class schedule PDFs do not show class capacities. Therefore, SAM determines the capacity of each class based on its location specified in the schedule of classes. If the location is a room in SAM’s room capacity database, the capacity is set to the room capacity, otherwise it is set to 20\. Registrars can manually edit class capacities, since these defaults are not always correct. Room capacities are read from a YAML file stored on the server. The format is defined by the sample data file rooms1.yaml in Google Classroom.

6.3 Prerequisites, corequisites and anti-requisites. SAM enforces prerequisites, corequisites and anti-requisites of all forms (courses completed with at least a specified grade, U3 standing, etc.), except prerequisites involving D.E.C. categories, placement exams and other forms of placement, membership in honors programs and similar programs, prerequisites of the form “any other course satisfying the … requirement”, and, for teaching practicums, the grade in the course for which the student will be a TA. Registrars and academic advisors can waive and un-waive prerequisites, corequisites, and anti-requisites. Department-level academic advisors can grant department permission to register for courses in the subject for which they are an advisor. Note that a student can register for a class with its prerequisites in progress. If the student does not complete those prerequisites with the required grade, SAM should remove the student from the class and notify the student. It's fine for SAM to do this when the unacceptable grade for the prerequisite is submitted, or for SAM to allow the registrar to run a prerequisite check between terms for this purpose.

6.4 Time conflicts. SAM prevents time conflicts in class schedules, except when a student requests a waiver of a time conflict, and the request is approved by the instructors of both conflicting classes and a department-level academic advisor (it should actually be the undergraduate program director; this is close enough); see [these PDF forms](https://www.stonybrook.edu/commcms/registrar/forms/forms.php?accordion=content-d19e178) for reference but replace them with a web-based version.

6.5 Registration holds. SAM supports two types of registration holds: academic advising holds, managed by academic advisors, and financial holds, managed by registrars. An advising hold can be placed or removed by a university-level academic advisor, a college-level academic advisor in the same college as the student, or a department-level advisor in the same department as a student, based on the student’s majors. SAM does not track [academic standing](https://www.stonybrook.edu/ugrdbulletin/policiesandregulations/policies_expectations/academic_standing.php) or restrict registration for classes based on academic standing.

6.6 Waitlists. SAM, like SOLAR, supports automated waitlists. The waitlist capacity is 20% of the class capacity. Note that registrars can give a student permission to register for a class, even if the class is full (thereby overriding its capacity) and students are on the waitlist.

# 7 Rosters and Grading

SAM supports the grades listed in the [Grading and the Grading System](https://catalog.stonybrook.edu/content.php?catoid=7&navoid=81) section of the Undergraduate Bulletin, except the Q grade. All rosters are visible to registrars. Academic advisors can view rosters for classes in their academic unit. An instructor can view rosters for their classes and submit grades. Submitted grades are visible in rosters and student profiles.

SAM handles Incompletes in the following simpler manner. An instructor can submit a final grade to replace an I at any time; this does not require approval of the registrar. SAM does not support grade changes for grades other than I.

# 8 Class Schedule Planning

SAM allows students to enter planned schedules (“plans”) for future semesters. SAM warns of unsatisfied course prerequisites and corequisites, and violated anti-requisites, and shows the expected final status of each degree requirement, i.e., the status after the last term in the plan, assuming all classes are completed with adequate grades. SAM can also highlight non-required classes in a plan, i.e., classes that do not contribute to satisfying a prerequisite or a degree requirement other than the minimum required credits for graduation.

In addition, SAM features an auto-planner that tries to complete a student’s (empty or partially completed) plan to satisfy all graduation requirements and degree requirements except the minimum required credits for graduation (course selection to satisfy that requirement is easy). The student may specify a set of courses to include, a.k.a. desired courses, and set of courses to avoid. The auto-planner adds to a plan only desired courses and courses that contribute to satisfying a prerequisite, corequisite, graduation requirement or degree requirement. The auto-planner displays the proposed plan and asks the student whether it is satisfactory. If so, the student’s plan is updated; if not, it is left unchanged.

The student must specify their planned term of graduation and a limit on the workload in each term. The limit can be different in different terms; for example, it may be zero in a summer term in which the student plans to do an internship. By default, the workload in a term is the number of credits taken in that term. Students can customize this by providing workload estimates for selected courses; for example, a student may specify that the workload of CSE 416 is 3.2 (instead of the number of credits, 3).

The auto-planner assumes that the most recent available course catalog remains unchanged in subsequent terms. It ensures the proposed plan is consistent with class schedules in future terms for which the class schedule is available. It assumes that the courses offered in a term whose class schedule is unavailable are the same (though not necessarily in the same timeslots) as in the most recent class schedule for a term with the same semester. For example, it assumes that the courses offered in Fall 2026 are the same as in Fall 2025 (regardless of whether a Spring 2026 class schedule is available). It optimistically ignores the possibility of time conflicts in terms for which the class schedule is unavailable.

A plan might become invalid if a new class schedule or course catalog is uploaded, the student receives a low grade, etc. A student can run a “validate plan" function that checks whether the student’s plan is valid and, if it is invalid, lists the reasons.

# 9 Other requirements

9.1 Authentication. All users login with Google. In deployment, login would be limited to Google accounts with @stonybrook.edu email addresses. To simplify testing, your system can allow login with any Google account. For convenience during testing, especially automated testing and testing during demos (which involves numerous users), it is recommended for SAM to support a configuration option that bypasses Google login.

9.2 Usability. The system provides an easy-to-use, user-friendly web interface consistent with established UI design principles. The system handles invalid inputs gracefully and provides informative error messages. For example, if an imported YAML file contains some invalid entries, the system imports the valid entries and alerts the user about which entries are invalid and why. The system displays help text to guide users where appropriate.

9.3 Current date. To support testing, SAM always determines the current date by calling a wrapper around the relevant library function. SAM provides a UI that allows registrars to configure the wrapper function to return the actual current date or a manually specified date

9.4 Deployment. End users access SAM through a web interface. They do not need to install any software, other than a web browser, on their computer.
