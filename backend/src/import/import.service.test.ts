// @ts-expect-error: No types for @jest/globals ESM import
import { jest } from "@jest/globals";
import { RegistrarModel, AcademicAdvisorModel, InstructorModel, StudentModel } from "../db/user.schema";
import { AcademicRecordModel, ProgramModel } from "../db/academic.schema";
import type { Student, AcademicRecord } from "../../../types";
import { setupTestDB, teardownDB } from "../tests/setupTestDB";

// jest.setTimeout(30000); // only needed for section import ...

describe("importUsers integration (users1.yaml)", () => {
  beforeAll(
    async () =>
      await setupTestDB({
        users: ["default"],
        // rooms: ["default"],
        academicCalendars: ["default"],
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

  afterAll(async () => await teardownDB());

  it("should import all users from users1.yaml without errors", async () => {
    // Registrars
    const registrars = await RegistrarModel.find({});
    expect(registrars.length).toBe(2);
    expect(registrars[0].name).toMatch(/Rob Rogers|Ralph Randall/);

    // Academic Advisors
    const advisors = await AcademicAdvisorModel.find({});
    expect(advisors.length).toBe(2);
    expect(advisors[0].name).toMatch(/Alan Alda|Kevin Kamper/);

    // Instructors
    const instructors = await InstructorModel.find({});
    expect(instructors.length).toBe(2);
    expect(instructors[0].name).toMatch(/Scott Stoller|Alan Turing/);

    // Students
    const students = await StudentModel.find({});
    expect(students.length).toBe(1);
    const studentObj = students[0].toObject() as unknown as Student;
    expect(studentObj.name).toBe("Charles Brown");
    expect(studentObj.email).toBe("charlie.brown@stonybrook.edu");
    expect(studentObj.academicRecord).toBeDefined();

    // Academic Record
    const recordDoc = await AcademicRecordModel.findById(studentObj.academicRecord);
    expect(recordDoc).not.toBeNull();
    if (recordDoc) {
      const record = recordDoc.toObject() as unknown as AcademicRecord;
      // TODO expect(record.cumulativeGpa).toBeGreaterThan(0);

      // Check programs
      expect(record.programs).toHaveLength(2);
      const programs = await ProgramModel.find({ _id: { $in: record.programs } });
      expect(programs.some((p) => p.programCode === "CSE" && p.degree === "BS" && p.type === "Major")).toBe(true);
      expect(programs.some((p) => p.programCode === "AMS" && p.degree === "BS" && p.type === "Major")).toBe(true);

      // Check plannedPrograms
      expect(record.plannedPrograms).toHaveLength(1);
      const plannedPrograms = await ProgramModel.find({ _id: { $in: record.plannedPrograms } });
      expect(plannedPrograms[0].programCode).toBe("POL");
      expect(plannedPrograms[0].type).toBe("Minor");
    }
  });
});
