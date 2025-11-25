import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { User as IUser } from "@app-types";

interface ProfileHeaderProps {
  user: IUser;
}

const ProfileHeader = ({ user }: ProfileHeaderProps) => {
  const academicRecord = "academicRecord" in user ? user.academicRecord : undefined;

  const isAcademicRecordObject =
    academicRecord !== undefined && academicRecord !== null && typeof academicRecord !== "string";

  const standing = isAcademicRecordObject ? (academicRecord.standing ?? "N/A") : "N/A";
  // Calculate standing by summing all the stuff
  const cumulativeGpa =
    isAcademicRecordObject && typeof academicRecord.cumulativeGpa === "number"
      ? academicRecord.cumulativeGpa.toFixed(2)
      : "N/A";
  // Fallback to cumulativeEarnedCredits if cumulativeCredits is missing
  const cumulativeAttemptedCredits =
    isAcademicRecordObject && typeof academicRecord.cumulativeAttemptedCredits === "number"
      ? academicRecord.cumulativeAttemptedCredits
      : 0;
  const cumulativeEarnedCredits =
    isAcademicRecordObject && typeof academicRecord.cumulativeEarnedCredits === "number"
      ? academicRecord.cumulativeEarnedCredits
      : 0;

  // Get most recent semester for term GPA
  // removed unused completedSemesters variable
  const programs = isAcademicRecordObject ? (academicRecord.programs ?? []) : [];

  return (
    <div className="rounded-lg bg-primary-light p-6 flex items-center gap-6">
      <Avatar className="w-16 h-16 text-xl bg-primary text-primary-onPrimary flex items-center justify-center overflow-hidden">
        {user.picture ? (
          <img
            src={user.picture}
            alt={"Profile"}
            className="w-full h-full object-cover"
            style={{ borderRadius: "50%" }}
          />
        ) : (
          <span>{user?.name ? user.name[0] : "?"}</span>
        )}
      </Avatar>
      <div className="flex-1">
        <h2 className="text-2xl font-bold mb-1 text-text">{user?.name || "Student"}</h2>
        <div className="text-text-light mb-1">
          {programs.length ? programs.map((p) => (typeof p === "string" ? p : p.name)).join(", ") : "Undeclared"}
        </div>
        <div className="flex items-center gap-2 text-xs text-text-light">
          <Badge variant="default" className="font-bold bg-primary text-primary-onPrimary">
            {standing}
          </Badge>
          <span>SBU ID: {user.SBU_ID}</span>
          <span>Email: {user?.email || ""}</span>
        </div>
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold text-text">{cumulativeGpa}</div>
        <div className="text-xs text-text-light">Cumulative GPA</div>
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold text-text">{cumulativeAttemptedCredits}</div>
        <div className="text-xs text-text-light">Cumulative Credits Attempted</div>
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold text-text">{cumulativeEarnedCredits}</div>
        <div className="text-xs text-text-light">Cumulative Credits Earned</div>
      </div>
    </div>
  );
};

export default ProfileHeader;
