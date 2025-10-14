import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { IUser } from "@/types/user";

interface AcademicHistoryTabProps {
  user: IUser;
}

interface SemesterRecord {
  semester: string;
  year: number;
  courses: CourseRecord[];
  termGpa: number;
  termCredits: number;
  cumulativeGpa: number;
  cumulativeCredits: number;
}

interface CourseRecord {
  department: string;
  courseNum: number;
  credits: number;
  grade: string;
  gpnc: boolean;
}

const AcademicHistoryTab = ({ user }: AcademicHistoryTabProps) => {
  // Sample data structure - will be populated from backend
  const semesters: SemesterRecord[] = [
    {
      semester: "Fall",
      year: 2022,
      termGpa: 3.76,
      termCredits: 14,
      cumulativeGpa: 3.76,
      cumulativeCredits: 14,
      courses: [
        { department: "CSE", courseNum: 101, credits: 3, grade: "A", gpnc: false },
        { department: "MAT", courseNum: 125, credits: 4, grade: "A-", gpnc: false },
        { department: "PHY", courseNum: 131, credits: 4, grade: "B+", gpnc: false },
        { department: "WRT", courseNum: 102, credits: 3, grade: "A", gpnc: false },
      ],
    },
    {
      semester: "Spring",
      year: 2023,
      termGpa: 3.82,
      termCredits: 15,
      cumulativeGpa: 3.79,
      cumulativeCredits: 29,
      courses: [
        { department: "CSE", courseNum: 114, credits: 4, grade: "A", gpnc: false },
        { department: "MAT", courseNum: 126, credits: 4, grade: "A", gpnc: false },
        { department: "PHY", courseNum: 132, credits: 4, grade: "B+", gpnc: false },
        { department: "AMS", courseNum: 151, credits: 3, grade: "A-", gpnc: false },
      ],
    },
    {
      semester: "Fall",
      year: 2023,
      termGpa: 3.62,
      termCredits: 13,
      cumulativeGpa: 3.73,
      cumulativeCredits: 42,
      courses: [
        { department: "CSE", courseNum: 214, credits: 4, grade: "A-", gpnc: false },
        { department: "CSE", courseNum: 215, credits: 3, grade: "B+", gpnc: false },
        { department: "AMS", courseNum: 210, credits: 3, grade: "A", gpnc: false },
        { department: "MAT", courseNum: 211, credits: 3, grade: "B+", gpnc: false },
      ],
    },
    {
      semester: "Spring",
      year: 2024,
      termGpa: 3.7,
      termCredits: 13,
      cumulativeGpa: 3.72,
      cumulativeCredits: 55,
      courses: [
        { department: "CSE", courseNum: 216, credits: 3, grade: "A", gpnc: false },
        { department: "CSE", courseNum: 220, credits: 4, grade: "A-", gpnc: false },
        { department: "AMS", courseNum: 301, credits: 3, grade: "B+", gpnc: false },
        { department: "EST", courseNum: 201, credits: 3, grade: "A", gpnc: false },
      ],
    },
  ];

  const getGradeColor = (grade: string) => {
    if (grade === "A" || grade === "A-") return "bg-green-100 text-green-800 border-green-300";
    if (grade === "B+" || grade === "B" || grade === "B-") return "bg-blue-100 text-blue-800 border-blue-300";
    if (grade === "C+" || grade === "C" || grade === "C-") return "bg-yellow-100 text-yellow-800 border-yellow-300";
    if (grade === "P") return "bg-purple-100 text-purple-800 border-purple-300";
    return "bg-gray-100 text-gray-800 border-gray-300";
  };

  return (
    <div className="space-y-6">
      {semesters.map((semester, index) => (
        <Card key={`${semester.semester}-${semester.year}`}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>
                  {semester.semester} {semester.year}
                </CardTitle>
                <CardDescription>{semester.courses.length} courses</CardDescription>
              </div>
              <div className="text-right space-y-1">
                <div>
                  <span className="text-sm text-muted-foreground">Term GPA: </span>
                  <span className="text-lg font-bold text-primary">{semester.termGpa.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-sm text-muted-foreground">Cumulative GPA: </span>
                  <span className="text-lg font-bold">{semester.cumulativeGpa.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-sm text-muted-foreground">Credits: </span>
                  <span className="font-semibold">
                    {semester.termCredits} / {semester.cumulativeCredits} total
                  </span>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {semester.courses.map((course, courseIndex) => (
                <div
                  key={courseIndex}
                  className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <span className="font-semibold min-w-[100px]">
                      {course.department} {course.courseNum}
                    </span>
                    <Badge variant="outline">{course.credits} credits</Badge>
                    {course.gpnc && (
                      <Badge variant="secondary" className="bg-purple-100 text-purple-800">
                        GP/NC
                      </Badge>
                    )}
                  </div>
                  <Badge variant="outline" className={`${getGradeColor(course.grade)} font-bold text-base px-4 py-1`}>
                    {course.grade}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}

      {/* Summary Card */}
      <Card className="border-2 border-primary">
        <CardHeader>
          <CardTitle>Academic Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-6 text-center">
            <div>
              <p className="text-3xl font-bold text-primary">
                {semesters[semesters.length - 1]?.cumulativeGpa.toFixed(2) || "N/A"}
              </p>
              <p className="text-sm text-muted-foreground mt-1">Cumulative GPA</p>
            </div>
            <div>
              <p className="text-3xl font-bold">{semesters[semesters.length - 1]?.cumulativeCredits || 0}</p>
              <p className="text-sm text-muted-foreground mt-1">Total Credits</p>
            </div>
            <div>
              <p className="text-3xl font-bold">{semesters.length}</p>
              <p className="text-sm text-muted-foreground mt-1">Semesters Completed</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AcademicHistoryTab;
