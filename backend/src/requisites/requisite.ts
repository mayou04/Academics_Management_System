// TODO: former test suite

import { describe, test, expect, vi } from "vitest";
import { evaluate } from "./requisite.service";
import type {
  AcademicRecord,
  Requisite,
  StudentSemester,
  StudentSemesterEntry,
  CourseSection,
  Course,
  Waiver,
} from "@app-types";
import { ComparisonOps } from "@shared/_legacy";
import { WaiverType } from "@/requisites/requisite.types";
import { CourseSectionType, InstructionMode, CourseStatus, EnrollmentStatus } from "@shared/course";
import { Standing, ProgramType, CollegeType } from "@shared/academic";

/**
 * Comprehensive tests for the requisite evaluation system.
 * Tests cover all node types: AND, OR, NOT, COURSE, ATTRIBUTE, MINIMUM_OF, QUERY, CONTEXT, CONSTRAINT
 */

// Mock the grade repository module
vi.mock("@/grades/grade.repository", () => ({
  getGradeBySymbol: vi.fn(async (symbol: string) => {
    const mockGrades: Record<
      string,
      { symbol: string; gpaValue: number; isPassing: boolean; includeInGpa: boolean } | undefined
    > = {
      A: { symbol: "A", gpaValue: 4.0, isPassing: true, includeInGpa: true },
      "A-": { symbol: "A-", gpaValue: 3.67, isPassing: true, includeInGpa: true },
      "B+": { symbol: "B+", gpaValue: 3.33, isPassing: true, includeInGpa: true },
      B: { symbol: "B", gpaValue: 3.0, isPassing: true, includeInGpa: true },
      "B-": { symbol: "B-", gpaValue: 2.67, isPassing: true, includeInGpa: true },
      "C+": { symbol: "C+", gpaValue: 2.33, isPassing: true, includeInGpa: true },
      C: { symbol: "C", gpaValue: 2.0, isPassing: true, includeInGpa: true },
      F: { symbol: "F", gpaValue: 0.0, isPassing: false, includeInGpa: true },
    };
    return mockGrades[symbol];
  }),
}));

// Mock the CourseModel for waiver tests
vi.mock("@/db/course.schema", () => ({
  CourseModel: {
    findOne: vi.fn(({ courseCode }: { courseCode: string }) => ({
      lean: vi.fn(async () => {
        const mockCourses: Record<string, Partial<Course>> = {
          CSE114: {
            _id: "course-cse114",
            courseCode: "CSE114",
            department: "CSE",
            number: 114,
            credits: 4,
            name: "Introduction to Computer Science I",
            description: "Mock course",
            sbcs: [],
            requisite: { type: "AND", children: [] } as Requisite,
          },
          CSE214: {
            _id: "course-cse214",
            courseCode: "CSE214",
            department: "CSE",
            number: 214,
            credits: 4,
            name: "Data Structures",
            description: "Mock course",
            sbcs: [],
            requisite: { type: "AND", children: [] } as Requisite,
          },
          CSE311: {
            _id: "course-cse311",
            courseCode: "CSE311",
            department: "CSE",
            number: 311,
            credits: 3,
            name: "Systems Fundamentals I",
            description: "Mock course",
            sbcs: [],
            requisite: { type: "AND", children: [] } as Requisite,
          },
        };
        return mockCourses[courseCode] || null;
      }),
    })),
  },
}));

// Helper to create a basic course object
function makeCourse(code: string, dept: string, num: number): Course {
  return {
    _id: `mock-${code}`,
    courseCode: code,
    department: dept,
    number: num,
    credits: 3,
    name: `${code} Course`,
    description: "Mock course",
    sbcs: [],
    requisite: { type: "AND", children: [] } as Requisite,
  };
}

// Helper to create a completed course entry with grade
function makeCompletedEntry(code: string, dept: string, num: number, grade = "A"): StudentSemesterEntry {
  const course = makeCourse(code, dept, num);
  const section: CourseSection = {
    _id: `section-${code}`,
    course,
    sectionNumber: 1,
    classNbr: 12345,
    semester: 1248, // Fall 2024 (1000 + 24*10 + 8)
    type: CourseSectionType.LEC,
    instructionMode: InstructionMode.IN_PERSON,
    courseStatus: CourseStatus.OPEN,
    meetingTimes: [],
    capacity: 100,
    waitlistCapacity: 20,
  };

  return {
    _id: `entry-${code}`,
    courseSection: section,
    status: EnrollmentStatus.COMPLETED,
    gradeSymbol: grade,
  };
}

// Helper to create enrolled course entry
function makeEnrolledEntry(code: string, dept: string, num: number): StudentSemesterEntry {
  const course = makeCourse(code, dept, num);
  const section: CourseSection = {
    _id: `section-${code}`,
    course,
    sectionNumber: 1,
    classNbr: 12346,
    semester: 1251, // Spring 2025
    type: CourseSectionType.LEC,
    instructionMode: InstructionMode.IN_PERSON,
    courseStatus: CourseStatus.OPEN,
    meetingTimes: [],
    capacity: 100,
    waitlistCapacity: 20,
  };

  return {
    _id: `entry-${code}`,
    courseSection: section,
    status: EnrollmentStatus.ENROLLED,
  };
}

// Helper to create academic record
function makeRecord(completedCourses: StudentSemesterEntry[] = []): AcademicRecord {
  return {
    _id: "mock-record",
    cumulativeGpa: 3.5,
    cumulativeEarnedCredits: 60,
    cumulativeAttemptedCredits: 60,
    standing: Standing.Junior,
    graduationTerm: 1258, // Fall 2025 (1XXY)
    accountHolds: [],
    completedSemesters: [
      {
        _id: "sem-1",
        semester: 1248, // Fall 2024
        courses: completedCourses,
        termGpa: 3.5,
        credits: 15,
      },
    ],
    programs: [],
    AOI: "",
    universityEntry: 0,
    directAdmit: "",
  };
}

// Helper to create empty schedule
function makeSchedule(courses: StudentSemesterEntry[] = []): StudentSemester {
  return {
    _id: "schedule-1",
    semester: 1258, // Fall 2025 in new format (1XXY)
    courses,
    termGpa: 0,
    credits: 0,
  };
}

// Mock course requisite helper
function COURSE(code: string): Requisite {
  return { type: "COURSE", courseId: code, isCorequisite: false, isPrequisite: true, credits: 3 };
}

describe("AND/OR/NOT Logic", () => {
  test("AND - all children must pass", async () => {
    const record = makeRecord([makeCompletedEntry("CSE114", "CSE", 114), makeCompletedEntry("CSE214", "CSE", 214)]);

    const req: Requisite = {
      type: "AND",
      children: [COURSE("CSE114"), COURSE("CSE214")],
    };
    // console.log(req);
    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("AND - fails if any child fails", async () => {
    const record = makeRecord([makeCompletedEntry("CSE114", "CSE", 114)]);

    const req: Requisite = {
      type: "AND",
      children: [COURSE("CSE114"), COURSE("CSE214")],
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(false);
  });

  test("OR - passes if any child passes", async () => {
    const record = makeRecord([makeCompletedEntry("CSE114", "CSE", 114)]);

    const req: Requisite = {
      type: "OR",
      children: [COURSE("CSE114"), COURSE("CSE214")],
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("NOT - inverts child result", async () => {
    const record = makeRecord([]);

    const req: Requisite = {
      type: "NOT",
      child: COURSE("CSE114"),
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });
});

describe("COURSE Prerequisites and Corequisites", () => {
  test("prerequisite met", async () => {
    const record = makeRecord([makeCompletedEntry("CSE114", "CSE", 114, "A")]);
    expect(await evaluate(COURSE("CSE114"), record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("prerequisite not met", async () => {
    const record = makeRecord([]);
    expect(await evaluate(COURSE("CSE114"), record, makeSchedule(), "PREREQUISITE")).toBe(false);
  });

  test("failing grade not accepted", async () => {
    const record = makeRecord([makeCompletedEntry("CSE114", "CSE", 114, "F")]);
    expect(await evaluate(COURSE("CSE114"), record, makeSchedule(), "PREREQUISITE")).toBe(false);
  });

  test("corequisite met", async () => {
    const record = makeRecord([]);
    const schedule = makeSchedule([makeEnrolledEntry("CSE214", "CSE", 214)]);

    const req: Requisite = { type: "COURSE", courseId: "CSE214", isCorequisite: true, isPrequisite: false };
    expect(await evaluate(req, record, schedule, "COREQUISITE")).toBe(true);
  });

  test("corequisite not met", async () => {
    const record = makeRecord([]);
    const schedule = makeSchedule([]);

    const req: Requisite = { type: "COURSE", courseId: "CSE214", isCorequisite: true, isPrequisite: false };
    expect(await evaluate(req, record, schedule, "COREQUISITE")).toBe(false);
  });
});

describe("ATTRIBUTE Checks", () => {
  test("GPA requirement met", async () => {
    const record = makeRecord([]);
    record.cumulativeGpa = 3.5;

    const req: Requisite = {
      type: "ATTRIBUTE",
      attribute: "GPA",
      value: 3.0,
      comparison: ComparisonOps.gte,
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("GPA requirement not met", async () => {
    const record = makeRecord([]);
    record.cumulativeGpa = 2.5;

    const req: Requisite = {
      type: "ATTRIBUTE",
      attribute: "GPA",
      value: 3.0,
      comparison: ComparisonOps.gte,
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(false);
  });

  test("Credits requirement", async () => {
    const record = makeRecord([]);
    record.cumulativeEarnedCredits = 60;

    const req: Requisite = {
      type: "ATTRIBUTE",
      attribute: "CREDITS",
      value: 30,
      comparison: ComparisonOps.gte,
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("Standing requirement", async () => {
    const record = makeRecord([]);
    record.standing = Standing.Junior;

    const req: Requisite = {
      type: "ATTRIBUTE",
      attribute: "STANDING",
      value: Standing.Junior,
      comparison: ComparisonOps.eq,
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("Major requirement met", async () => {
    const record = makeRecord([]);
    record.programs = [
      {
        _id: "prog-1",
        name: "Computer Science",
        type: ProgramType.Major,
        college: CollegeType.CEAS,
        effectiveSemester: 1248, // Fall 2024 in new format (ObjectId as string)
        degreeRequisite: { type: "AND", children: [] },
      },
    ];

    const req: Requisite = {
      type: "ATTRIBUTE",
      attribute: "MAJOR",
      value: "Computer Science",
      comparison: ComparisonOps.eq,
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });
});

describe("MINIMUM_OF", () => {
  test("meets minimum count", async () => {
    const record = makeRecord([makeCompletedEntry("CSE214", "CSE", 214), makeCompletedEntry("CSE215", "CSE", 215)]);

    const req: Requisite = {
      type: "MINIMUM_OF",
      count: 2,
      children: [COURSE("CSE214"), COURSE("CSE215"), COURSE("CSE216")],
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("does not meet minimum count", async () => {
    const record = makeRecord([makeCompletedEntry("CSE214", "CSE", 214)]);

    const req: Requisite = {
      type: "MINIMUM_OF",
      count: 2,
      children: [COURSE("CSE214"), COURSE("CSE215"), COURSE("CSE216")],
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(false);
  });
});

describe("QUERY", () => {
  test("finds courses by department", async () => {
    const record = makeRecord([makeCompletedEntry("CSE214", "CSE", 214), makeCompletedEntry("CSE215", "CSE", 215)]);

    const req: Requisite = {
      type: "QUERY",
      department: "CSE",
      minCount: 2,
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("checks course number range", async () => {
    const record = makeRecord([makeCompletedEntry("CSE214", "CSE", 214), makeCompletedEntry("CSE310", "CSE", 310)]);

    const req: Requisite = {
      type: "QUERY",
      department: "CSE",
      minNumber: 200,
      maxNumber: 299,
      minCount: 1,
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("checks minimum credits", async () => {
    const record = makeRecord([makeCompletedEntry("CSE214", "CSE", 214), makeCompletedEntry("CSE215", "CSE", 215)]);

    const req: Requisite = {
      type: "QUERY",
      department: "CSE",
      minCredits: 6,
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("excludes specific courses", async () => {
    const record = makeRecord([makeCompletedEntry("CSE214", "CSE", 214), makeCompletedEntry("CSE215", "CSE", 215)]);

    const req: Requisite = {
      type: "QUERY",
      department: "CSE",
      exclusions: ["CSE214"],
      minCount: 1,
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });
});

describe("CONTEXT", () => {
  test("switches to corequisite context", async () => {
    const record = makeRecord([]);
    const schedule = makeSchedule([makeEnrolledEntry("CSE214", "CSE", 214)]);

    const req: Requisite = {
      type: "CONTEXT",
      context: "COREQUISITE",
      child: { type: "COURSE", courseId: "CSE214", isCorequisite: true, isPrequisite: false },
    };

    expect(await evaluate(req, record, schedule, "PREREQUISITE")).toBe(true);
  });
});

describe("Waivers", () => {
  test("waived course satisfies prerequisite", async () => {
    const record = makeRecord([]);
    const waivers = [
      {
        _id: "waiver-1",
        type: WaiverType.PREREQUISITE,
        description: "Waived CSE114 prerequisite",
        grantedByUser: 12345,
        grantedAt: new Date("2024-01-15"),
        target: { courseCode: "CSE114" },
      },
    ] as Waiver[];

    const req: Requisite = COURSE("CSE114");

    // Without waivers, should fail
    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(false);

    // With waivers, should pass
    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE", {}, waivers)).toBe(true);
  });

  test("waived course counts toward QUERY requisite", async () => {
    const record = makeRecord([makeCompletedEntry("CSE214", "CSE", 214)]); // 4 credits
    const waivers = [
      {
        _id: "waiver-2",
        type: WaiverType.DEGREEREQUIREMENT,
        description: "Waived CSE311 for degree requirement",
        grantedByUser: 12345,
        grantedAt: new Date("2024-01-15"),
        target: { courseCode: "CSE311" },
      },
    ] as Waiver[];

    // Requirement: 6 credits of CSE courses
    const req: Requisite = {
      type: "QUERY",
      department: "CSE",
      minCredits: 6,
    };

    // Without waivers: only 4 credits from CSE214
    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(false);

    // With waivers: 4 (CSE214) + 3 (CSE311 waived) = 7 credits
    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE", {}, waivers)).toBe(true);
  });

  test("multiple waivers satisfy AND requisite", async () => {
    const record = makeRecord([]);
    const waivers = [
      {
        _id: "waiver-3",
        type: WaiverType.PREREQUISITE,
        description: "Waived CSE114",
        grantedByUser: 12345,
        grantedAt: new Date("2024-01-15"),
        target: { courseCode: "CSE114" },
      },
      {
        _id: "waiver-4",
        type: WaiverType.PREREQUISITE,
        description: "Waived CSE214",
        grantedByUser: 12345,
        grantedAt: new Date("2024-01-15"),
        target: { courseCode: "CSE214" },
      },
    ] as Waiver[];

    const req: Requisite = {
      type: "AND",
      children: [COURSE("CSE114"), COURSE("CSE214")],
    };

    // Without waivers: should fail
    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(false);

    // With waivers: should pass
    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE", {}, waivers)).toBe(true);
  });

  test("waiver mixed with real completed courses", async () => {
    const record = makeRecord([makeCompletedEntry("CSE114", "CSE", 114, "A")]);
    const waivers = [
      {
        _id: "waiver-5",
        type: WaiverType.PREREQUISITE,
        description: "Waived CSE214",
        grantedByUser: 12345,
        grantedAt: new Date("2024-01-15"),
        target: { courseCode: "CSE214" },
      },
    ] as Waiver[];

    const req: Requisite = {
      type: "AND",
      children: [COURSE("CSE114"), COURSE("CSE214")],
    };

    // CSE114 completed, CSE214 waived - should pass
    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE", {}, waivers)).toBe(true);
  });

  test("non-course waiver types are ignored", async () => {
    const record = makeRecord([]);
    const waivers = [
      {
        _id: "waiver-6",
        type: WaiverType.TIMECONFLICT, // Not a course waiver
        description: "Waived time conflict",
        grantedByUser: 12345,
        grantedAt: new Date("2024-01-15"),
        target: { scheduleConflict: "some-data" },
      },
    ] as Waiver[];

    const req: Requisite = COURSE("CSE114");

    // Time conflict waivers shouldn't satisfy course prerequisites
    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE", {}, waivers)).toBe(false);
  });

  test("waiver with invalid target is ignored", async () => {
    const record = makeRecord([]);
    const waivers = [
      {
        _id: "waiver-7",
        type: WaiverType.PREREQUISITE,
        description: "Invalid waiver",
        grantedByUser: 12345,
        grantedAt: new Date("2024-01-15"),
        target: { invalidField: "no-course-code" }, // Missing courseCode
      },
    ] as Waiver[];

    const req: Requisite = COURSE("CSE114");

    // Invalid waivers should be ignored
    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE", {}, waivers)).toBe(false);
  });
});
describe("CONSTRAINT", () => {
  test("minimum grade met", async () => {
    const record = makeRecord([makeCompletedEntry("CSE114", "CSE", 114, "A")]);

    const req: Requisite = {
      type: "CONSTRAINT",
      minGrade: "B",
      child: COURSE("CSE114"),
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("minimum grade not met", async () => {
    const record = makeRecord([makeCompletedEntry("CSE114", "CSE", 114, "C")]);

    const req: Requisite = {
      type: "CONSTRAINT",
      minGrade: "B",
      child: COURSE("CSE114"),
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(false);
  });
});

describe("Complex Scenarios", () => {
  test("nested AND/OR", async () => {
    const record = makeRecord([makeCompletedEntry("CSE114", "CSE", 114), makeCompletedEntry("MAT125", "MAT", 125)]);

    const req: Requisite = {
      type: "AND",
      children: [
        {
          type: "OR",
          children: [COURSE("CSE114"), COURSE("CSE113")],
        },
        COURSE("MAT125"),
      ],
    };

    expect(await evaluate(req, record, makeSchedule(), "PREREQUISITE")).toBe(true);
  });

  test("prerequisite OR corequisite", async () => {
    const record = makeRecord([]);
    const schedule = makeSchedule([makeEnrolledEntry("CSE214", "CSE", 214)]);

    const req: Requisite = {
      type: "OR",
      children: [
        {
          type: "CONTEXT",
          context: "PREREQUISITE",
          child: COURSE("CSE214"),
        },
        {
          type: "CONTEXT",
          context: "COREQUISITE",
          child: { type: "COURSE", courseId: "CSE214", isCorequisite: true, isPrequisite: false },
        },
      ],
    };

    expect(await evaluate(req, record, schedule, "PREREQUISITE")).toBe(true);
  });
});
