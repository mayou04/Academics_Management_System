import fs from "fs";
import path from "path";
import {
  importUsers,
  importRooms,
  importAcademicCalendar,
  importGraduationRequirements,
} from "@/import/import.service";

const dataFolder = "../../data/";

const userYamlFiles = {
  users1: "users/users1.yaml",
  student_full_1: "users/student_full_1.yaml",
  student_full_2: "users/student_full_2.yaml",
} as const;

const roomYamlFiles = {
  rooms1: "rooms/rooms1.yaml",
} as const;

const academicCalendarYamlFiles = {
  academic_calendar_Fall2025: "academic_calendars/academic_calendar_Fall2025.yaml",
} as const;

const graduationRequirementsYamlFiles = {
  graduation_requirements: "graduation_requirements/graduation_requirements.yaml",
} as const;

const degreeYamlFiles = {
  ams_degree: "degrees/ams-degree.yaml",
  bio_degree: "degrees/bio-degree.yaml",
  cse_degree: "degrees/cse-degree.yaml",
  eco_degree: "degrees/eco-degree.yaml",
  pol_degree: "degrees/pol-degree.yaml",
  psy_degree: "degrees/psy-degree.yaml",
  sample_degree: "degrees/sample-degree.yaml",
} as const;

export type SetupDBOptions = {
  users?: Array<keyof typeof userYamlFiles>;
  rooms?: Array<keyof typeof roomYamlFiles>;
  academicCalendars?: Array<keyof typeof academicCalendarYamlFiles>;
  graduationRequirements?: Array<keyof typeof graduationRequirementsYamlFiles>;
  degrees?: Array<keyof typeof degreeYamlFiles>;
};

async function importYamlBatch<T extends Record<string, string>>(
  mapping: T,
  selected: Array<keyof T> | undefined,
  importFn: (yaml: string) => Promise<unknown>,
) {
  if (!selected) return;
  for (const key of selected) {
    const yamlPath = path.resolve(__dirname, dataFolder + mapping[key]);
    const yamlContent = fs.readFileSync(yamlPath, "utf8");
    await importFn(yamlContent);
  }
}

export async function setupDB(options: SetupDBOptions) {
  await importYamlBatch(userYamlFiles, options.users, importUsers);
  await importYamlBatch(roomYamlFiles, options.rooms, importRooms);
  await importYamlBatch(academicCalendarYamlFiles, options.academicCalendars, importAcademicCalendar);
  await importYamlBatch(graduationRequirementsYamlFiles, options.graduationRequirements, importGraduationRequirements);
  await importYamlBatch(degreeYamlFiles, options.degrees, importGraduationRequirements);
}
