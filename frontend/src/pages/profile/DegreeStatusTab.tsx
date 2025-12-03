/**
 * Degree Status Tab - Shows admission and degree requirements with course waiver functionality
 * TP: GPT-4.1 - Implemented course waiver management, enhanced waiver dialog with registrar name support
 */
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle, ShieldCheck, Clock, AlertCircle, ChevronDown, ChevronRight, Undo2 } from "lucide-react";
import { useAutoApiResource } from "@/hooks/api";
import type { RequisiteEvaluationResult, ProgramStatus, CourseWaiver } from "@/types/degreeStatus";
import type { User as IUser } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";
import { useState, useCallback } from "react";
import { useRole } from "@/contexts/RoleContext";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/utils";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface DegreeStatusTabProps {
  user: IUser;
  onRefresh?: () => void;
  refreshKey?: number;
}

const DegreeStatusTab = ({ user, onRefresh, refreshKey: externalRefreshKey = 0 }: DegreeStatusTabProps) => {
  const { role } = useRole();
  const { user: currentUser } = useAuth();
  const isRegistrar = role === "Registrar";
  const [internalRefreshKey, setInternalRefreshKey] = useState(0);
  const [isWaiving, setIsWaiving] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogAction, setDialogAction] = useState<{
    type: "waive" | "unwaive";
    courseId: string;
    credits?: number;
  } | null>(null);
  const [note, setNote] = useState("");

  // Combine external and internal refresh keys
  const refreshKey = externalRefreshKey + internalRefreshKey;

  // Fetch detailed degree status from API using the user's SBU_ID
  // This ensures we always fetch the correct user's data regardless of how the page was accessed
  const apiEndpoint = user?.SBU_ID ? `/programs/degree-status/${user.SBU_ID}?refresh=${refreshKey}` : null;

  const { data: apiResponse, loading, error } = useAutoApiResource<ApiResponse<ProgramStatus[]>>(apiEndpoint);

  // Fetch waivers for registrars
  const waiversEndpoint = user?.SBU_ID && isRegistrar ? `/waivers/student/${user.SBU_ID}?refresh=${refreshKey}` : null;
  const { data: waiversResponse } = useAutoApiResource<ApiResponse<{ waivers: CourseWaiver[] }>>(waiversEndpoint);

  const handleWaiverUpdate = useCallback(() => {
    setInternalRefreshKey((prev) => prev + 1);
  }, []);

  const handleWaiveCourse = useCallback(
    async (courseId: string, credits: number = 3, note: string = "") => {
      if (!user?.SBU_ID || !currentUser?.SBU_ID || !currentUser?.name) return;

      setIsWaiving(courseId);
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data: any = await apiFetch("/waivers/waive-course", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentSbuId: user.SBU_ID,
            courseId,
            credits,
            grade: "P",
            note,
            registrarName: currentUser.name,
          }),
        });

        if (data.success) {
          toast.success(`Waived ${courseId}`);
          handleWaiverUpdate();
          onRefresh?.();
        } else {
          toast.error(data.message || "Failed to waive course");
        }
      } catch (err) {
        console.error("Error waiving course:", err);
        toast.error("Error waiving course");
      } finally {
        setIsWaiving(null);
      }
    },
    [user?.SBU_ID, currentUser?.SBU_ID, handleWaiverUpdate],
  );

  const handleUnwaiveCourse = useCallback(
    async (courseId: string, note: string = "") => {
      if (!user?.SBU_ID || !currentUser?.SBU_ID || !currentUser?.name) return;
      setIsWaiving(courseId);
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data: any = await apiFetch("/waivers/unwaive-course", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentSbuId: user.SBU_ID,
            courseId,
            note,
            registrarName: currentUser.name,
          }),
        });

        if (data.success) {
          toast.success(`Removed waiver for ${courseId}`);
          handleWaiverUpdate();
          onRefresh?.();
        } else {
          toast.error(data.message || "Failed to remove waiver");
        }
      } catch (err) {
        console.error("Error removing waiver:", err);
        toast.error("Error removing waiver");
      } finally {
        setIsWaiving(null);
      }
    },
    [user?.SBU_ID, currentUser?.SBU_ID, handleWaiverUpdate, onRefresh],
  );

  // Handle dialog confirm
  const handleDialogConfirm = useCallback(async () => {
    if (!dialogAction) return;

    setDialogOpen(false);

    if (dialogAction.type === "waive") {
      await handleWaiveCourse(dialogAction.courseId, dialogAction.credits || 3, note);
    } else {
      await handleUnwaiveCourse(dialogAction.courseId, note);
    }

    setNote("");
    setDialogAction(null);
  }, [dialogAction, note, handleWaiveCourse, handleUnwaiveCourse]);

  // Handle opening waive/unwaive dialog
  const openWaiveDialog = useCallback((courseId: string, credits: number = 3) => {
    setDialogAction({ type: "waive", courseId, credits });
    setNote("");
    setDialogOpen(true);
  }, []);

  const openUnwaiveDialog = useCallback((courseId: string) => {
    setDialogAction({ type: "unwaive", courseId });
    setNote("");
    setDialogOpen(true);
  }, []);

  // Extract the actual data from the API response
  // Handle both simple (data: ProgramStatus[]) and paginated (data: ProgramStatus[][]) responses
  let degreeStatusData: ProgramStatus[] = [];
  if (apiResponse?.success && apiResponse.data) {
    if (apiResponse.type === "simple") {
      degreeStatusData = apiResponse.data;
    } else if (apiResponse.type === "paginated") {
      // Flatten paginated response
      degreeStatusData = apiResponse.data.flat();
    }
  }

  // Helper functions
  const getStatusIcon = (satisfied: boolean, waived: boolean) => {
    if (waived) {
      return <ShieldCheck className="h-5 w-5 text-blue-600" />;
    }
    if (satisfied) {
      return <CheckCircle2 className="h-5 w-5 text-green-600" />;
    }
    return <Circle className="h-5 w-5 text-gray-400" />;
  };

  const getStatusBadge = (satisfied: boolean, waived: boolean, pending?: boolean) => {
    if (waived) {
      return (
        <Badge className="bg-blue-100 text-blue-800 border-blue-300" variant="outline">
          Waived
        </Badge>
      );
    }
    if (pending) {
      return (
        <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300" variant="outline">
          Pending
        </Badge>
      );
    }
    if (satisfied) {
      return (
        <Badge className="bg-green-100 text-green-800 border-green-300" variant="outline">
          Satisfied
        </Badge>
      );
    }
    return (
      <Badge className="bg-red-100 text-red-800 border-red-300" variant="outline">
        Unsatisfied
      </Badge>
    );
  };

  // Helper component to render a single requisite node (separate component to use hooks properly)
  const RequisiteNode = ({
    result,
    depth = 0,
    getStatusIcon,
    getStatusBadge,
  }: {
    result: RequisiteEvaluationResult;
    depth?: number;
    getStatusIcon: (satisfied: boolean, waived: boolean) => React.ReactElement;
    getStatusBadge: (satisfied: boolean, waived: boolean, pending?: boolean) => React.ReactElement;
  }) => {
    const indent = depth * 24; // 24px per level
    const [isExpanded, setIsExpanded] = useState(true);
    const hasChildren = result.children && result.children.length > 0;
    const hasCourses = result.coursesUsed && result.coursesUsed.length > 0;

    // Determine if this is pending (courses in progress with IP or R grades)
    // If all courses have letter grades (not IP/R), consider it satisfied even if backend says unsatisfied
    const hasInProgressCourses =
      hasCourses && result.coursesUsed!.some((c) => c.grade === "IP" || c.grade === "R" || c.grade === "N/A");
    const isPending = !result.satisfied && !result.waived && hasInProgressCourses;

    // Get list of waived course IDs
    const waivedCourseIds =
      waiversResponse?.type === "simple" ? (waiversResponse.data?.waivers || []).map((w) => w.courseId) : [];

    // Check if this is a course requirement by looking for patterns like:
    // - "Complete CSE 385"
    // - "Complete CSE 312"
    const courseIdMatch = result.description?.match(/(?:Complete\s+)?([A-Z]{3}\s+\d{3})/);
    const isCourseRequirement = !!courseIdMatch;
    const requirementCourseId = courseIdMatch?.[1];

    // Check if waived either from waivers list OR from coursesUsed with "(Waived)" suffix
    const hasWaivedCourse = hasCourses && result.coursesUsed!.some((c) => c.semester === "(Waived)");
    const isRequirementWaived = requirementCourseId
      ? waivedCourseIds.includes(requirementCourseId) || hasWaivedCourse
      : false;
    const isCurrentlyWaivingRequirement = requirementCourseId ? isWaiving === requirementCourseId : false;

    // Show waive/unwaive button if:
    // 1. It's a course requirement (has course ID)
    // 2. Either: not satisfied OR is waived (so we can unwaive)
    // 3. It's not pending (in progress)
    // 4. User is a registrar
    const canWaive = isCourseRequirement && (!result.satisfied || isRequirementWaived) && !isPending && isRegistrar;

    return (
      <div className="space-y-2">
        <div
          className="flex items-center justify-between p-2 rounded hover:bg-accent/50 transition-colors cursor-pointer"
          style={{ marginLeft: `${indent}px` }}
          onClick={() => (hasChildren || hasCourses) && setIsExpanded(!isExpanded)}
        >
          <div className="flex items-center gap-3 flex-1">
            {(hasChildren || hasCourses) &&
              (isExpanded ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              ))}
            {getStatusIcon(result.satisfied, result.waived || isRequirementWaived || false)}
            <div className="flex-1">
              <h4 className="font-medium text-sm">{result.description || "Requirement"}</h4>
              {result.progress && (
                <p className="text-xs text-muted-foreground">
                  {result.progress.current} of {result.progress.required} {result.progress.unit}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {getStatusBadge(result.satisfied, result.waived || isRequirementWaived || false, isPending)}
            {canWaive && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 ml-2"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isRequirementWaived) {
                    openUnwaiveDialog(requirementCourseId!);
                  } else {
                    openWaiveDialog(requirementCourseId!, 3);
                  }
                }}
                disabled={isCurrentlyWaivingRequirement}
                title={isRequirementWaived ? "Remove waiver" : "Waive requirement"}
              >
                {isRequirementWaived ? (
                  <Undo2 className="h-3.5 w-3.5 text-blue-600" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 hover:text-blue-600" />
                )}
              </Button>
            )}
          </div>
        </div>

        {/* Show courses used for this requirement */}
        {isExpanded && hasCourses && (
          <div style={{ marginLeft: `${indent + 32}px` }} className="space-y-1">
            {result.coursesUsed!.map((course, idx) => {
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs p-2 rounded bg-muted/50 border border-border"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3 w-3 text-green-600" />
                    <span className="font-medium">{course.courseId}</span>
                    {course.courseName && <span className="text-muted-foreground">- {course.courseName}</span>}
                    {course.semester && <span className="text-muted-foreground text-[10px]">({course.semester})</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    {course.credits && <span className="text-muted-foreground">{course.credits} cr</span>}
                    {course.grade && (
                      <Badge
                        variant="outline"
                        className={`text-xs ${
                          course.grade === "IP" || course.grade === "R"
                            ? "bg-yellow-100 text-yellow-800"
                            : course.grade === "F" || course.grade === "D" || course.grade === "D+"
                              ? "bg-red-100 text-red-800"
                              : "bg-green-100 text-green-800"
                        }`}
                      >
                        {course.grade}
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Recursively render children */}
        {isExpanded && hasChildren && (
          <div className="space-y-2">
            {result.children!.map((child, childIndex) => (
              <RequisiteNode
                key={`${depth}-${childIndex}-${child.description?.substring(0, 20) || ""}`}
                result={child}
                depth={depth + 1}
                getStatusIcon={getStatusIcon}
                getStatusBadge={getStatusBadge}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  // Loading state
  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Degree Requirements</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <p>Loading degree status...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Degree Requirements</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-red-600">
            <p>Error loading degree status: {error}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // No data state
  if (!degreeStatusData || degreeStatusData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Degree Requirements</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <p>No declared programs found.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overall Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Degree Progress Summary</CardTitle>
          <CardDescription>Overview of all declared and planned programs</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {degreeStatusData.map((programStatus, idx) => (
              <div key={idx} className="p-4 border rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold">{programStatus.program.name}</h4>
                    {programStatus.program.isPlanned && (
                      <Badge variant="outline" className="text-xs bg-yellow-100 text-yellow-800 border-yellow-300">
                        Planned
                      </Badge>
                    )}
                  </div>
                  {programStatus.program.type && (
                    <Badge variant="secondary" className="text-xs">
                      {programStatus.program.type}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {programStatus.program.code}
                  {programStatus.program.degree && ` • ${programStatus.program.degree}`}
                </p>
                <Progress value={programStatus.degreeStatus.percentComplete} className="h-2" />
                <p className="text-sm text-muted-foreground text-right">
                  {programStatus.degreeStatus.percentComplete.toFixed(0)}% Complete
                </p>
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="border-t pt-4">
            <h4 className="text-sm font-semibold mb-3">Status Legend:</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span>Satisfied</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-yellow-600" />
                <span>Pending (In Progress)</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-blue-600" />
                <span>Waived by Registrar</span>
              </div>
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-600" />
                <span>Unsatisfied</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Detailed Program Requirements */}
      {degreeStatusData.map((programStatus, idx) => (
        <Card key={idx}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>{programStatus.program.name}</CardTitle>
                  {programStatus.program.isPlanned && (
                    <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300">
                      Planned
                    </Badge>
                  )}
                  {programStatus.program.type && <Badge variant="secondary">{programStatus.program.type}</Badge>}
                </div>
                <CardDescription>
                  {programStatus.program.code}
                  {programStatus.program.degree && ` (${programStatus.program.degree})`} •{" "}
                  {programStatus.degreeStatus.percentComplete.toFixed(0)}% Complete
                </CardDescription>
              </div>
              <Badge
                variant={programStatus.degreeStatus.satisfied ? "default" : "outline"}
                className={programStatus.degreeStatus.satisfied ? "bg-green-600" : ""}
              >
                {programStatus.degreeStatus.satisfied ? "Complete" : "In Progress"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Overall Progress */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Overall Degree Progress</span>
                <span className="text-sm text-muted-foreground">
                  {programStatus.degreeStatus.percentComplete.toFixed(0)}%
                </span>
              </div>
              <Progress value={programStatus.degreeStatus.percentComplete} className="h-2" />
            </div>

            {/* Admission Requirements */}
            {programStatus.admissionStatus.details && (
              <div className="border rounded-lg p-4 bg-muted/30">
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  {getStatusIcon(programStatus.admissionStatus.satisfied, programStatus.admissionStatus.waived)}
                  Admission Requirements
                  {getStatusBadge(programStatus.admissionStatus.satisfied, programStatus.admissionStatus.waived)}
                </h3>
                <div className="space-y-2 ml-2">
                  <RequisiteNode
                    result={programStatus.admissionStatus.details}
                    depth={0}
                    getStatusIcon={getStatusIcon}
                    getStatusBadge={getStatusBadge}
                  />
                </div>
              </div>
            )}

            {/* Degree Requirements */}
            <div className="border rounded-lg p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                {getStatusIcon(programStatus.degreeStatus.satisfied, false)}
                Degree Requirements
                {getStatusBadge(programStatus.degreeStatus.satisfied, false)}
              </h3>
              {programStatus.degreeStatus.details ? (
                <div className="space-y-2 ml-2">
                  <RequisiteNode
                    result={programStatus.degreeStatus.details}
                    depth={0}
                    getStatusIcon={getStatusIcon}
                    getStatusBadge={getStatusBadge}
                  />
                </div>
              ) : (
                <p className="text-sm text-muted-foreground ml-8">No degree requirements specified</p>
              )}
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Waive/Unwaive Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="bg-white">
          <DialogHeader>
            <DialogTitle>
              {dialogAction?.type === "waive" ? "Waive Course Requirement" : "Remove Course Waiver"}
            </DialogTitle>
            <DialogDescription>
              {dialogAction?.type === "waive"
                ? `You are about to waive ${dialogAction.courseId}. This will mark the requirement as satisfied.`
                : `You are about to remove the waiver for ${dialogAction?.courseId}. This will revert the requirement status.`}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="note">Note (Optional)</Label>
              <Textarea
                id="note"
                placeholder="Add a note explaining this action..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="outline" onClick={handleDialogConfirm}>
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DegreeStatusTab;
