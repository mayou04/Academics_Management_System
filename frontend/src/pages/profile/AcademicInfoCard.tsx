import type { Student } from "@app-types";
// Minimal Program type for frontend display
type Program = {
  type: string;
  name?: string;
  programCode?: string;
  code?: string;
  degree?: string;
};
// Type guard for Program objects
// ...existing code...
import type { User as IUser } from "@app-types";
import { UserRole } from "@app-types/enums";

interface AcademicInfoCardProps {
  user: IUser;
}

const AcademicInfoCard = ({ user }: AcademicInfoCardProps) => {
  const isStudent = user.role === UserRole.Student;
  type SemYear = { semester?: string; year?: number };
  const formatSemYear = (obj: SemYear | undefined) =>
    obj && obj.semester && obj.year ? `${obj.semester} ${obj.year}` : "";

  // ...existing code...

  // Only access student-specific fields if user is Student
  const studentUser: Student | undefined = isStudent ? (user as Student) : undefined;
  const academicRecord =
    isStudent && studentUser?.academicRecord && typeof studentUser.academicRecord !== "string"
      ? studentUser.academicRecord
      : undefined;

  console.log(user);
  // Debug: log academic record fields to check API population
  console.log("academicRecord.programs:", academicRecord?.programs);
  console.log("academicRecord.plannedPrograms:", academicRecord?.plannedPrograms);

  // Remove references to missing fields (e.g., universityEntry, plannedDegrees)
  const directAdmit = academicRecord?.directAdmit ?? null;
  const AOI = academicRecord?.AOI ?? null;
  const college = academicRecord?.college ?? null;
  // Display declared/planned majors/minors using full program objects
  const programs: (Program | string)[] = Array.isArray(academicRecord?.programs) ? academicRecord.programs : [];
  const plannedPrograms: (Program | string)[] = Array.isArray(academicRecord?.plannedPrograms)
    ? academicRecord.plannedPrograms
    : [];

  const majors = programs
    .filter((p): p is Program => typeof p === "object" && p?.type === "Major")
    .map((p) => `${p.name || p.programCode || p.code || ""}${p.degree ? " (" + p.degree + ")" : ""}`);
  const minors = programs
    .filter((p): p is Program => typeof p === "object" && p?.type === "Minor")
    .map((p) => `${p.name || p.programCode || p.code || ""}${p.degree ? " (" + p.degree + ")" : ""}`);
  const plannedMajors = plannedPrograms
    .filter((p): p is Program => typeof p === "object" && p?.type === "Major")
    .map((p) => `${p.name || p.programCode || p.code || ""}${p.degree ? " (" + p.degree + ")" : ""}`);
  const plannedMinors = plannedPrograms
    .filter((p): p is Program => typeof p === "object" && p?.type === "Minor")
    .map((p) => `${p.name || p.programCode || p.code || ""}${p.degree ? " (" + p.degree + ")" : ""}`);

  return (
    <div className="rounded-lg bg-background-card shadow-sm p-6 h-full">
      <h3 className="text-xl font-bold mb-4 text-[#990000] border-b border-[#990000] pb-1">Academic Information</h3>
      <ul className="space-y-2 text-sm text-text-light">
        <li>
          <span className="font-bold text-[#990000]">College:</span> {college ? college : "None"}
        </li>
        <li>
          <span className="font-bold text-[#990000]">Direct Admit:</span> {directAdmit ? directAdmit : "None"}
        </li>
        <li>
          <span className="font-bold text-[#990000]">AOI:</span> {AOI ? AOI : "None"}
        </li>
        <li>
          <span className="font-bold text-[#990000]">Majors:</span> {majors.length > 0 ? majors.join(", ") : "None"}
        </li>
        <li>
          <span className="font-bold text-[#990000]">Minors:</span> {minors.length > 0 ? minors.join(", ") : "None"}
        </li>
        <li>
          <span className="font-bold text-[#990000]">Planned Majors:</span>{" "}
          {plannedMajors.length > 0 ? plannedMajors.join(", ") : "None"}
        </li>
        <li>
          <span className="font-bold text-[#990000]">Planned Minors:</span>{" "}
          {plannedMinors.length > 0 ? plannedMinors.join(", ") : "None"}
        </li>
      </ul>
    </div>
  );
};

export default AcademicInfoCard;
