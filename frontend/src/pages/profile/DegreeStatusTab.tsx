import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

import { CheckCircle2, Circle, ShieldCheck } from "lucide-react";
import { useAutoApiResource } from "@/hooks/api";
import type { RequisiteEvaluationResult, ProgramStatus } from "@/types/degreeStatus";
import { ApiResponse } from "@shared/apiResponse";

const DegreeStatusTab = () => {
  // Fetch detailed degree status from API
  const {
    data: apiResponse,
    loading,
    error,
  } = useAutoApiResource<ApiResponse<ProgramStatus[]>>("/programs/degree-status");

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

  const getStatusBadge = (satisfied: boolean, waived: boolean) => {
    if (waived) {
      return (
        <Badge className="bg-blue-100 text-blue-800 border-blue-300" variant="outline">
          Waived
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
        Not Satisfied
      </Badge>
    );
  };

  const renderRequisiteNode = (result: RequisiteEvaluationResult, depth: number = 0, index: number = 0) => {
    const indent = depth * 24; // 24px per level
    // Generate unique key using depth, index, and requisite type
    const uniqueKey = `${result.requisite?.type || "unknown"}-${depth}-${index}-${result.description?.substring(0, 20) || ""}`;

    return (
      <div key={uniqueKey} className="space-y-2">
        <div className="flex items-center justify-between" style={{ marginLeft: `${indent}px` }}>
          <div className="flex items-center gap-3">
            {getStatusIcon(result.satisfied, result.waived)}
            <div>
              <h4 className="font-medium text-sm">{result.description || "Requirement"}</h4>
              {result.progress && (
                <p className="text-xs text-muted-foreground">
                  {result.progress.current} of {result.progress.required} {result.progress.unit}
                </p>
              )}
            </div>
          </div>
          {getStatusBadge(result.satisfied, result.waived)}
        </div>

        {/* Show courses used for this requirement */}
        {result.coursesUsed && result.coursesUsed.length > 0 && (
          <div style={{ marginLeft: `${indent + 32}px` }} className="space-y-1">
            {result.coursesUsed.map((course, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs p-2 rounded bg-muted/50">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-green-600" />
                  <span className="font-medium">{course.courseId}</span>
                  {course.courseName && <span className="text-muted-foreground">- {course.courseName}</span>}
                </div>
                <div className="flex items-center gap-2">
                  {course.credits && <span className="text-muted-foreground">{course.credits} cr</span>}
                  {course.grade && (
                    <Badge variant="outline" className="bg-green-100 text-green-800 text-xs">
                      {course.grade}
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Recursively render children */}
        {result.children && result.children.length > 0 && (
          <div className="space-y-2">
            {result.children.map((child, childIndex) => renderRequisiteNode(child, depth + 1, childIndex))}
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
      {degreeStatusData.map((programStatus, idx) => (
        <Card key={idx}>
          <CardHeader>
            <CardTitle>{programStatus.program.name}</CardTitle>
            <CardDescription>
              {programStatus.program.code} • {programStatus.degreeStatus.percentComplete.toFixed(0)}% Complete
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Overall Progress */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Degree Progress</span>
                <span className="text-sm text-muted-foreground">
                  {programStatus.degreeStatus.percentComplete.toFixed(0)}%
                </span>
              </div>
              <Progress value={programStatus.degreeStatus.percentComplete} className="h-2" />
            </div>

            {/* Admission Requirements */}
            <div>
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                {getStatusIcon(programStatus.admissionStatus.satisfied, programStatus.admissionStatus.waived)}
                Admission Requirements
              </h3>
              {programStatus.admissionStatus.details ? (
                <div className="space-y-2 ml-2">{renderRequisiteNode(programStatus.admissionStatus.details, 0, 0)}</div>
              ) : (
                <p className="text-sm text-muted-foreground ml-8">No admission requirements specified</p>
              )}
            </div>

            {/* Degree Requirements */}
            <div>
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                {getStatusIcon(programStatus.degreeStatus.satisfied, false)}
                Degree Requirements
              </h3>
              {programStatus.degreeStatus.details ? (
                <div className="space-y-2 ml-2">{renderRequisiteNode(programStatus.degreeStatus.details, 0, 0)}</div>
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
