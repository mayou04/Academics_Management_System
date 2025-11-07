import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { User as IUser, CourseSection as ICourseSection } from "@app-types";
import { UserRole } from "@app-types/enums";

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
  courseNumber: number;
  credits: number;
  grade: string;
  gpnc: boolean;
}

const AcademicHistoryTab = ({ user }: AcademicHistoryTabProps) => {
  // Helper to convert semester code (e.g., 1238 or 1258) to 'Fall 2023' or new scheme
  function formatSemesterCode(semId: number | string | null | undefined): string {
    if (semId == null) return "Unknown Term";
    const semStr = String(semId);
    // New scheme: 1XXY (XX=last two digits of year, Y=term)
    if (semStr.length === 4 && semStr.startsWith("1")) {
      const year = `20${semStr.substring(1, 3)}`;
      const code = semStr.substring(3);
      let term = "Unknown";
      if (code === "1") term = "Winter";
      else if (code === "5") term = "Spring";
      else if (code === "6") term = "Summer I";
      else if (code === "7") term = "Summer II";
      else if (code === "8") term = "Fall";
      return `${term} ${year}`;
    }
    // Fallback to old scheme if needed
    if (semStr.length >= 5) {
      const year = semStr.substring(0, 4);
      const code = semStr.substring(4);
      let term = "Unknown";
      if (code === "1") term = "Winter";
      else if (code === "5") term = "Spring";
      else if (code === "7") term = "Summer";
      else if (code === "8") term = "Fall";
      return `${term} ${year}`;
    }
    return semStr;
  }

  // Narrow to Student and build semester records from academic record
  const isStudent = user.role === UserRole.Student;
  const academicRecord =
    isStudent && user.academicRecord && typeof user.academicRecord !== "string" ? user.academicRecord : null;
  const semesters: SemesterRecord[] = [];
  const completedSemesters = academicRecord?.completedSemesters || [];
  const transferCourses = (user as unknown as { transfer_courses?: unknown }).transfer_courses || [];

  let runningGradePoints = 0;
  let runningCredits = 0;

  type SemObject = {
    semester?: number;
    courses?: unknown[];
    termGpa?: number;
    credits?: number;
    cumulativeGpa?: number;
  };

  for (const sem of completedSemesters) {
    // sem can be either a string (semester id) or an object with a semester property.
    let semId: number | null = null;
    let semObj: SemObject | null = null;

    // Normalize sem into semObj when possible
    if (typeof sem === "string" || typeof sem === "number") {
      const parsed = parseInt(String(sem), 10);
      semId = isNaN(parsed) ? null : parsed;
    } else if (sem && typeof sem === "object") {
      semObj = sem as SemObject;

      let candidate: unknown = semObj.semester;
      if ((candidate === undefined || candidate === null) && typeof semObj === "object") {
        const s = semObj as Record<string, unknown>;
        if (s.term !== undefined) candidate = s.term;
        else if (s._id !== undefined) candidate = s._id;
      }
      if (typeof candidate === "number" && candidate > 1000) {
        semId = candidate as number;
      } else if (typeof candidate === "string") {
        const parsed = parseInt(candidate, 10);
        semId = isNaN(parsed) ? null : parsed;
      }
      // If still null, but semObj has a courses array and no semester id, we'll still render using placeholder
    }

    // Skip entries we can't interpret
    if (semId == null) {
      // If we have a semObj without numeric id, try to still render using placeholder but ensure course list is present
      if (!semObj) continue;
    }

    const formattedTerm = formatSemesterCode(semId);
    let courses: CourseRecord[] = [];
    let termGradePoints = 0;
    let termCredits = 0;

    // Extract course data
    let entries: unknown[] = [];
    if (semObj && Array.isArray(semObj.courses)) {
      entries = semObj.courses as unknown[];
    } else if (semObj && Array.isArray((semObj as any).courses)) {
      entries = (semObj as any).courses as unknown[];
    } else if (Array.isArray((sem as any).courses)) {
      entries = (sem as any).courses as unknown[];
    }

    for (const entry of entries) {
      const e = entry as Record<string, unknown>;
      // Try to extract fields - handle both direct and underscore-prefixed fields
      const department =
        (e.department as string) || (e._department as string) || (e.course_dept as string) || "Unknown";
      const courseNumber =
        (e.courseNumber as number) ||
        (e._courseNumber as number) ||
        (typeof e.courseNumber === "number" ? e.courseNumber : undefined) ||
        0;
      const credits =
        typeof e.credits === "number"
          ? (e.credits as number)
          : typeof e.workload === "number"
            ? (e.workload as number)
            : typeof e.attemptedCredits === "number"
              ? (e.attemptedCredits as number)
              : Number(e.credits) || Number(e.workload) || Number(e.attemptedCredits) || 3;
      const grade = (e.grade as string) || (e.gradeSymbol as string) || "IP";
      const gpnc = Boolean(e.GPNC) || false;

      courses.push({
        department,
        courseNumber,
        credits,
        grade,
        gpnc,
      });

      // Always count credits for any completed course (including P)
      if (grade && grade !== "IP" && grade !== "W" && grade !== "I") {
        termCredits += credits;
      }
      // Only count completed courses with a grade for GPA
      if (grade && grade !== "IP" && grade !== "W" && grade !== "I" && grade !== "P") {
        // GPA scale: A=4, A-=3.7, B+=3.3, B=3, B-=2.7, C+=2.3, C=2, C-=1.7, D+=1.3, D=1, F=0
        const gradeMap: Record<string, number> = {
          A: 4.0,
          "A-": 3.7,
          "B+": 3.3,
          B: 3.0,
          "B-": 2.7,
          "C+": 2.3,
          C: 2.0,
          "C-": 1.7,
          "D+": 1.3,
          D: 1.0,
          F: 0.0,
        };
        if (grade && gradeMap[grade] !== undefined) {
          termGradePoints += gradeMap[grade] * credits;
        }
      }
    }

    // Compute term GPA using provided value if available, otherwise calculate from graded courses
    const computedTermGpa = termCredits > 0 ? termGradePoints / termCredits : 0;
    const termGpa = typeof semObj?.termGpa === "number" && semObj.termGpa > 0 ? semObj.termGpa : computedTermGpa;

    runningGradePoints += termGradePoints;
    runningCredits += termCredits;
    // Prefer provided cumulativeGpa, fall back to running computation
    const cumulativeGpa =
      typeof semObj?.cumulativeGpa === "number" && semObj.cumulativeGpa > 0
        ? semObj.cumulativeGpa
        : runningCredits > 0
          ? runningGradePoints / runningCredits
          : 0;

    // console.log(termCredits);

    // Use the original number of course entries for the count when available
    const courseCount = Array.isArray(semObj?.courses)
      ? (semObj!.courses as unknown[]).length
      : Array.isArray((sem as any).courses)
        ? (sem as any).courses.length
        : courses.length;

    semesters.push({
      semester: formattedTerm,
      termGpa: termGpa,
      // Use summed credits if sem.credits is missing or 0
      termCredits: semObj?.credits && semObj.credits > 0 ? semObj.credits : termCredits,
      cumulativeGpa,
      cumulativeCredits: runningCredits,
      courses,
      courseCount,
    } as SemesterRecord & { courseCount: number });
  }

  // Calculate total cumulative credits including transfer courses
  const completedCredits = academicRecord?.cumulativeCredits || 0;
  const transferCredits = Array.isArray(transferCourses)
    ? transferCourses.reduce((sum, c) => sum + (c.credits || 0), 0)
    : 0;
  const totalCumulativeCredits = completedCredits + transferCredits;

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
        <Card key={semester.semester}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{semester.semester}</CardTitle>
                <CardDescription>
                  {String("courseCount" in semester ? semester.courseCount : semester.courses.length)} courses
                </CardDescription>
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
                      {course.department} {course.courseNumber}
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
          <div className="flex flex-col items-center justify-center gap-2">
            <div>
              <span className="text-3xl font-bold text-primary">{totalCumulativeCredits}</span>
              <span className="text-sm text-muted-foreground ml-2">Cumulative Credits (including transfer)</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AcademicHistoryTab;
