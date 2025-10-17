import type { User as IUser } from "@app-types";
import { UserRole } from "@app-types/enums";
import { Badge } from "@/components/ui/badge";

interface AcademicInfoCardProps {
  user: IUser;
}

const AcademicInfoCard = ({ user }: AcademicInfoCardProps) => {
  const isStudent = user.role === UserRole.Student;
  const academicRecord =
    isStudent && user.academicRecord && typeof user.academicRecord !== "string" ? user.academicRecord : null;
  const majors = academicRecord?.declaredMajors || [];
  const minors = academicRecord?.declaredMinors || [];
  const plannedMajors = academicRecord?.plannedMajors || [];
  const plannedMinors = academicRecord?.plannedMinors || [];
  const holds = academicRecord?.accountHolds || [];
  const waivedConflicts = academicRecord?.waivedTimeConflicts || [];

  return (
    <div className="rounded-lg bg-background-card shadow-sm p-6 h-full">
      <h3 className="text-xl font-bold mb-4 text-[#990000] border-b border-[#990000] pb-1">Academic Information</h3>
      <ul className="space-y-2 text-sm text-text-light">
        <li>
          <span className="font-bold text-[#990000]">College:</span> College of Engineering and Applied Sciences
        </li>
        <li>
          <span className="font-bold text-[#990000]">Declared Majors:</span>{" "}
          {majors.length > 0 ? majors.join(", ") : "None"}
        </li>
        <li>
          <span className="font-bold text-[#990000]">Declared Minors:</span>{" "}
          {minors.length > 0 ? minors.join(", ") : "None"}
        </li>
        <li>
          <span className="font-bold text-[#990000]">Planned Majors:</span>{" "}
          {plannedMajors.length > 0 ? plannedMajors.join(", ") : "None"}
        </li>
        <li>
          <span className="font-bold text-[#990000]">Planned Minors:</span>{" "}
          {plannedMinors.length > 0 ? plannedMinors.join(", ") : "None"}
        </li>
        <li>
          <span className="font-bold text-[#990000]">Class Standing:</span> {academicRecord?.standing || "N/A"}
        </li>
        {waivedConflicts.length > 0 && (
          <li>
            <span className="font-bold text-[#990000]">Waived Time Conflicts:</span>
            <div className="mt-1 text-xs">{waivedConflicts.length} conflict(s) waived</div>
          </li>
        )}
      </ul>
    </div>
  );
};

export default AcademicInfoCard;
