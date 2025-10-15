import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { IUser, ICourseSection } from "@/types/user";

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
  // Convert semester ID to readable format
  const parseSemesterId = (semId: number): { semester: string; year: number } => {
    const semesterStr = semId.toString();
    const year = parseInt(semesterStr.substring(0, 4));
    const semesterCode = semesterStr.substring(4, 6);

    let semester = "Unknown";
    if (semesterCode === "01") semester = "Spring";
    else if (semesterCode === "05") semester = "Summer";
    else if (semesterCode === "09") semester = "Fall";

    return { semester, year };
  };

  // Build semester records from user's academic record
  const semesters: SemesterRecord[] = [];
  const completedSemesters = user.academicRecord?.completedSemesters || [];

  let runningGpa = 0;
  let runningCredits = 0;

  for (const sem of completedSemesters) {
    const { semester, year } = parseSemesterId(sem.semester);
    const courses: CourseRecord[] = [];

    // Extract course data
    for (const entry of sem.courses || []) {
      const courseSection = entry.courseSection;

      if (typeof courseSection === "object" && courseSection !== null) {
        const section = courseSection as ICourseSection;
        const courseParts = section.course?.split(" ") || [];

        courses.push({
          department: courseParts[0] || "Unknown",
          courseNum: parseInt(courseParts[1] || "0"),
          credits: entry.workload || 3,
          grade: entry.gradeSymbol || "IP",
          gpnc: false, // TODO: Determine from data
        });
      }
    }

    runningCredits += sem.credits || 0;

    semesters.push({
      semester,
      year,
      termGpa: sem.termGpa || 0,
      termCredits: sem.credits || 0,
      cumulativeGpa: runningGpa,
      cumulativeCredits: runningCredits,
      courses,
    });
  }

  // Use final cumulative values from academic record
  if (semesters.length > 0 && user.academicRecord) {
    semesters[semesters.length - 1].cumulativeGpa = user.academicRecord.cumulativeGpa;
    semesters[semesters.length - 1].cumulativeCredits = user.academicRecord.cumulativeCredits;
  }

  const getGradeColor = (grade: string) => {
    if (grade === "A" || grade === "A-") return "bg-green-100 text-green-800 border-green-300";
    if (grade === "B+" || grade === "B" || grade === "B-") return "bg-blue-100 text-blue-800 border-blue-300";
    if (grade === "C+" || grade === "C" || grade === "C-") return "bg-yellow-100 text-yellow-800 border-yellow-300";
    if (grade === "P") return "bg-purple-100 text-purple-800 border-purple-300";
    return "bg-gray-100 text-gray-800 border-gray-300";
  };

  if (semesters.length === 0) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="text-center text-muted-foreground">
            <p>No academic history available.</p>
            <p className="text-sm mt-2">Course history will appear here once data is imported.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {semesters.map((semester) => (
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
          <div className="grid grid-cols-4 gap-6 text-center">
            <div>
              <p className="text-3xl font-bold text-primary">
                {user.academicRecord?.cumulativeGpa?.toFixed(2) || "N/A"}
              </p>
              <p className="text-sm text-muted-foreground mt-1">Cumulative GPA</p>
            </div>
            <div>
              <p className="text-3xl font-bold">{user.academicRecord?.cumulativeCredits || 0}</p>
              <p className="text-sm text-muted-foreground mt-1">Total Credits</p>
            </div>
            <div>
              <p className="text-3xl font-bold">{semesters.length}</p>
              <p className="text-sm text-muted-foreground mt-1">Semesters Completed</p>
            </div>
            <div>
              <p className="text-3xl font-bold">{user.academicRecord?.standing || "N/A"}</p>
              <p className="text-sm text-muted-foreground mt-1">Standing</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AcademicHistoryTab;
