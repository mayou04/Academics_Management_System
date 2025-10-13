import type { IUser } from "@/types/user";

interface AcademicInfoCardProps {
  user: IUser;
}

const AcademicInfoCard = ({ user }: AcademicInfoCardProps) => {
  return (
    <div className="rounded-lg bg-background-card shadow-sm p-6 h-full">
      <h3 className="text-lg font-semibold mb-4 text-text">Academic Information</h3>
      <ul className="space-y-2 text-sm text-text-light">
        <li>
          <span className="font-medium text-text">College:</span> College of Engineering and Applied Sciences
        </li>
        <li>
          <span className="font-medium text-text">Declared Major:</span> {user.major || "N/A"}
        </li>
        <li>
          <span className="font-medium text-text">Declared Double Major:</span> Applied Mathematics & Statistics
        </li>
        <li>
          <span className="font-medium text-text">Planned Majors:</span> Data Science
        </li>
        <li>
          <span className="font-medium text-text">Planned Minors:</span> Digital Art, Art Studio
        </li>
        <li>
          <span className="font-medium text-text">Entry Term:</span> Fall 2022
        </li>
        <li>
          <span className="font-medium text-text">Expected Graduation Term:</span> {user.graduationTerm || "N/A"}
        </li>
      </ul>
    </div>
  );
};

export default AcademicInfoCard;
