/// <reference types="jest" />
import { RegistrarModel, AcademicAdvisorModel, InstructorModel, StudentModel } from "../db/user.schema";
import { AcademicRecordModel } from "../db/academic.schema";
import type { Student, AcademicRecord } from "../../../types";
import { setupTestDB, teardownDB } from "../tests/setupTestDB";

describe("importUsers integration (users1.yaml)", () => {
  beforeAll(async () => await setupTestDB({ users: ["default"] }));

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
    expect(studentObj.degrees).toEqual(["BS", "BS"]);
    expect(studentObj.academicRecord).toBeDefined();

    // Academic Record
    const recordDoc = await AcademicRecordModel.findById(studentObj.academicRecord);
    expect(recordDoc).not.toBeNull();
    if (recordDoc) {
      const record = recordDoc.toObject() as unknown as AcademicRecord;
      expect(record.cumulativeGpa).toBeGreaterThan(0);
      expect(record.declaredMajors).toEqual(["CSE", "AMS"]);
      expect(record.declaredMinors).toEqual([]);
      expect(record.plannedMinors).toEqual(["POL"]);
      expect(record.accountHolds?.length ?? 0).toBeGreaterThanOrEqual(0);
      expect(record.waivedTimeConflicts?.length ?? 0).toBeGreaterThanOrEqual(0);
    }
  });
});
