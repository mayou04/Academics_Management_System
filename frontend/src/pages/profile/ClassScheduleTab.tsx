import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import type { User as IUser } from "@app-types";
import type { CourseSection as ICourseSection } from "@app-types";
import { UserRole } from "@app-types/enums";
// TP: Claude to generate the algorithm to search for courses + the search components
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
  console.log("[ClassScheduleTab] Rendered for user:", user);
  // Narrow to Student before accessing academic record
  const isStudent = user.role === UserRole.Student;
  const academicRecord =
    isStudent && user.academicRecord && typeof user.academicRecord !== "string" ? user.academicRecord : null;
  console.log("[ClassScheduleTab] academicRecord:", academicRecord);
  // Find all semesters from completedSemesters and plannedSchedules
  // Filter out unpopulated references (strings) - only keep populated semester objects
  const allSemesters = [
    ...(academicRecord?.completedSemesters || []),
    ...(academicRecord?.plannedSchedules || []),
  ].filter((sem) => typeof sem === "object" && sem !== null && "semester" in sem);
  console.log("[ClassScheduleTab] allSemesters:", allSemesters);
  console.log(
    "[ClassScheduleTab] allSemesters semester IDs:",
    allSemesters.map((s) => s.semester),
  );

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

  console.log("[ClassScheduleTab] semesterOptions:", semesterOptions);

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
      console.log("[ClassScheduleTab] extracting schedule from selectedSemester.courses:", selectedSemester.courses);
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
            // Convert semester ID to term and year (format: 1XXY where XX=year, Y=term code)
            const semIdStr = String(selectedSemesterId);
            let term: string | undefined;
            let year: number | undefined;

            if (semIdStr.length === 4 && semIdStr.startsWith("1")) {
              year = 2000 + parseInt(semIdStr.substring(1, 3));
              const termCode = semIdStr.substring(3);
              if (termCode === "1") term = "Winter";
              else if (termCode === "5") term = "Spring";
              else if (termCode === "6") term = "Summer I";
              else if (termCode === "7") term = "Summer II";
              else if (termCode === "8") term = "Fall";
            }

            // Fetch sections using backend filters (now properly working with aggregation)
            console.log(`[ClassScheduleTab] Semester ID: ${selectedSemesterId} → ${term} ${year}`);

            // Determine section type based on section number format
            // If section starts with "R" (like "R01"), it's a REC (recitation)
            // Otherwise it's a LEC (lecture)
            const sectionStr = String(sectionNumber);
            const isRecitation = sectionStr.toUpperCase().startsWith("R");
            const expectedSectionType = isRecitation ? "REC" : "LEC";

            const apiUrl = `/api/course-sections?semester.term=${encodeURIComponent(term || "")}&semester.year=${encodeURIComponent(String(year || ""))}&course.department=${encodeURIComponent(department)}&course.number=${encodeURIComponent(String(courseNumber))}&section.type=${encodeURIComponent(expectedSectionType)}`;
            console.log(
              `[ClassScheduleTab] Fetching sections for ${department} ${courseNumber} (${expectedSectionType}) in ${term} ${year}`,
            );
            console.log(`[ClassScheduleTab] Looking for section: ${sectionNumber}`);
            const res = await fetch(apiUrl);

            if (res.ok) {
              const apiData = await res.json();
              console.log(`[ClassScheduleTab] API response:`, apiData);

              const allSections = Array.isArray(apiData.data) ? apiData.data : [];
              console.log(
                `[ClassScheduleTab] Found ${allSections.length} ${expectedSectionType} sections for ${department} ${courseNumber}`,
              );

              // Match section by code (handle "1" vs "01" padding, and "R01" vs "01" for recitations)
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const match = allSections.find((sec: any) => {
                const sectionNumberApi = sec.section?.code;

                // For recitations, strip the "R" prefix when comparing
                let normalizedSectionNum = sectionStr;
                let normalizedSectionNumberApi = String(sectionNumberApi);

                if (isRecitation) {
                  // Remove "R" prefix from student's section number
                  normalizedSectionNum = sectionStr.replace(/^R/i, "");
                }

                // Try exact match, numeric match, and padded match
                const sectionMatch =
                  normalizedSectionNumberApi === normalizedSectionNum ||
                  normalizedSectionNumberApi.padStart(2, "0") === normalizedSectionNum.padStart(2, "0") ||
                  Number(normalizedSectionNumberApi) === Number(normalizedSectionNum);

                if (sectionMatch) {
                  console.log(
                    `[ClassScheduleTab] ✅ Match found: ${sec.course?.department} ${sec.course?.number}.${sectionNumberApi} (${sec.section?.type})`,
                  );
                }

                return sectionMatch;
              });

              if (match) {
                sectionData = match;
                console.log(
                  `[ClassScheduleTab] ✅ Found complete section data for ${department} ${courseNumber}.${sectionNumber}`,
                );
              } else {
                errorMsg = "Section not found in schedule of classes";
                console.warn(`[ClassScheduleTab] ❌ Section not found: ${department} ${courseNumber}.${sectionNumber}`);
                console.warn(
                  `[ClassScheduleTab] Found ${allSections.length} sections for ${department} ${courseNumber}, but none matched section ${sectionNumber}`,
                );
              }
            } else {
              errorMsg = `API error: ${res.status}`;
              console.error(`[ClassScheduleTab] API error fetching section: ${res.status}`);
            }
          } else {
            errorMsg = "Invalid course information";
            console.warn("[ClassScheduleTab] Missing required fields:", { department, courseNumber, sectionNumber });
          }
        } catch (err) {
          errorMsg = "Failed to fetch section data";
          console.error("[ClassScheduleTab] Error fetching section data:", err);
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
      console.log("[ClassScheduleTab] final schedule:", entries);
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
                          <Badge variant="destructive" className="ml-2">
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
