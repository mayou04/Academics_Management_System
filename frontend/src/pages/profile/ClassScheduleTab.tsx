import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

const ClassScheduleTab = ({ user }: ClassScheduleTabProps) => {
  // Get the current semester (Fall 2025 = 202509)
  const currentSemesterId = 202509;

  // Narrow to Student before accessing academic record
  const isStudent = user.role === UserRole.Student;
  const academicRecord =
    isStudent && user.academicRecord && typeof user.academicRecord !== "string" ? user.academicRecord : null;
  // Find the current semester from completedSemesters or plannedSchedules
  const allSemesters = [...(academicRecord?.completedSemesters || []), ...(academicRecord?.plannedSchedules || [])];

  const isSemesterObject = (s: unknown): s is { semester: number; courses?: unknown[] } =>
    !!s && typeof s === "object" && "semester" in (s as object);
  const currentSemester =
    (allSemesters.find((sem) => isSemesterObject(sem) && sem.semester === currentSemesterId) as
      | ((typeof allSemesters)[number] & { semester: number; courses?: unknown[] })
      | undefined) || undefined;

  // Extract schedule from current semester
  const currentSchedule: ClassScheduleEntry[] = [];

  if (currentSemester && isSemesterObject(currentSemester) && Array.isArray(currentSemester.courses)) {
    for (const rawEntry of currentSemester.courses) {
      const entry = rawEntry as { courseSection?: unknown; workload?: number; status?: string };
      const courseSection = entry.courseSection;

      // Handle both populated and unpopulated courseSection
      if (typeof courseSection === "object" && courseSection !== null) {
        const section = courseSection as ICourseSection;
        const meetingTime = section.meetingTimes?.[0];

        currentSchedule.push({
          department: section.course?.split(" ")[0] || "Unknown",
          courseNum: parseInt(section.course?.split(" ")[1] || "0"),
          section: section.sectionNumber,
          credits: entry.workload || 3,
          days: meetingTime?.weekdays,
          startTime: meetingTime?.timeStart
            ? new Date(meetingTime.timeStart).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
            : undefined,
          endTime: meetingTime?.timeEnd
            ? new Date(meetingTime.timeEnd).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
            : undefined,
          building: meetingTime?.location?.building,
          room: meetingTime?.location?.room,
          instructor: section.instructors?.[0],
          status: entry.status,
        });
      }
    }
  }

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
  const totalCredits = currentSchedule.reduce((sum, course) => sum + course.credits, 0);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Fall 2025 Class Schedule</CardTitle>
              <CardDescription>Current semester enrollment</CardDescription>
            </div>
            <Badge variant="secondary" className="text-lg">
              {totalCredits} Credits
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {currentSchedule.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No classes scheduled for the current semester.</p>
              <p className="text-sm mt-2">Schedule information will appear here when available.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {currentSchedule.map((course, index) => (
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
