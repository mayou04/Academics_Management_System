import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { IUser } from "@/types/user";
import { CheckCircle2, Circle, AlertCircle } from "lucide-react";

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
  // Sample degree requirements - will be populated from backend
  const cseRequirements: RequirementCategory[] = [
    {
      name: "CSE Core Courses",
      required: 12,
      completed: 10,
      status: "pending",
      courses: [
        { code: "CSE 101", name: "Intro to CS", credits: 3, grade: "A", status: "completed" },
        { code: "CSE 114", name: "Computer Science I", credits: 4, grade: "A", status: "completed" },
        { code: "CSE 214", name: "Computer Science II", credits: 4, grade: "A-", status: "completed" },
        { code: "CSE 215", name: "Foundations of CS", credits: 3, grade: "B+", status: "completed" },
        { code: "CSE 216", name: "Programming Abstractions", credits: 3, grade: "A", status: "completed" },
        { code: "CSE 220", name: "System Fundamentals", credits: 4, grade: "A-", status: "completed" },
        { code: "CSE 316", name: "Software Development", credits: 3, status: "in-progress" },
        { code: "CSE 320", name: "Systems Programming", credits: 3, status: "in-progress" },
        { code: "CSE 416", name: "Software Engineering", credits: 3, status: "in-progress" },
        { code: "CSE 373", name: "Analysis of Algorithms", credits: 3, status: "planned" },
      ],
    },
    {
      name: "CSE Upper Division Electives",
      required: 12,
      completed: 0,
      status: "unsatisfied",
      courses: [],
    },
    {
      name: "Mathematics Requirements",
      required: 17,
      completed: 14,
      status: "pending",
      courses: [
        { code: "MAT 125", name: "Calculus A", credits: 4, grade: "A-", status: "completed" },
        { code: "MAT 126", name: "Calculus B", credits: 4, grade: "A", status: "completed" },
        { code: "MAT 211", name: "Intro to Linear Algebra", credits: 3, grade: "B+", status: "completed" },
        { code: "AMS 151", name: "Applied Calculus", credits: 3, grade: "A-", status: "completed" },
        { code: "AMS 210", name: "Probability & Statistics", credits: 3, status: "planned" },
      ],
    },
  ];

  const amsRequirements: RequirementCategory[] = [
    {
      name: "AMS Core Courses",
      required: 15,
      completed: 10,
      status: "pending",
      courses: [
        { code: "AMS 151", name: "Applied Calculus", credits: 3, grade: "A-", status: "completed" },
        { code: "AMS 210", name: "Applied Linear Algebra", credits: 3, grade: "A", status: "completed" },
        { code: "AMS 301", name: "Finite Mathematical Structures", credits: 3, grade: "B+", status: "completed" },
        { code: "AMS 310", name: "Survey of Probability", credits: 3, status: "in-progress" },
      ],
    },
  ];

  const universityRequirements: RequirementCategory[] = [
    {
      name: "Total Credits",
      required: 120,
      completed: 55,
      status: "pending",
    },
    {
      name: "Upper Division Credits",
      required: 39,
      completed: 13,
      status: "pending",
    },
    {
      name: "SBC Requirements",
      required: 10,
      completed: 2,
      status: "pending",
    },
  ];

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

  return (
    <div className="space-y-6">
      {renderRequirementSection("CSE (BS) Major Requirements", cseRequirements)}
      {renderRequirementSection("AMS (BS) Major Requirements", amsRequirements)}
      {renderRequirementSection("University Requirements", universityRequirements)}
    </div>
  );
};

export default DegreeStatusTab;
