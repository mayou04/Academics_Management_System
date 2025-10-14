import type { IUser } from "@/types/user";
import { Badge } from "@/components/ui/badge";

interface AcademicInfoCardProps {
  user: IUser;
}

const AcademicInfoCard = ({ user }: AcademicInfoCardProps) => {
  const academicRecord = user.academicRecord;
  const majors = academicRecord?.programs.filter((p) => p.type === "Major") || [];
  const minors = academicRecord?.programs.filter((p) => p.type === "Minor") || [];
  const holds = academicRecord?.accountHolds || [];
  const waivedConflicts = academicRecord?.waivedTimeConflicts || [];

  return (
    <div className="rounded-lg bg-background-card shadow-sm p-6 h-full">
      <h3 className="text-lg font-semibold mb-4 text-text">Academic Information</h3>
      <ul className="space-y-2 text-sm text-text-light">
        <li>
          <span className="font-medium text-text">College:</span> College of Engineering and Applied Sciences
        </li>
        <li>
          <span className="font-medium text-text">Declared Majors:</span>{" "}
          {majors.map((m) => m.name).join(", ") || "None"}
        </li>
        <li>
          <span className="font-medium text-text">Declared Minors:</span>{" "}
          {minors.map((m) => m.name).join(", ") || "None"}
        </li>
        <li>
          <span className="font-medium text-text">Class Standing:</span> {academicRecord?.standing || "N/A"}
        </li>
        <li>
          <span className="font-medium text-text">Expected Graduation:</span> {user.graduationTerm || "Not Set"}
        </li>
        {holds.length > 0 && (
          <li>
            <span className="font-medium text-text">Registration Holds:</span>
            <div className="mt-1 space-y-1">
              {holds.map((hold) => (
                <Badge key={hold._id} variant="destructive" className="mr-1">
                  {hold.type}
                </Badge>
              ))}
            </div>
          </li>
        )}
        {waivedConflicts.length > 0 && (
          <li>
            <span className="font-medium text-text">Waived Time Conflicts:</span>
            <div className="mt-1 text-xs">{waivedConflicts.length} conflict(s) waived</div>
          </li>
        )}
      </ul>
    </div>
  );
};

export default AcademicInfoCard;
