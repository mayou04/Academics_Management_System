import { RegistrarModel, AcademicAdvisorModel, InstructorModel, StudentModel } from "../db/user.schema";
import { AcademicRecordModel, ProgramModel, UniversityRequirementModel } from "../db/academic.schema";
import { CourseModel, CourseSectionModel, LocationModel } from "../db/course.schema";
import { SemesterModel } from "../db/semester.schema";
import type { Student } from "../../../types";
import { setupTestDatabase, clearDatabase } from "../tests/testHelpers";

/* eslint-disable @typescript-eslint/no-explicit-any */

describe("importAcademicCalendar integration (Fall 2025)", () => {
  beforeAll(
    async () =>
      await setupTestDatabase({
        academicCalendars: [1258],
      }),
  );

  afterAll(async () => await clearDatabase());

  it("should import academic calendar fields for Fall 2025", async () => {
    const semester = await SemesterModel.find();
    expect(semester.length).toBe(1);
    const s = semester[0];
    expect(s.semesterId).toBe(1258);
    // Dates are stored in UTC. YAML dates are NY time (midnight), converted to UTC:
    // - EDT (UTC-4): Aug 29, Sep 5, Oct 24, Oct 27 → add 4 hours
    // - EST (UTC-5): Nov 3, Dec 18 → add 5 hours
    expect(s.GPNCSelectionEnd?.toISOString()).toBe("2025-10-24T04:00:00.000Z"); // Oct 24 EDT
    expect(s.advancedRegistrationBegins?.toISOString()).toBe("2025-11-03T05:00:00.000Z"); // Nov 3 EST
    expect(s.courseWithdrawalEnd?.toISOString()).toBe("2025-10-24T04:00:00.000Z"); // Oct 24 EDT
    expect(s.majorMinorChangeEnd?.toISOString()).toBe("2025-08-29T04:00:00.000Z"); // Aug 29 EDT
    expect(s.majorMinorChangeStart?.toISOString()).toBe("2025-10-27T04:00:00.000Z"); // Oct 27 EDT
    expect(s.semesterEnd?.toISOString()).toBe("2025-12-18T05:00:00.000Z"); // Dec 18 EST
    expect(s.waitlistDate?.toISOString()).toBe("2025-08-29T04:00:00.000Z"); // Aug 29 EDT
    expect(s.waitlistProcessEnd?.toISOString()).toBe("2025-09-05T04:00:00.000Z"); // Sep 5 EDT
  });
});

describe("importDegrees integration (core 6, graduation_requirements)", () => {
  beforeAll(
    async () =>
      await setupTestDatabase({
        degrees: ["all", "graduation_requirements"],
      }),
  );

  afterAll(async () => await clearDatabase());

  it("should import graduation_requirements with correct requisite structure", async () => {
    const requirements = await UniversityRequirementModel.find().lean();
    expect(requirements.length).toBe(2);

    // Find CREDITS_TOTAL requirement
    const creditsReq = requirements.find((r) => r.type === "CREDITS_TOTAL");
    expect(creditsReq).toBeDefined();
    if (creditsReq) {
      expect(creditsReq.requisite).toBeDefined();
      expect(creditsReq.requisite.type).toBe("ATTRIBUTE");
      expect(creditsReq.requisite.attribute).toBe("CREDITS");
      expect(creditsReq.requisite.value).toBe(120);
      expect(Array.isArray(creditsReq.requisite.children)).toBe(true);
      expect(creditsReq.requisite.children.length).toBe(0);
    }

    // Find SBC requirement
    const sbcReq = requirements.find((r) => r.type === "SBC");
    expect(sbcReq).toBeDefined();
    if (sbcReq) {
      expect(sbcReq.requisite).toBeDefined();
      expect(sbcReq.requisite.type).toBe("AND");
      expect(Array.isArray(sbcReq.requisite.children)).toBe(true);
      expect(sbcReq.requisite.children.length).toBeGreaterThan(0);
    }
  });

  it("should import 10 programs (i.e. degrees)", async () => {
    const programs = await ProgramModel.find();
    expect(programs.length).toBe(10);
  });

  it("should import CSE major with correct structure", async () => {
    const cseMajors = await ProgramModel.find({ type: "Major", programCode: "CSE" }).lean();
    expect(cseMajors.length).toBe(1);
    const cseMajor = cseMajors[0];

    expect(cseMajor.degree).toBe("BS");
    expect(cseMajor.college).toBe("CEAS");

    expect(cseMajor.admissionRequisite).toBeDefined();
    expect(cseMajor.admissionRequisite.type).toBe("AND");
    expect(cseMajor.admissionRequisite.children.length).toBeGreaterThan(0);

    expect(cseMajor.degreeRequisite).toBeDefined();
    expect(cseMajor.degreeRequisite.type).toBe("AND");
    expect(cseMajor.degreeRequisite.children.length).toBeGreaterThan(0);
  });

  it("should import POL minor with correct structure", async () => {
    const polMinors = await ProgramModel.find({ type: "Minor", programCode: "POL" }).lean();
    expect(polMinors.length).toBe(1);
    const polMinor = polMinors[0];

    expect(polMinor.degree).toBe("");
    expect(polMinor.college).toBe("CAS");

    expect(polMinor.admissionRequisite).toBeNull();

    expect(polMinor.degreeRequisite).toBeDefined();
    expect(polMinor.degreeRequisite.type).toBe("CONSTRAINT");
    expect(polMinor.degreeRequisite.minGrade).toBe("C");
    expect(polMinor.degreeRequisite.children.length).toBe(0);
  });
});

describe("importUsers integration (users1.yaml)", () => {
  beforeAll(
    async () =>
      await setupTestDatabase({
        users: ["default"],
        academicCalendars: [1258],
        degrees: ["all", "graduation_requirements"],
        // courses: ["cse", "ams", "bio", "eco", "pol", "psy"],
        // courseSections: [
        //   {
        //     key: "fall2025",
        //     semesterId: 1258, // Fall 2025
        //     subjects: ["CSE", "AMS"],
        //     replaceExisting: true,
        //   },
        // ],
      }),
  );

  afterAll(async () => await clearDatabase());

  it("should import all registrars", async () => {
    const registrars = await RegistrarModel.find().lean();
    expect(registrars.length).toBe(2);
    expect(registrars[0].name).toMatch(/Rob Rogers|Ralph Randall/);
  });

  it("should import all academic advisors", async () => {
    const advisors = await AcademicAdvisorModel.find().lean();
    expect(advisors.length).toBe(2);
    expect(advisors[0].name).toMatch(/Alan Alda|Kevin Kamper/);
  });

  it("should import all instructors", async () => {
    const instructors = await InstructorModel.find().lean();
    expect(instructors.length).toBe(2);
    expect(instructors[0].name).toMatch(/Scott Stoller|Alan Turing/);
  });

  it("should import the sole student and their academic record", async () => {
    const students = await StudentModel.find();
    expect(students.length).toBe(1);
    const studentObj = students[0].toObject() as unknown as Student;
    expect(studentObj.name).toBe("Charles Brown");
    expect(studentObj.email).toBe("charlie.brown@stonybrook.edu");
    expect(studentObj.academicRecord).toBeDefined();

    // Academic Record
    const record = await AcademicRecordModel.findById(studentObj.academicRecord)
      .populate({ path: "programs", model: ProgramModel })
      .populate({ path: "plannedPrograms", model: ProgramModel })
      .lean();

    expect(record).not.toBeNull();
    if (record) {
      // expect(record.cumulativeGpa).toBeGreaterThan(0);
      expect(record.cumulativeAttemptedCredits).toBeGreaterThanOrEqual(23);
      expect(record.cumulativeEarnedCredits).toBeGreaterThanOrEqual(13);
      expect(record.standing).toBe("U1");

      const programs = [
        {
          programCode: "CSE",
          degree: "BS",
          type: "Major",
        },
        {
          programCode: "AMS",
          degree: "BS",
          type: "Major",
        },
      ];

      // Check programs
      expect(record.programs).toHaveLength(2);
      const minimalPrograms = record.programs.map((p: any) => ({
        programCode: p.programCode,
        degree: p.degree,
        type: p.type,
      }));
      expect(minimalPrograms).toEqual(expect.arrayContaining(programs));

      const plannedPrograms = [
        {
          programCode: "POL",
          degree: "",
          type: "Minor",
        },
      ];

      // Check plannedPrograms
      const minimalPlannedPrograms = record.plannedPrograms.map((p: any) => ({
        programCode: p.programCode,
        degree: p.degree,
        type: p.type,
      }));
      expect(minimalPlannedPrograms).toEqual(plannedPrograms);

      // TODO: check transfer_courses, classes, course_plan and ensure they're also linked
    }
  });
});

describe("importCourse integration (core 6 - Fall 2025)", () => {
  beforeAll(
    async () =>
      await setupTestDatabase({
        courses: ["cse", "ams", "bio", "eco", "pol", "psy"],
      }),
  );

  afterAll(async () => await clearDatabase());

  it("should import all courses present in the yaml", async () => {
    const courses = await CourseModel.find();
    expect(courses.length).toBe(347);
  });

  it("should import CSE 101 with correct structure", async () => {
    const courses = await CourseModel.find({ department: "CSE", number: 101 }).lean();
    expect(courses.length).toBe(1);

    const course = courses[0];
    expect(course).toBeDefined();
    expect(course.courseCode).toBe("CSE101");
    expect(course.credits).toBe(4);
    expect(course.sbcs).toEqual(["TECH"]);
  });

  it("should import AMS 151 with correct structure", async () => {
    const courses = await CourseModel.find({ department: "AMS", number: 151 }).lean();
    expect(courses.length).toBe(1);
    const course = courses[0];
    expect(course).toBeDefined();
    expect(course.courseCode).toBe("AMS151");
    expect(course.credits).toBe(3);
    expect(course.sbcs).toEqual(["QPS"]);
  });

  it("should import BIO 202 with correct structure", async () => {
    const courses = await CourseModel.find({ department: "BIO", number: 202 }).lean();
    expect(courses.length).toBe(1);
    const course = courses[0];
    expect(course).toBeDefined();
    expect(course.courseCode).toBe("BIO202");
    expect(course.credits).toBe(3);
    expect(course.sbcs).toEqual(["STEM"]);
  });

  it("should import ECO 320 with correct structure", async () => {
    const courses = await CourseModel.find({ department: "ECO", number: 320 }).lean();
    expect(courses.length).toBe(1);
    const course = courses[0];
    expect(course).toBeDefined();
    expect(course.courseCode).toBe("ECO320");
    expect(course.credits).toBe(4);
    expect(course.sbcs).toEqual([]);
  });

  it("should import POL 102 with correct structure", async () => {
    const courses = await CourseModel.find({ department: "POL", number: 102 }).lean();
    expect(courses.length).toBe(1);
    const course = courses[0];
    expect(course).toBeDefined();
    expect(course.courseCode).toBe("POL102");
    expect(course.credits).toBe(3);
    expect(course.sbcs).toEqual(["SBS", "USA"]);
  });

  it("should import PSY 201 with correct structure", async () => {
    const courses = await CourseModel.find({ department: "PSY", number: 201 }).lean();
    expect(courses.length).toBe(1);
    const course = courses[0];
    expect(course).toBeDefined();
    expect(course.courseCode).toBe("PSY201");
    expect(course.credits).toBe(3);
    expect(course.sbcs).toEqual(["QPS"]);
  });
});

describe("importRooms integration (rooms1.yaml)", () => {
  beforeAll(async () => {
    await setupTestDatabase({ rooms: ["room1"] });
  });

  afterAll(async () => await clearDatabase());

  it("should import all rooms from rooms1.yaml with correct properties", async () => {
    const expectedRooms = [
      { building: "FREY HALL", room: "317", capacity: 60 },
      { building: "HARRIMAN HLL", room: "137", capacity: 100 },
      { building: "JAVITS LECTR", room: "102", capacity: 80 },
    ];

    const rooms = await LocationModel.find().lean();
    expect(rooms.length).toBe(3);

    expectedRooms.forEach((expected) => {
      const found = rooms.find(
        (r) => r.building === expected.building && r.room === expected.room && r.capacity === expected.capacity,
      );
      expect(found).toBeDefined();
    });
  });
});

// describe("importCourseSection integration (Fall 2025)", () => {
//   beforeAll(
//     async () =>
//       await setupTestDatabase({
//         rooms: ["default"],
//         academicCalendars: ["default"], // TODO: remove this import
//         courses: ["cse", "ams", "bio", "eco", "pol", "psy"],
//         courseSections: [
//           {
//             key: "fall2025",
//             semesterId: 1258, // Fall 2025
//             subjects: ["CSE", "AMS", "BIO", "ECO", "POL", "PSY"],
//             replaceExisting: true,
//           },
//         ],
//       }),
//     30000, // TODO: remove once courseSection has intermediary step | 30 seconds
//   );
//
//   afterAll(async () => await clearDatabase());
//
//   it("should import all course sections", async () => {
//     const numberOfSections = 1181;
//
//     const sections1 = await CourseSectionModel.find();
//     expect(sections1.length).toBe(numberOfSections);
//
//     // find Fall 2025 only
//     const sections2 = await CourseSectionModel.find({ semesterId: 1258 });
//     expect(sections2.length).toBe(numberOfSections);
//   });
//
//   it("should import all sections of BIO 202", async () => {
//     const sections = await CourseSectionModel.find({}).populate("course");
//     const bio202Sections = sections.filter((s) => (s.course as any)?.courseCode === "BIO202");
//     expect(bio202Sections.length).toBe(2);
//
//     // Assign s0 and s1 for clarity
//     const [s0, s1] = bio202Sections;
//
//     const sectionNumbers = [s0.sectionNumber, s1.sectionNumber].sort();
//     expect(sectionNumbers).toEqual(["01", "02"]);
//
//     // classNumbers should not be equivalent
//     expect(s0.classNumber).not.toBe(s1.classNumber);
//
//     // instructors should be equivalent (regardless of order)
//     const instructorsA = [...s0.instructors].sort();
//     const instructorsB = [...s1.instructors].sort();
//     expect(instructorsA).toEqual(instructorsB);
//
//     // meetingTimes should be array of length 1
//     expect(Array.isArray(s0.meetingTimes)).toBe(true);
//     expect(Array.isArray(s1.meetingTimes)).toBe(true);
//     expect(s0.meetingTimes.length).toBe(1);
//     expect(s1.meetingTimes.length).toBe(1);
//
//     // meetingTimes[0].timeStart should not be equivalent
//     expect(s0.meetingTimes[0].timeStart).not.toBe(s1.meetingTimes[0].timeStart);
//
//     // type should be "LEC"
//     expect(s0.type).toBe("LEC");
//     expect(s1.type).toBe("LEC");
//   });
//
//   it("should import all sections of CSE 114 with correct structure", async () => {
//     const sections = await CourseSectionModel.find({}).populate("course");
//     const cse114Sections = sections.filter((s) => (s.course as any)?.courseCode === "CSE114");
//     expect(cse114Sections.length).toBe(10);
//
//     const expectedSectionNumbers = ["01", "02", "L01", "L02", "L03", "L04", "L05", "L06", "L07", "L08"];
//     const actualSectionNumbers = cse114Sections.map((s) => s.sectionNumber).sort();
//     expect(actualSectionNumbers).toEqual(expectedSectionNumbers.sort());
//
//     // Find LEC sections
//     const lecSections = cse114Sections.filter((s) => s.sectionNumber === "01" || s.sectionNumber === "02");
//     expect(lecSections.length).toBe(2);
//     lecSections.forEach((s) => {
//       expect(s.associatedSections.length).toBe(4);
//       expect(s.type).toBe("LEC");
//     });
//
//     // Intersection of associatedSections should be empty
//     const assocA = lecSections[0].associatedSections.map(String);
//     const assocB = lecSections[1].associatedSections.map(String);
//     const intersection = assocA.filter((id) => assocB.includes(id));
//     expect(intersection.length).toBe(0);
//
//     // Find LAB sections
//     const labSections = cse114Sections.filter((s) => s.sectionNumber.startsWith("L"));
//     expect(labSections.length).toBe(8);
//     labSections.forEach((s) => {
//       expect(s.associatedSections.length).toBe(0);
//       expect(s.type).toBe("LAB");
//     });
//
//     // All classNumbers should be unique
//     const classNumbers = cse114Sections.map((s) => s.classNumber);
//     const uniqueClassNumbers = new Set(classNumbers);
//     expect(uniqueClassNumbers.size).toBe(10);
//   });
//
//   it("should link existing rooms (Frey 317: 60 capacity)", async () => {
//     const sections = await CourseSectionModel.find().populate({
//       path: "meetingTimes.location",
//       model: LocationModel,
//     });
//     const matchingSections = sections.filter((section) =>
//       section.meetingTimes.some(
//         (mt) =>
//           mt.location &&
//           (mt.location as any).building === "FREY HALL" &&
//           (mt.location as any).room === "317" &&
//           (mt.location as any).capacity === 60,
//       ),
//     );
//     expect(matchingSections.length).toBe(6);
//   });
// });
