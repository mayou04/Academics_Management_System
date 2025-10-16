import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { IUser } from "@/types/user";

interface ProfileHeaderProps {
  user: IUser;
}

const ProfileHeader = ({ user }: ProfileHeaderProps) => {
  const academicRecord = user.academicRecord;
  const standing = academicRecord?.standing || "Unknown";
  const cumulativeGpa = academicRecord?.cumulativeGpa?.toFixed(2) || "N/A";
  const cumulativeCredits = academicRecord?.cumulativeCredits || 0;

  // Get most recent semester for term GPA
  const completedSemesters = academicRecord?.completedSemesters || [];
  const latestSemester = completedSemesters[completedSemesters.length - 1];
  const termGpa = latestSemester?.termGpa?.toFixed(2) || "N/A";

  return (
    <div className="rounded-lg bg-primary-light p-6 flex items-center gap-6">
      <Avatar className="w-16 h-16 text-xl bg-primary text-primary-onPrimary flex items-center justify-center">
        {user?.picture ? (
          <img src={user.picture} alt={user?.name || "?"} className="rounded-full" />
        ) : (
          <span>{user?.name ? user.name[0] : "?"}</span>
        )}
      </Avatar>
      <div className="flex-1">
        <h2 className="text-2xl font-bold mb-1 text-text">{user?.name || "Student"}</h2>
        <div className="text-text-light mb-1">
          {academicRecord?.programs.map((p) => p.name).join(", ") || "Undeclared"}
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
        <div className={`text-2xl font-bold ${termGpa !== "N/A" ? "text-green-600" : "text-gray-400"}`}>{termGpa}</div>
        <div className="text-xs text-text-light">Term GPA</div>
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold text-text">{cumulativeGpa}</div>
        <div className="text-xs text-text-light">Cumulative GPA</div>
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold text-text">{cumulativeCredits}</div>
        <div className="text-xs text-text-light">Cumulative Credits</div>
      </div>
    </div>
  );
};

export default ProfileHeader;
