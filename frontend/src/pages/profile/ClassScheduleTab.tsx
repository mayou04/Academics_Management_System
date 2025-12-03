/**
 * Class Schedule Tab - Displays student class schedules with meeting times and locations
 * TP: Claude Sonnet 4.5 - Generated algorithm to search for courses + search components
 * TP: GPT-4.1 - Fixed TUT and LAB not showing in class schedule, added SEM section type
 */
import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import type { User as IUser } from "@app-types";
import type { CourseSection as ICourseSection } from "@app-types";
import { UserRole } from "@shared/user";
interface ClassScheduleTabProps {
  user: IUser;
}

interface ClassScheduleEntry {
  department: string;
  courseNumber: number;
  section: string | number;
  credits: number;
  days?: string[];
  startTime?: string;
  endTime?: string;
  building?: string;
  room?: string;
  instructor?: string;
  status?: string;
  error?: string; // Error message if section not found
}

// Helper to convert semester code (e.g., 1238) to 'Fall 2023'
function formatSemesterCode(semId?: number | string): string {
  if (!semId) return "Unknown Term";
  const semStr = String(semId);
  // Special case: semester 67 is Transfer Courses
  if (semStr === "67" || semId === 67) {
    return "Transfer Courses";
  }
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
  return semStr;
}

const ClassScheduleTab = ({ user }: ClassScheduleTabProps) => {
  // Narrow to Student before accessing academic record
  const isStudent = user.role === UserRole.Student;
  const academicRecord =
    isStudent && user.academicRecord && typeof user.academicRecord !== "string" ? user.academicRecord : null;
  // Find all semesters from completedSemesters and plannedSchedules
  // Filter out unpopulated references (strings) - only keep populated semester objects
  const allSemesters = [
    ...(academicRecord?.completedSemesters || []),
    ...(academicRecord?.plannedSchedules || []),
  ].filter((sem) => typeof sem === "object" && sem !== null && "semester" in sem);

  // Get unique semester IDs and sort descending (most recent first)
  // Handle both string and number semester IDs from database
  const semesterOptions = Array.from(
    new Set(
      allSemesters.map((sem) => {
        const semId = sem.semester;
        // Convert to number if it's a string
        return typeof semId === "string" ? parseInt(semId, 10) : semId;
      }),
    ),
  )
    .filter((id): id is number => typeof id === "number" && !isNaN(id))
    .sort((a, b) => b - a);

  // State for selected semester
  const [selectedSemesterId, setSelectedSemesterId] = React.useState<number | undefined>(semesterOptions[0]);

  // Find the selected semester object (compare both string and number formats)
  const selectedSemester = allSemesters.find((sem) => {
    const semId = sem.semester;
    const normalizedSemId = typeof semId === "string" ? parseInt(semId, 10) : semId;
    return normalizedSemId === selectedSemesterId;
  });

  // Extract schedule from selected semester, fetch section data from backend for each course
  const [schedule, setSchedule] = React.useState<ClassScheduleEntry[]>([]);

  React.useEffect(() => {
    async function fetchSchedule() {
      if (!(selectedSemester && Array.isArray(selectedSemester.courses))) {
        setSchedule([]);
        return;
      }
      const entries: ClassScheduleEntry[] = [];

      for (const rawEntry of selectedSemester.courses) {
        // Handle both old format ({ course: {...}, section: {...} }) and new format (flat fields)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const entry = rawEntry as any;

        // Try both formats: nested (entry.course.department) and flat (entry._department)
        const department =
          entry.course?.department ||
          entry._department ||
          (entry.course?.code ? entry.course.code.slice(0, 3) : undefined);
        const courseNumber =
          entry.course?.number ||
          entry._courseNumber ||
          (entry.course?.code ? parseInt(entry.course.code.slice(3)) : undefined);
        const sectionNumber = entry.section?.code || entry.section?.section || entry._sectionNumber;
        const enrollmentStatus = entry.enrollment?.status || entry.status;
        const enrollmentCredits =
          entry.course?.credits ?? entry.section?.credits ?? entry.credits ?? entry.workload ?? entry.attemptedCredits;

        // Always fetch full section details from backend
        let sectionData: ICourseSection | null = null;
        let errorMsg: string | undefined = undefined;

        try {
          if (department && courseNumber && sectionNumber && selectedSemesterId) {
            // Normalize section number: pad numeric sections to 2 digits (e.g., "1" -> "01")
            const sectionStr = String(sectionNumber);
            let normalizedSectionNumber = sectionStr;
            if (/^\d+$/.test(sectionStr) && sectionStr.length < 2) {
              normalizedSectionNumber = sectionStr.padStart(2, "0");
            }

            // Determine section type based on section number format
            // R = REC (recitation), L = LAB (laboratory), T = TUT (tutorial), S = SEM (seminar), otherwise LEC (lecture)
            const sectionUpperCase = sectionStr.toUpperCase();
            let expectedSectionType = "LEC";
            if (sectionUpperCase.startsWith("R")) {
              expectedSectionType = "REC";
            } else if (sectionUpperCase.startsWith("L")) {
              expectedSectionType = "LAB";
            } else if (sectionUpperCase.startsWith("T")) {
              expectedSectionType = "TUT";
            } else if (sectionUpperCase.startsWith("S")) {
              expectedSectionType = "SEM";
            }

            // Use semesterId to filter by exact semester (prevents fetching sections from wrong term)
            const apiUrl = `/api/course-sections?semesterId=${encodeURIComponent(String(selectedSemesterId))}&course.department=${encodeURIComponent(department)}&course.number=${encodeURIComponent(String(courseNumber))}&sectionNumber=${encodeURIComponent(normalizedSectionNumber)}&section.type=${encodeURIComponent(expectedSectionType)}`;
            const res = await fetch(apiUrl);

            if (res.ok) {
              const apiData = await res.json();

              const allSections = Array.isArray(apiData.data) ? apiData.data : [];

              // Backend now filters by sectionNumber, so we should get exactly one match or none
              if (allSections.length > 0) {
                sectionData = allSections[0];
              } else {
                errorMsg = "Section not found in schedule of classes";
              }
            } else {
              errorMsg = `API error: ${res.status}`;
            }
          } else {
            errorMsg = "Invalid course information";
          }
        } catch (err) {
          errorMsg = "Failed to fetch section data";
        }

        // Build the schedule entry
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const apiSection = sectionData as any;
        const courseDept = apiSection?.course?.department || department || "Unknown";
        const courseNumberFinal = apiSection?.course?.number || courseNumber || 0;
        const sectionNumberFinal = apiSection?.section?.code || sectionNumber || "01";
        const credits = apiSection?.course?.credits ?? enrollmentCredits ?? 3;
        const status = enrollmentStatus ?? apiSection?.enrollment?.status ?? "";

        // Extract meeting times and location from section data
        let days: string[] | undefined = undefined;
        let startTime: string | undefined = undefined;
        let endTime: string | undefined = undefined;
        let building: string | undefined = undefined;
        let room: string | undefined = undefined;
        let instructor: string | undefined = undefined;

        // If section data not found but we have basic course info, don't show error for completed courses
        if (!sectionData && status === "Completed") {
          errorMsg = undefined; // Clear error for completed courses - we have enough info to display
        }

        if (apiSection) {
          // The API response has meeting data at the top level
          const meeting = apiSection.meeting;

          if (meeting) {
            days = meeting.days && meeting.days.length > 0 ? meeting.days : undefined;
            // Fix time formatting - extract UTC hours/minutes without timezone conversion
            if (meeting.startTime) {
              const date = new Date(meeting.startTime);
              const hours = date.getUTCHours();
              const minutes = date.getUTCMinutes();
              const period = hours >= 12 ? "PM" : "AM";
              const displayHours = hours % 12 || 12;
              startTime = `${displayHours}:${minutes.toString().padStart(2, "0")} ${period}`;
            }
            if (meeting.endTime) {
              const date = new Date(meeting.endTime);
              const hours = date.getUTCHours();
              const minutes = date.getUTCMinutes();
              const period = hours >= 12 ? "PM" : "AM";
              const displayHours = hours % 12 || 12;
              endTime = `${displayHours}:${minutes.toString().padStart(2, "0")} ${period}`;
            }
            building =
              meeting.location?.building && meeting.location.building !== "undefined"
                ? meeting.location.building
                : undefined;
            room = meeting.location?.room && meeting.location.room !== "undefined" ? meeting.location.room : undefined;
          }

          // Extract instructor info from section.instructors (handle both string and object formats)
          if (Array.isArray(apiSection.section?.instructors) && apiSection.section.instructors.length > 0) {
            // Filter out undefined/null and extract names if they're objects
            instructor = apiSection.section.instructors
              .filter((inst: string | { name?: string }) => inst && inst !== "undefined")
              .map((inst: string | { name?: string }) => (typeof inst === "string" ? inst : inst?.name || "Staff"))
              .join(", ");
          }

          // If no instructor found, don't set "undefined"
          if (!instructor || instructor === "undefined" || instructor === "") {
            instructor = undefined;
          }
        }

        entries.push({
          department: courseDept,
          courseNumber: courseNumberFinal,
          section: sectionNumberFinal,
          credits,
          days,
          startTime,
          endTime,
          building,
          room,
          instructor,
          status,
          error: errorMsg,
        });
      }

      setSchedule(entries);
    }
    fetchSchedule();
  }, [selectedSemester, selectedSemesterId]);

  const dayAbbreviations: Record<string, string> = {
    Monday: "M",
    Tuesday: "Tu",
    Wednesday: "W",
    Thursday: "Th",
    Friday: "F",
    Saturday: "Sa",
    Sunday: "Su",
    MONDAY: "M",
    TUESDAY: "Tu",
    WEDNESDAY: "W",
    THURSDAY: "Th",
    FRIDAY: "F",
    SATURDAY: "Sa",
    SUNDAY: "Su",
  };

  const formatDays = (days?: string[]) => {
    if (!days || days.length === 0) return "TBA";
    return days.map((day) => dayAbbreviations[day] || day).join(" ");
  };

  const formatTime = (start?: string, end?: string) => {
    if (!start || !end) return "TBA";
    return `${start} - ${end}`;
  };

  const formatLocation = (building?: string, room?: string) => {
    if (!building && !room) return "TBA";
    if (!room) return building;
    return `${building} ${room}`;
  };

  // Calculate total credits
  const totalCredits = schedule.reduce((sum, course) => sum + course.credits, 0);

  return (
    <div className="space-y-6">
      {/* Term Dropdown */}
      <div className="mb-4 flex items-center gap-4">
        <label className="font-medium">Select Term:</label>
        <Select value={selectedSemesterId?.toString() ?? ""} onValueChange={(v) => setSelectedSemesterId(Number(v))}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Choose a term" />
          </SelectTrigger>
          <SelectContent>
            {semesterOptions.map((semId) => (
              <SelectItem key={semId} value={semId.toString()}>
                {formatSemesterCode(semId)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>
                {selectedSemesterId ? `${formatSemesterCode(selectedSemesterId)} Class Schedule` : "Class Schedule"}
              </CardTitle>
              <CardDescription>Enrollment for selected term</CardDescription>
            </div>
            <Badge variant="secondary" className="text-lg">
              {totalCredits} Credits
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {schedule.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No classes scheduled for this term.</p>
              <p className="text-sm mt-2">Schedule information will appear here when available.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {schedule.map((course, index) => (
                <div key={index} className="border rounded-lg p-4 hover:bg-accent/50 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="font-semibold text-lg">
                          {course.department} {course.courseNumber}.{String(course.section).padStart(2, "0")}
                        </h3>
                        <Badge variant="outline">{course.credits} credits</Badge>
                        {course.status && (
                          <Badge variant={course.status === "Completed" ? "default" : "secondary"}>
                            {course.status}
                          </Badge>
                        )}
                        {course.error && (
                          <Badge
                            variant="destructive"
                            className="ml-2 bg-red-100 text-red-800 border-red-300 hover:bg-red-200"
                          >
                            ⚠ {course.error}
                          </Badge>
                        )}
                      </div>

                      {/* Show schedule details if available, otherwise show basic info */}
                      {!course.error ? (
                        <>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                            <div>
                              <span className="text-muted-foreground">Days:</span>
                              <p className="font-medium">{formatDays(course.days)}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Time:</span>
                              <p className="font-medium">{formatTime(course.startTime, course.endTime)}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Location:</span>
                              <p className="font-medium">{formatLocation(course.building, course.room)}</p>
                            </div>
                          </div>

                          {course.instructor && (
                            <div className="text-sm">
                              <span className="text-muted-foreground">Instructor:</span>
                              <span className="ml-2 font-medium">{course.instructor}</span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-sm text-muted-foreground">
                          <p>Detailed section information not available for this term.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ClassScheduleTab;
