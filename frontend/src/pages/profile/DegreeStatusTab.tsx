import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { User as IUser } from "@app-types";

import { UserRole } from "@app-types/enums";
import { CheckCircle2, Circle, AlertCircle } from "lucide-react";
import type { IProgram } from "@/types/user";

interface DegreeStatusTabProps {
  user: IUser;
}

interface RequirementCategory {
  name: string;
  required: number;
  completed: number;
  status: "satisfied" | "pending" | "unsatisfied";
  courses?: RequirementCourse[];
}

interface RequirementCourse {
  code: string;
  name: string;
  credits: number;
  grade?: string;
  status: "completed" | "in-progress" | "planned";
}

const DegreeStatusTab = ({ user }: DegreeStatusTabProps) => {
  // Narrow to Student before accessing academicRecord
  const isStudent = user.role === UserRole.Student;
  const academicRecord =
    isStudent && user.academicRecord && typeof user.academicRecord !== "string" ? user.academicRecord : null;
  // Use dynamic degree requirements from user.academicRecord.programs if present
  const programs = academicRecord?.programs || [];

  // Helper functions (define only once)
  const getStatusIcon = (status: string) => {
    switch (status) {
      case "satisfied":
        return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      case "pending":
        return <AlertCircle className="h-5 w-5 text-yellow-600" />;
      case "unsatisfied":
        return <Circle className="h-5 w-5 text-gray-400" />;
      default:
        return <Circle className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "satisfied":
        return (
          <Badge className="bg-green-100 text-green-800 border-green-300" variant="outline">
            Satisfied
          </Badge>
        );
      case "pending":
        return (
          <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300" variant="outline">
            Pending
          </Badge>
        );
      case "unsatisfied":
        return (
          <Badge className="bg-red-100 text-red-800 border-red-300" variant="outline">
            Unsatisfied
          </Badge>
        );
      default:
        return null;
    }
  };

  const renderRequirementSection = (title: string, requirements: RequirementCategory[]) => (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>Track your progress toward degree completion</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {requirements.map((req, index) => (
            <div key={index} className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {getStatusIcon(req.status)}
                  <div>
                    <h4 className="font-semibold">{req.name}</h4>
                    <p className="text-sm text-muted-foreground">
                      {req.completed} of {req.required} {req.name.includes("Credit") ? "credits" : "courses"} completed
                    </p>
                  </div>
                </div>
                {getStatusBadge(req.status)}
              </div>
              <Progress value={(req.completed / req.required) * 100} className="h-2" />

              {req.courses && req.courses.length > 0 && (
                <div className="ml-8 mt-3 space-y-2">
                  {req.courses.map((course, courseIndex) => (
                    <div
                      key={courseIndex}
                      className="flex items-center justify-between text-sm p-2 rounded bg-muted/50"
                    >
                      <div className="flex items-center gap-2">
                        {course.status === "completed" && <CheckCircle2 className="h-4 w-4 text-green-600" />}
                        {course.status === "in-progress" && <AlertCircle className="h-4 w-4 text-blue-600" />}
                        {course.status === "planned" && <Circle className="h-4 w-4 text-gray-400" />}
                        <span className="font-medium">{course.code}</span>
                        <span className="text-muted-foreground">- {course.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">{course.credits} cr</span>
                        {course.grade && (
                          <Badge variant="outline" className="bg-green-100 text-green-800">
                            {course.grade}
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );

  // If no programs or no requirements, show fallback
  // Type guard for programs with requirements
  type ProgramWithRequirements = IProgram & { requirements?: RequirementCategory[] };
  const hasRequirements = (p: unknown): p is ProgramWithRequirements =>
    typeof p !== "string" &&
    typeof p === "object" &&
    Array.isArray((p as ProgramWithRequirements).requirements) &&
    (p as ProgramWithRequirements).requirements!.length > 0;

  if (!programs.length || !programs.some(hasRequirements)) {
    return (
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Degree Requirements</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <p>No degree requirement data available.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Render dynamic requirement sections for each program with requirements
  const programRequirements = programs.filter(hasRequirements) as ProgramWithRequirements[];

  return (
    <div className="space-y-6">
      {programRequirements.map((prog, idx) => (
        <div key={idx}>
          <Card className="mb-4">
            <CardHeader>
              <CardTitle>{typeof prog === "string" ? prog : prog.name}</CardTitle>
              <CardDescription>{typeof prog === "string" ? "Degree Program" : prog.name}</CardDescription>
            </CardHeader>
            <CardContent>{renderRequirementSection("Program Requirements", prog.requirements || [])}</CardContent>
          </Card>
        </div>
      ))}
    </div>
  );
};

export default DegreeStatusTab;
