import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import type { User as IUser } from "@app-types";
import type { CourseSection as ICourseSection } from "@app-types";
import { UserRole } from "@app-types/enums";

interface ClassScheduleTabProps {
  user: IUser;
}

interface ClassScheduleEntry {
  department: string;
  courseNum: number;
  section: number;
  credits: number;
  days?: string[];
  startTime?: string;
  endTime?: string;
  building?: string;
  room?: string;
  instructor?: string;
  status?: string;
}

// Helper to convert semester code (e.g., 1238) to 'Fall 2023'
function formatSemesterCode(semId?: number): string {
  if (!semId) return "Unknown Term";
  const semStr = semId.toString();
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

const ClassScheduleTab = ({ user }: ClassScheduleTabProps) => {
  console.log("[ClassScheduleTab] Rendered for user:", user);
  // Narrow to Student before accessing academic record
  const isStudent = user.role === UserRole.Student;
  console.log("[ClassScheduleTab] isStudent:", isStudent);
  const academicRecord =
    isStudent && user.academicRecord && typeof user.academicRecord !== "string" ? user.academicRecord : null;
  console.log("[ClassScheduleTab] academicRecord:", academicRecord);
  // Find all semesters from completedSemesters and plannedSchedules
  const allSemesters = [...(academicRecord?.completedSemesters || []), ...(academicRecord?.plannedSchedules || [])];
  console.log("[ClassScheduleTab] allSemesters:", allSemesters);

  // Get unique semester IDs and sort descending (most recent first)
  const semesterOptions = Array.from(
    new Set(
      allSemesters.map((sem) =>
        typeof sem === "object" && sem !== null && "semester" in sem ? sem.semester : undefined,
      ),
    ),
  )
    .filter((id): id is number => typeof id === "number")
    .sort((a, b) => b - a);
  console.log("[ClassScheduleTab] semesterOptions:", semesterOptions);

  // State for selected semester
  const [selectedSemesterId, setSelectedSemesterId] = React.useState<number | undefined>(semesterOptions[0]);
  console.log("[ClassScheduleTab] selectedSemesterId:", selectedSemesterId);

  // Find the selected semester object
  const isSemesterObject = (s: unknown): s is { semester: number; courses?: unknown[] } =>
    !!s && typeof s === "object" && "semester" in (s as object);
  const selectedSemester =
    (allSemesters.find((sem) => isSemesterObject(sem) && sem.semester === selectedSemesterId) as
      | ((typeof allSemesters)[number] & { semester: number; courses?: unknown[] })
      | undefined) || undefined;
  console.log("[ClassScheduleTab] selectedSemester:", selectedSemester);

  // Extract schedule from selected semester, fetch section data from backend for each course
  const [schedule, setSchedule] = React.useState<ClassScheduleEntry[]>([]);

  React.useEffect(() => {
    async function fetchSchedule() {
      if (!(selectedSemester && isSemesterObject(selectedSemester) && Array.isArray(selectedSemester.courses))) {
        setSchedule([]);
        return;
      }
      console.log("[ClassScheduleTab] extracting schedule from selectedSemester.courses:", selectedSemester.courses);
      const entries: ClassScheduleEntry[] = [];
      for (const rawEntry of selectedSemester.courses) {
        console.log("[ClassScheduleTab] rawEntry:", rawEntry);
        // Map rawEntry fields to expected names
        const entry = rawEntry as {
          department?: string;
          course_num?: number;
          section?: number | string;
          credits?: number;
          workload?: number;
          status?: string;
          semester?: number | string;
          year?: number | string;
        };
        // Use correct field names from rawEntry
        const department = entry.department;
        const courseNum = entry.course_num;
        const sectionNum = entry.section;
        let sectionData: ICourseSection | null = null;
        try {
          if (department && courseNum && sectionNum) {
            const apiUrl = `/api/course-sections?department=${encodeURIComponent(department)}&courseNum=${encodeURIComponent(String(courseNum))}&section=${encodeURIComponent(String(sectionNum))}`;
            console.log("[ClassScheduleTab] API URL:", apiUrl);
            const res = await fetch(apiUrl);
            if (res.ok) {
              const apiData = await res.json();
              console.log("[ClassScheduleTab] sectionData response:", apiData);
              let filtered = Array.isArray(apiData.data) ? apiData.data : [];
              // Defensive: semester may be string or number
              let match = filtered.find((sec: ICourseSection) => String(sec.semester) === String(selectedSemesterId));
              if (!match && filtered.length > 0) {
                // Try to match by year/term if semester code doesn't match
                match = filtered[0];
              }
              if (match) {
                sectionData = match;
              }
            }
          }
        } catch (err) {
          console.error("Error fetching section data", err);
        }
        // Extract details from sectionData, fallback to rawEntry if missing
        let courseDept = sectionData?.department || department || "Unknown";
        let courseNumber = sectionData?.courseNum || courseNum || 0;
        let sectionNumber = sectionData?.sectionNumber || sectionData?.section || sectionNum || "01";
        let credits = entry.credits ?? entry.workload ?? sectionData?.credits ?? 3;
        let status = entry.status ?? sectionData?.status ?? "";
        // Meeting times: show all if available
        let meetingTimes = Array.isArray(sectionData?.meetingTimes) ? sectionData.meetingTimes : [];
        let days: string[] | undefined = undefined;
        let startTime: string | undefined = undefined;
        let endTime: string | undefined = undefined;
        let building: string | undefined = undefined;
        let room: string | undefined = undefined;
        if (meetingTimes.length > 0) {
          // Use first meeting time for display, or aggregate if needed
          const mt = meetingTimes[0];
          days = mt.weekdays;
          startTime = mt.timeStart
            ? new Date(mt.timeStart).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
            : undefined;
          endTime = mt.timeEnd
            ? new Date(mt.timeEnd).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
            : undefined;
          building = mt.location?.building;
          room = mt.location?.room;
        }
        // Instructor: show all if array, else fallback
        let instructor: string | undefined = undefined;
        if (Array.isArray(sectionData?.instructors)) {
          instructor = sectionData.instructors.join(", ");
        } else if (sectionData?.instructors) {
          instructor = sectionData.instructors;
        }
        // If sectionData missing, fallback to rawEntry for meeting info
        if (!sectionData) {
          days = undefined;
          startTime = undefined;
          endTime = undefined;
          building = undefined;
          room = undefined;
          instructor = undefined;
        }
        entries.push({
          department: courseDept,
          courseNum: courseNumber,
          section: sectionNumber,
          credits,
          days,
          startTime,
          endTime,
          building,
          room,
          instructor,
          status,
        });
      }
      setSchedule(entries);
      console.log("[ClassScheduleTab] final schedule:", entries);
    }
    fetchSchedule();
  }, [selectedSemester]);

  const dayAbbreviations: Record<string, string> = {
    Monday: "M",
    Tuesday: "Tu",
    Wednesday: "W",
    Thursday: "Th",
    Friday: "F",
    Saturday: "Sa",
    Sunday: "Su",
  };

  const formatDays = (days?: string[]) => {
    if (!days || days.length === 0) return "TBA";
    return days.map((day) => dayAbbreviations[day] || day).join("");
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
  console.log("[ClassScheduleTab] totalCredits:", totalCredits);

  console.log("[ClassScheduleTab] rendering UI");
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
                          {course.department} {course.courseNum}.{String(course.section).padStart(2, "0")}
                        </h3>
                        <Badge variant="outline">{course.credits} credits</Badge>
                        {course.status && (
                          <Badge variant={course.status === "COMPLETED" ? "default" : "secondary"}>
                            {course.status}
                          </Badge>
                        )}
                      </div>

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
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Weekly Schedule Grid */}
      <Card>
        <CardHeader>
          <CardTitle>Weekly Schedule</CardTitle>
          <CardDescription>Visual representation of class times</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <p>Weekly schedule grid coming soon</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ClassScheduleTab;
