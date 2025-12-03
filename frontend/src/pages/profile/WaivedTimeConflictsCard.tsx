import React from "react";

// Accepts any object for waived time conflicts, not just IWaiver
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WaivedTimeConflictsCard: React.FC<{ user: any }> = ({ user }) => {
  // Try both academicRecord.waivedTimeConflicts and user.waived_time_conflicts for flexibility
  const waived = user.academicRecord?.waivedTimeConflicts || user.waived_time_conflicts || [];
  return (
    <div className="bg-white rounded-lg shadow p-4 mb-4 border border-gray-200">
      <h2 className="text-lg font-bold mb-2 text-[#990000]">Waived Time Conflicts</h2>
      {waived.length === 0 ? (
        <p className="text-gray-500 text-sm">No waived time conflicts.</p>
      ) : (
        <ul className="pl-2 text-sm">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {waived.map((conflict: any, idx: number) => {
            // TP: Copilot. Support both array and object targets
            let courses = "(No courses listed)";
            if (Array.isArray(conflict.target)) {
              courses = conflict.target.join(" & ");
            } else if (conflict.target && typeof conflict.target === "object") {
              courses = Object.values(conflict.target).join(" & ");
            }
            const approvedAt = conflict.grantedAt || conflict.approved_at || conflict.approvedAt || "N/A";
            const reason = conflict.description || conflict.reason || "N/A";
            return (
              <li key={idx} className="mb-3 border-l-4 border-[#990000] pl-3 bg-red-50 py-2 rounded">
                <div className="text-sm mb-1">
                  <span className="font-semibold text-[#990000]">Courses:</span> {courses}
                </div>
                <div className="text-sm mb-1">
                  <span className="font-semibold text-[#990000]">Approved At:</span>{" "}
                  {approvedAt && approvedAt !== "N/A" ? new Date(approvedAt).toLocaleDateString() : "N/A"}
                </div>
                <div className="text-sm">
                  <span className="font-semibold text-[#990000]">Reason:</span> {reason}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default WaivedTimeConflictsCard;
