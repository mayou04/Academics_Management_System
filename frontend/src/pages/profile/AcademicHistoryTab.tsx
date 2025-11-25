// All GPA and credit calculations are done in backend middleware (see StudentSemesterSchema.post('save')).
// Definitions:
// - credits: total credits for the semester (may be earned or attempted, depending on context)
// - attemptedCredits: credits for all courses attempted in the semester
// - earnedCredits: credits for courses passed (per SBU rules, includes P/S grades)
// - termGpa: GPA for that semester, calculated by backend using only GPA-eligible grades
// - cumulativeGpa: weighted average GPA across all semesters, calculated by backend
// - cumulativeEarnedCredits: sum of all earned credits across semesters (plus transfer credits if you want)
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { User as IUser } from "@app-types";
import { UserRole } from "@shared/user";

interface AcademicHistoryTabProps {
  user: IUser;
}

interface SemesterRecord {
  semester: string;
  termGpa: number;
  termCredits: number;
  cumulativeGpa: number;
  cumulativeEarnedCredits: number;
  courses: CourseRecord[];
  courseCount: number;
  attemptedCredits: number;
  earnedCredits: number;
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

  // Use backend-calculated values only
  const isStudent = user.role === UserRole.Student;
  const academicRecord =
    isStudent && user.academicRecord && typeof user.academicRecord !== "string" ? user.academicRecord : null;
  const completedSemesters = academicRecord?.completedSemesters || [];

  // Build semester records using backend-calculated fields
  // StudentSemester shape from backend (populated with courses)
  type RawSemesterEntry = {
    _id: string;
    status?: string;
    workload?: number;
    attemptedCredits?: number;
    earnedCredits?: number;
    GPNC?: string;
    gradeSymbol?: string;
    _department?: string;
    _courseNumber?: number;
    _sectionNumber?: string;
    transfer?: {
      university?: string;
      class?: string;
    };
  };

  type RawSemester = {
    _id: string;
    semester: number;
    termGpa?: number; // Calculated GPA for the semester (backend uses termGpa)
    credits?: number;
    attemptedCredits?: number;
    earnedCredits?: number;
    courses?: RawSemesterEntry[];
  };

  const validSemesters = completedSemesters.filter(
    (sem) => typeof sem === "object" && sem !== null && "semester" in sem,
  ) as unknown as RawSemester[];

  // Calculate cumulative GPA and credits as we iterate through semesters
  // Exclude transfer semester (67) from GPA calculation per SBU rules
  let cumulativeGpaSum = 0;
  let cumulativeGpaCredits = 0;
  let cumulativeEarnedCredits = 0;

  const semesters: SemesterRecord[] = validSemesters.map((sem) => {
    const semId = sem.semester;
    const formattedTerm = semId === 67 ? "Transfer Semester" : formatSemesterCode(semId);
    const isTransferSemester = semId === 67;

    // Extract course data from StudentSemesterEntry objects
    const courses: CourseRecord[] = Array.isArray(sem.courses)
      ? sem.courses
          .filter((entry): entry is RawSemesterEntry => typeof entry === "object" && entry !== null)
          .map((entry) => {
            // For transfer courses, use transfer.class field
            const isTransfer = Boolean(entry.transfer);
            const department = isTransfer ? entry.transfer?.class || "TRANSFER" : entry._department || "Unknown";
            const courseNumber = isTransfer ? 0 : entry._courseNumber || 0;

            return {
              department,
              courseNumber,
              credits: entry.attemptedCredits || entry.workload || 0,
              grade: entry.gradeSymbol || "IP", // Default to "IP" (In Progress) if no grade yet
              gpnc: Boolean(entry.GPNC),
            };
          })
      : [];

    // Use backend-calculated termGpa
    const termGpa = typeof sem.termGpa === "number" ? sem.termGpa : 0;
    const termCredits = typeof sem.earnedCredits === "number" ? sem.earnedCredits : 0;
    const attemptedCredits = typeof sem.attemptedCredits === "number" ? sem.attemptedCredits : 0;
    const earnedCredits = typeof sem.earnedCredits === "number" ? sem.earnedCredits : 0;

    // Update cumulative totals (exclude transfer semester from GPA calculation)
    if (!isTransferSemester && termGpa > 0 && attemptedCredits > 0) {
      cumulativeGpaSum += termGpa * attemptedCredits;
      cumulativeGpaCredits += attemptedCredits;
    }
    cumulativeEarnedCredits += earnedCredits;

    const cumulativeGpa = cumulativeGpaCredits > 0 ? cumulativeGpaSum / cumulativeGpaCredits : 0;

    return {
      semester: formattedTerm,
      termGpa: isTransferSemester ? 0 : termGpa, // Don't show GPA for transfer semester
      termCredits,
      cumulativeGpa,
      cumulativeEarnedCredits: cumulativeEarnedCredits,
      courses,
      courseCount: courses.length,
      attemptedCredits,
      earnedCredits,
    };
  });

  // Get final cumulative GPA and credits from backend (academicRecord level)
  // These are calculated by the backend middleware and include all semesters with proper SBU rules
  // Backend exposes cumulativeAttemptedCredits and cumulativeEarnedCredits as the cumulative credits fields
  const finalCumulativeGpa = academicRecord?.cumulativeGpa || 0;
  const finalCumulativeAttemptedCredits = academicRecord?.cumulativeAttemptedCredits || 0;
  const finalCumulativeEarnedCredits = academicRecord?.cumulativeEarnedCredits || 0;

  const getGradeColor = (grade: string) => {
    if (grade === "A" || grade === "A-") return "bg-green-100 text-green-800 border-green-300";
    if (grade === "B+" || grade === "B" || grade === "B-") return "bg-blue-100 text-blue-800 border-blue-300";
    if (grade === "C+" || grade === "C" || grade === "C-") return "bg-yellow-100 text-yellow-800 border-yellow-300";
    if (grade === "D+" || grade === "D") return "bg-orange-100 text-orange-800 border-orange-300";
    if (grade === "P" || grade === "S" || grade === "R") return "bg-purple-100 text-purple-800 border-purple-300";
    if (grade === "IP") return "bg-cyan-100 text-cyan-800 border-cyan-300";
    if (grade === "I") return "bg-amber-100 text-amber-800 border-amber-300";
    if (grade === "W") return "bg-slate-100 text-slate-800 border-slate-300";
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
                <CardDescription>{semester.courseCount} courses</CardDescription>
              </div>
              <div className="text-right space-y-1">
                <div>
                  <span className="text-sm text-muted-foreground">Term GPA: </span>
                  <span className="text-lg font-bold text-primary">{(semester.termGpa ?? 0).toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-sm text-muted-foreground">Term Credits (Earned/Attempted): </span>
                  <span className="font-semibold">
                    {semester.earnedCredits} / {semester.attemptedCredits}
                  </span>
                </div>
                <div>
                  <span className="text-sm text-muted-foreground">Cumulative GPA: </span>
                  <span className="text-lg font-bold">{(semester.cumulativeGpa ?? 0).toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-sm text-muted-foreground">Cumulative Credits: </span>
                  <span className="font-semibold">{semester.cumulativeEarnedCredits}</span>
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
                      {course.courseNumber > 0 ? `${course.department} ${course.courseNumber}` : course.department}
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
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="text-center">
              <span className="text-4xl font-bold text-primary">{finalCumulativeGpa.toFixed(2)}</span>
              <p className="text-sm text-muted-foreground mt-1">Cumulative GPA</p>
            </div>
            <div className="text-center">
              <span className="text-3xl font-bold text-primary">{finalCumulativeAttemptedCredits}</span>
              <p className="text-sm text-muted-foreground mt-1">Total Credits Attempted</p>
            </div>
            <div className="text-center">
              <span className="text-3xl font-bold text-primary">{finalCumulativeEarnedCredits}</span>
              <p className="text-sm text-muted-foreground mt-1">Total Credits Earned</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Grade Legend */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Grade Legend</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-green-100 text-green-800 border-green-300 font-bold">
                A
              </Badge>
              <span>Excellent (4.0 GPA)</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-blue-100 text-blue-800 border-blue-300 font-bold">
                B
              </Badge>
              <span>Good (3.0 GPA)</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300 font-bold">
                C
              </Badge>
              <span>Satisfactory (2.0 GPA)</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-300 font-bold">
                D
              </Badge>
              <span>Passing (1.0 GPA)</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-gray-100 text-gray-800 border-gray-300 font-bold">
                F
              </Badge>
              <span>Fail (0.0 GPA)</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-purple-100 text-purple-800 border-purple-300 font-bold">
                P
              </Badge>
              <span>Pass (no GPA impact)</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-cyan-100 text-cyan-800 border-cyan-300 font-bold">
                IP
              </Badge>
              <span>In Progress (current)</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-300 font-bold">
                I
              </Badge>
              <span>Incomplete (pending)</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-slate-100 text-slate-800 border-slate-300 font-bold">
                W
              </Badge>
              <span>Withdrawn (no credit)</span>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-gray-100 text-gray-800 border-gray-300 font-bold">
                NC
              </Badge>
              <span>No Credit (not passing)</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AcademicHistoryTab;
