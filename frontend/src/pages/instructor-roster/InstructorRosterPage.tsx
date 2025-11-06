import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import type { ApiCourseSectionRoster, BaseUser, Instructor } from "@app-types";
import { apiFetch } from "@/lib/utils";

// ============================================================================
// Types
// ============================================================================

interface ApiResponse<T> {
  data: T;
  statusCode: number;
  success: boolean;
  message?: string;
}

interface RosterStudent {
  _id: string;
  SBU_ID: number;
  name: string;
  email: string;
  gradeSymbol?: string;
  gradeEntryId: string;
}

/**
 * Format section display name with term: "CSE 416.01: Software Engineering - Fall 2025"
 */
function formatSectionNameWithTerm(section: ApiCourseSectionRoster): string {
  const dept = section.course.department;
  const num = section.course.number;
  const code = section.section.code;
  const name = section.course.name;
  const term = section.semester.term;
  const year = section.semester.year;

  // Map section type to prefix
  const prefixMap: Record<string, string> = {
    LEC: "",
    LAB: "L",
    REC: "R",
    SEM: "S",
    TUT: "T",
  };

  const prefix = prefixMap[section.section.type] ?? "";
  const codeStr = `${prefix}${code}`;

  const baseName = name ? `${dept} ${num}.${codeStr}: ${name}` : `${dept} ${num}.${codeStr}`;

  return `${baseName} - ${capitalizeFirst(term)} ${year}`;
}

/**
 * Capitalize first letter of a string
 */
function capitalizeFirst(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

const InstructorRosterPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedSectionId, setSelectedSectionId] = useState<string | undefined>();
  const [selectedClassNbr, setSelectedClassNbr] = useState<number | undefined>();
  const [selectedSemesterId, setSelectedSemesterId] = useState<number | undefined>();

  // Grade management state
  const [gradeChanges, setGradeChanges] = useState<Map<string, string>>(new Map());
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Replace incomplete modal state
  const [replaceIncompleteModal, setReplaceIncompleteModal] = useState<{
    open: boolean;
    studentName: string;
    gradeEntryId: string;
    newGrade: string;
  }>({
    open: false,
    studentName: "",
    gradeEntryId: "",
    newGrade: "A",
  });

  // Sections state (fetched from backend)
  const [sections, setSections] = useState<ApiCourseSectionRoster[]>([]);
  const [sectionsLoading, setSectionsLoading] = useState(true);
  const [sectionsError, setSectionsError] = useState<string | null>(null);

  // Students state (fetched from backend)
  const [students, setStudents] = useState<RosterStudent[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [enrollmentCount, setEnrollmentCount] = useState(0);

  // Fetch all sections for this instructor (across all semesters)
  useEffect(() => {
    if (!user?.SBU_ID) {
      setSectionsLoading(false);
      return;
    }

    const fetchSections = async () => {
      try {
        setSectionsLoading(true);
        setSectionsError(null);

        // Fetch the instructor's user data to get their schedules map
        const userResponse = await apiFetch<ApiResponse<Instructor[]>>(`/users?SBU_ID=${user.SBU_ID}&limit=1`);
        const instructorArray = (userResponse as ApiResponse<Instructor[]>).data;
        const instructor = instructorArray?.[0];

        if (!instructor || !instructor.schedules) {
          setSections([]);
          setSectionsLoading(false);
          return;
        }

        // Get all class numbers from the schedules map across all semesters
        const schedules = instructor.schedules as Record<string, number[]>;
        const classNumbers: number[] = [];
        Object.values(schedules).forEach((nums) => {
          classNumbers.push(...nums);
        });

        if (classNumbers.length === 0) {
          setSections([]);
          setSectionsLoading(false);
          return;
        }

        // Fetch all sections in a SINGLE batch request
        const classNumbersStr = classNumbers.join(",");
        const response = await apiFetch<ApiResponse<ApiCourseSectionRoster[]>>(
          `/course-sections/batch?classNumbers=${classNumbersStr}`,
        );

        const apiResponse = response as ApiResponse<ApiCourseSectionRoster[]>;
        setSections(apiResponse.data || []);
        setSectionsLoading(false);
      } catch (err) {
        setSectionsError(err instanceof Error ? err.message : "Failed to fetch sections");
        setSectionsLoading(false);
      }
    };

    fetchSections();
  }, [user?.SBU_ID]);

  // Fetch roster students for the selected section
  useEffect(() => {
    if (!selectedClassNbr) {
      setStudents([]);
      setEnrollmentCount(0);
      setStudentsLoading(false);
      return;
    }

    const fetchRoster = async () => {
      try {
        setStudentsLoading(true);
        setStudentsError(null);

        const url = selectedSemesterId
          ? `/course-sections/roster/${selectedClassNbr}?semesterId=${selectedSemesterId}`
          : `/course-sections/roster/${selectedClassNbr}`;

        const response = await apiFetch<ApiResponse<RosterStudent[]>>(url);
        const result = response as ApiResponse<RosterStudent[]>;

        if (result.success) {
          setStudents(result.data || []);
          setEnrollmentCount(result.data?.length || 0);
        } else {
          setStudentsError(result.message || "Failed to fetch roster");
          setStudents([]);
          setEnrollmentCount(0);
        }
      } catch (err) {
        setStudentsError(err instanceof Error ? err.message : "Failed to fetch roster");
        setStudents([]);
        setEnrollmentCount(0);
      } finally {
        setStudentsLoading(false);
      }
    };

    fetchRoster();
  }, [selectedClassNbr, selectedSemesterId]);

  // Select first section by default
  useEffect(() => {
    if (sections.length > 0 && !selectedSectionId) {
      const firstSection = sections[0];
      const firstId = String(firstSection.classNumber);
      const firstClassNbr = firstSection.classNumber;
      // Note: semesterId not directly available in ApiCourseSectionRoster
      // Could compute from term+year if needed, but not used in current implementation
      const firstSemesterId = undefined;

      setSelectedSectionId(firstId);
      setSelectedClassNbr(firstClassNbr);
      setSelectedSemesterId(firstSemesterId);
    }
  }, [sections, selectedSectionId]);

  // Handle section selection
  const handleSectionChange = (sectionId: string) => {
    setSelectedSectionId(sectionId);

    // Find the selected section
    const section = sections.find((s) => String(s.classNumber) === sectionId);

    if (section) {
      setSelectedClassNbr(section.classNumber);
      setSelectedSemesterId(undefined); // Not directly available
      // Clear grade changes when switching sections
      setGradeChanges(new Map());
    }
  };

  // Handle grade change in dropdown
  const handleGradeChange = (gradeEntryId: string, newGrade: string) => {
    setGradeChanges((prev) => {
      const updated = new Map(prev);
      updated.set(gradeEntryId, newGrade);
      return updated;
    });
  };

  // Submit all grade changes
  const handleSubmitGrades = async () => {
    if (!selectedClassNbr || gradeChanges.size === 0) {
      toast.error("No grade changes to submit");
      return;
    }

    // TODO: Add confirmation dialog before submitting grades
    // TODO: Validate that all grades are valid values
    // TODO: Check if grade submission is allowed (term hasn't ended?)

    setIsSubmitting(true);

    try {
      const grades = Array.from(gradeChanges.entries()).map(([gradeEntryId, newGrade]) => ({
        gradeEntryId,
        newGrade,
      }));

      const response = await apiFetch<{ success: boolean; message: string; data: { updated: number } }>(
        `/course-sections/${selectedClassNbr}/grades`,
        {
          method: "POST",
          body: JSON.stringify({ grades }),
          headers: { "Content-Type": "application/json" },
        },
      );

      // Type guard to ensure we got JSON response
      if (response instanceof Response) {
        toast.error("Unexpected response format");
        return;
      }

      // Now TypeScript knows response is the JSON type
      const apiResponse = response as { success: boolean; message: string; data: { updated: number } };

      if (apiResponse.success) {
        toast.success(apiResponse.message || `Updated ${apiResponse.data.updated} grade(s)`);
        setGradeChanges(new Map());
        // Refresh roster to show updated grades
        window.location.reload();
      } else {
        toast.error(apiResponse.message || "Failed to submit grades");
      }
    } catch (error) {
      console.error("Error submitting grades:", error);
      toast.error(error instanceof Error ? error.message : "Failed to submit grades");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open replace incomplete modal
  const handleOpenReplaceIncomplete = (studentName: string, gradeEntryId: string) => {
    setReplaceIncompleteModal({
      open: true,
      studentName,
      gradeEntryId,
      newGrade: "A",
    });
  };

  // Submit replacement for incomplete grade
  const handleReplaceIncomplete = async () => {
    const { gradeEntryId, newGrade } = replaceIncompleteModal;

    try {
      const response = await apiFetch<{ success: boolean; message: string }>(
        `/course-sections/grade-entries/${gradeEntryId}/replace-incomplete`,
        {
          method: "PUT",
          body: JSON.stringify({ newGrade }),
          headers: { "Content-Type": "application/json" },
        },
      );

      // Type guard to ensure we got JSON response
      if (response instanceof Response) {
        toast.error("Unexpected response format");
        return;
      }

      // Now TypeScript knows response is the JSON type
      const apiResponse = response as { success: boolean; message: string };

      if (apiResponse.success) {
        toast.success(apiResponse.message || "Incomplete grade replaced");
        setReplaceIncompleteModal({ open: false, studentName: "", gradeEntryId: "", newGrade: "A" });
        // Refresh roster
        window.location.reload();
      } else {
        toast.error(apiResponse.message || "Failed to replace incomplete");
      }
    } catch (error) {
      console.error("Error replacing incomplete:", error);
      toast.error(error instanceof Error ? error.message : "Failed to replace incomplete");
    }
  };

  // Navigate to student profile
  const handleViewProfile = (studentId: string) => {
    navigate(`/profile/${studentId}`);
  };

  const selectedSection = sections.find((s) => String(s.classNumber) === selectedSectionId);

  if (sectionsLoading) {
    return <div className="p-6">Loading your classes...</div>;
  }

  if (sectionsError) {
    return (
      <div className="p-6">
        <div className="border border-red-500 bg-red-50 rounded-lg p-4">
          <p className="text-red-800 font-semibold">Error loading classes:</p>
          <p className="text-red-600">{sectionsError}</p>
        </div>
      </div>
    );
  }

  if (sections.length === 0) {
    return (
      <div className="p-6">
        <div className="border border-yellow-500 bg-yellow-50 rounded-lg p-4">
          <p className="text-yellow-800 font-semibold">No classes assigned</p>
          <p className="text-yellow-700">You are not assigned to any classes.</p>
        </div>
      </div>
    );
  }

  const pageTitle = selectedSection ? formatSectionNameWithTerm(selectedSection) : "My Class";

  return (
    <div className="p-6 text-sm">
      <h1 className="text-2xl font-bold mb-4">{pageTitle}</h1>

      {/* Dropdown for class selection */}
      <div className="mb-4">
        <Select value={selectedSectionId} onValueChange={handleSectionChange}>
          <SelectTrigger>
            <SelectValue placeholder="Select a class" />
          </SelectTrigger>
          <SelectContent>
            {sections.map((section) => {
              const sectionId = String(section.classNumber);
              return (
                <SelectItem key={sectionId} value={sectionId}>
                  {formatSectionNameWithTerm(section)}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-3">
          {selectedSection && <SectionDetailsCard section={selectedSection} enrollmentCount={enrollmentCount} />}
        </div>
        <div className="md:col-span-1 flex items-start">
          <InstructorInfoCard instructor={user} />
        </div>
      </div>

      <div className="mt-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Class Roster & Grade Submission</h2>
          <div className="flex space-x-2">
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={handleSubmitGrades}
              disabled={isSubmitting || gradeChanges.size === 0}
            >
              {isSubmitting ? "SUBMITTING..." : "SUBMIT GRADES"}
            </Button>
          </div>
        </div>

        {studentsLoading ? (
          <div className="border rounded-lg p-4">Loading roster...</div>
        ) : studentsError ? (
          <div className="border border-red-500 bg-red-50 rounded-lg p-4">
            <p className="text-red-800">{studentsError}</p>
          </div>
        ) : (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-gray-500 italic">
                      No students enrolled
                    </TableCell>
                  </TableRow>
                ) : (
                  students.map((student) => (
                    <TableRow key={student._id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{student.name}</div>
                          <div className="text-xs text-gray-500">{student.email}</div>
                        </div>
                      </TableCell>
                      <TableCell>{student.SBU_ID}</TableCell>
                      <TableCell>
                        <Select
                          defaultValue={student.gradeSymbol || "I"}
                          onValueChange={(value) => handleGradeChange(student.gradeEntryId, value)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="A">A</SelectItem>
                            <SelectItem value="A-">A-</SelectItem>
                            <SelectItem value="B+">B+</SelectItem>
                            <SelectItem value="B">B</SelectItem>
                            <SelectItem value="B-">B-</SelectItem>
                            <SelectItem value="C+">C+</SelectItem>
                            <SelectItem value="C">C</SelectItem>
                            <SelectItem value="C-">C-</SelectItem>
                            <SelectItem value="D+">D+</SelectItem>
                            <SelectItem value="D">D</SelectItem>
                            <SelectItem value="F">F</SelectItem>
                            <SelectItem value="I">I</SelectItem>
                            <SelectItem value="NC">NC</SelectItem>
                            <SelectItem value="NR">NR</SelectItem>
                            <SelectItem value="P">P</SelectItem>
                            <SelectItem value="R">R</SelectItem>
                            <SelectItem value="S">S</SelectItem>
                            <SelectItem value="U">U</SelectItem>
                            <SelectItem value="W">W</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <div className="flex space-x-2">
                          <Button variant="outline" size="sm" onClick={() => handleViewProfile(student._id)}>
                            VIEW PROFILE
                          </Button>
                          {student.gradeSymbol === "I" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenReplaceIncomplete(student.name, student.gradeEntryId)}
                            >
                              REPLACE I GRADE
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Replace Incomplete Modal */}
      <Dialog
        open={replaceIncompleteModal.open}
        onOpenChange={(open) => setReplaceIncompleteModal((prev) => ({ ...prev, open }))}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Replace Incomplete Grade</DialogTitle>
            <DialogDescription>
              Select a final grade to replace the incomplete grade for {replaceIncompleteModal.studentName}.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <label className="block text-sm font-medium mb-2">New Grade</label>
            <Select
              value={replaceIncompleteModal.newGrade}
              onValueChange={(value) => setReplaceIncompleteModal((prev) => ({ ...prev, newGrade: value }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="A">A</SelectItem>
                <SelectItem value="A-">A-</SelectItem>
                <SelectItem value="B+">B+</SelectItem>
                <SelectItem value="B">B</SelectItem>
                <SelectItem value="B-">B-</SelectItem>
                <SelectItem value="C+">C+</SelectItem>
                <SelectItem value="C">C</SelectItem>
                <SelectItem value="C-">C-</SelectItem>
                <SelectItem value="D+">D+</SelectItem>
                <SelectItem value="D">D</SelectItem>
                <SelectItem value="F">F</SelectItem>
                <SelectItem value="P">P</SelectItem>
                <SelectItem value="NC">NC</SelectItem>
                <SelectItem value="S">S</SelectItem>
                <SelectItem value="U">U</SelectItem>
                <SelectItem value="W">W</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setReplaceIncompleteModal({ open: false, studentName: "", gradeEntryId: "", newGrade: "A" })
              }
            >
              Cancel
            </Button>
            <Button onClick={handleReplaceIncomplete}>Replace Grade</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

/**
 * Component showing course section details like schedule, enrollment, etc.
 */
function SectionDetailsCard({
  section,
  enrollmentCount,
}: {
  section: ApiCourseSectionRoster;
  enrollmentCount: number;
}) {
  // Map weekdays to abbreviations
  const dayAbbreviations: Record<string, string> = {
    MONDAY: "M",
    TUESDAY: "Tu",
    WEDNESDAY: "W",
    THURSDAY: "Th",
    FRIDAY: "F",
    SATURDAY: "Sa",
    SUNDAY: "Su",
  };

  // Extract meeting info
  const firstMeeting = section.meeting.times[0];
  const weekdays = firstMeeting?.days || [];
  const timeStart = firstMeeting?.startTime;
  const timeEnd = firstMeeting?.endTime;
  const locationBuilding = section.meeting.location.building || "";
  const locationRoom = section.meeting.location.room || "";

  // Format weekdays
  const daysStr = weekdays.length > 0 ? weekdays.map((day) => dayAbbreviations[day] || day).join("") : "";

  // Format times
  const formatTime = (date: Date | undefined) => {
    if (!date) return null;
    const d = new Date(date);
    // Check if this is a valid date (not epoch time 0:00)
    if (d.getTime() === 0 || (d.getUTCHours() === 0 && d.getUTCMinutes() === 0)) {
      return null;
    }
    let hours = d.getUTCHours();
    const minutes = d.getUTCMinutes();
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    const minutesStr = minutes.toString().padStart(2, "0");
    return `${hours}:${minutesStr}${ampm}`;
  };

  const timeStartStr = formatTime(timeStart);
  const timeEndStr = formatTime(timeEnd);

  // Build schedule string
  let schedule = "";
  const hasTime = timeStartStr && timeEndStr;
  const hasDays = daysStr.length > 0;

  if (hasDays && hasTime) {
    schedule = `${daysStr} ${timeStartStr} - ${timeEndStr}`;
  } else if (hasDays) {
    schedule = daysStr;
  } else if (hasTime) {
    schedule = `${timeStartStr} - ${timeEndStr}`;
  } else {
    schedule = "-";
  }

  // Build location string - show "TBA" only if both building and room are empty
  const locationStr = locationBuilding || locationRoom ? `${locationBuilding} ${locationRoom}`.trim() : "-";

  // Course info from roster API
  const credits = section.course.credits;
  const instructionMode = section.meeting.mode;
  const capacity = section.enrollment.capacity;
  const semesterTerm = section.semester.term;
  const semesterYear = section.semester.year;
  const sectionType = section.section.type;
  const classNumber = section.classNumber;

  // Format instruction mode for display
  const formatInstructionMode = (mode: string) => {
    return mode
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  };

  return (
    <div className="border rounded-lg p-4 bg-gray-50">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-base">
        <div>
          <p className="font-bold">Schedule</p>
          <p className="font-semibold">{schedule}</p>
          <p className="font-semibold">{locationStr}</p>
        </div>
        <div>
          <p className="font-bold">Enrollment</p>
          <p className="font-semibold">
            {enrollmentCount}/{capacity || "N/A"}
          </p>
        </div>
        <div>
          <p className="font-bold">Semester</p>
          <p>{semesterTerm && semesterYear ? `${semesterTerm} ${semesterYear}`.toUpperCase() : "N/A"}</p>
        </div>
        <div>
          <p className="font-bold">Instruction Mode</p>
          <p>{formatInstructionMode(instructionMode)}</p>
        </div>
        <div>
          <p className="font-bold">Credit(s)</p>
          <p>{credits}</p>
        </div>
        <div>
          <p className="font-bold">Type</p>
          <p>{sectionType || "N/A"}</p>
        </div>
        <div>
          <p className="font-bold">Class Number</p>
          <p>{classNumber || "N/A"}</p>
        </div>
        <div>
          <p className="font-bold">Not Submitted Grade</p>
          <p className="text-red-600">0/{enrollmentCount || 0}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Component showing instructor information
 */
function InstructorInfoCard({ instructor }: { instructor: BaseUser | null }) {
  if (!instructor) {
    return (
      <div className="border rounded-lg p-4 flex flex-col items-center justify-center bg-red-50">
        <p>Not logged in</p>
      </div>
    );
  }

  return (
    <div className="border rounded-lg p-4 flex flex-col items-center justify-center bg-red-50">
      <h2 className="text-xl font-bold">{instructor.name}</h2>
      <p>ID: {instructor.SBU_ID}</p>
      <p>Email: {instructor.email}</p>
    </div>
  );
}

export default InstructorRosterPage;
