import { ShieldCheck } from "lucide-react";
import type { CourseWaiver } from "@/types/degreeStatus";
import { ApiResponse } from "@shared/apiResponse";
import { useAutoApiResource } from "@/hooks/api";
import type { User as IUser } from "@app-types";

interface WaivedCoursesCardProps {
  user: IUser;
  refreshKey?: number;
}

const WaivedCoursesCard = ({ user, refreshKey = 0 }: WaivedCoursesCardProps) => {
  // Fetch waivers for the user - refreshKey triggers re-render
  const waiversEndpoint = user?.SBU_ID ? `/waivers/student/${user.SBU_ID}` : null;
  const { data: waiversResponse } = useAutoApiResource<ApiResponse<{ waivers: CourseWaiver[] }>>(
    waiversEndpoint,
    undefined,
    refreshKey,
  );

  const waivers: CourseWaiver[] =
    waiversResponse?.success && waiversResponse.data && "waivers" in waiversResponse.data
      ? waiversResponse.data.waivers
      : [];

  // Calculate total waived credits (only from course waivers with credits)
  const totalWaivedCredits = waivers.reduce((sum: number, w: CourseWaiver) => sum + (w.credits || 0), 0);

  return (
    <div className="rounded-lg bg-background-card shadow-sm p-6 h-full">
      <h3 className="text-xl font-bold mb-4 text-[#990000] border-b border-[#990000] pb-1 flex items-center gap-2">
        <ShieldCheck className="h-5 w-5" />
        Waived Courses
      </h3>
      {waivers.length === 0 ? (
        <p className="text-sm text-muted-foreground">No waivers.</p>
      ) : (
        <div className="space-y-3">
          {waivers.map((waiver: CourseWaiver) => (
            <div key={waiver._id} className="p-3 bg-muted/50 rounded-md border-l-4 border-[#990000]">
              <div className="flex items-start justify-between mb-1">
                <span className="font-bold text-[#990000]">{waiver.courseId || waiver.type}</span>
                {waiver.credits && (
                  <span className="text-xs text-muted-foreground">
                    {waiver.credits} credit{waiver.credits !== 1 ? "s" : ""}
                  </span>
                )}
              </div>
              {waiver.description && <p className="text-xs text-muted-foreground mb-1">{waiver.description}</p>}
              {waiver.note && <p className="text-xs text-muted-foreground italic">{waiver.note}</p>}
              <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                {waiver.grade && (
                  <>
                    <span>Grade: {waiver.grade}</span>
                    <span>•</span>
                  </>
                )}
                <span>Granted: {waiver.grantedAt ? new Date(waiver.grantedAt).toLocaleDateString() : "N/A"}</span>
              </div>
            </div>
          ))}
          {totalWaivedCredits > 0 && (
            <div className="pt-3 border-t border-border">
              <div className="flex justify-between items-center">
                <span className="font-bold text-[#990000]">Total Waived Credits:</span>
                <span className="font-bold text-[#990000]">{totalWaivedCredits}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default WaivedCoursesCard;
