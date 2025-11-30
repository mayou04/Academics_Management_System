import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, Circle, ShieldCheck, Clock, AlertCircle, ChevronDown, ChevronRight } from "lucide-react";
import { useAutoApiResource } from "@/hooks/api";
import type { RequisiteEvaluationResult, ProgramStatus } from "@/types/degreeStatus";
import type { User as IUser } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";
import { useState } from "react";

interface DegreeStatusTabProps {
  user: IUser;
}

const DegreeStatusTab = ({ user }: DegreeStatusTabProps) => {
  // Fetch detailed degree status from API using the user's SBU_ID
  // This ensures we always fetch the correct user's data regardless of how the page was accessed
  const apiEndpoint = user?.SBU_ID ? `/programs/degree-status/${user.SBU_ID}` : null;

  const { data: apiResponse, loading, error } = useAutoApiResource<ApiResponse<ProgramStatus[]>>(apiEndpoint);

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
            {getStatusIcon(result.satisfied, result.waived)}
            <div className="flex-1">
              <h4 className="font-medium text-sm">{result.description || "Requirement"}</h4>
              {result.progress && (
                <p className="text-xs text-muted-foreground">
                  {result.progress.current} of {result.progress.required} {result.progress.unit}
                </p>
              )}
            </div>
          </div>
          {getStatusBadge(result.satisfied, result.waived, isPending)}
        </div>

        {/* Show courses used for this requirement */}
        {isExpanded && hasCourses && (
          <div style={{ marginLeft: `${indent + 32}px` }} className="space-y-1">
            {result.coursesUsed!.map((course, idx) => (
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
            ))}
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
          <CardDescription>Overview of all declared programs</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {degreeStatusData.map((programStatus, idx) => (
              <div key={idx} className="p-4 border rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold">{programStatus.program.name}</h4>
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
    </div>
  );
};

export default DegreeStatusTab;
