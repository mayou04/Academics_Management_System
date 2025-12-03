import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
// HIDDEN: Dialog imports - now using dropdown instead of modal
// import {
//   Dialog,
//   DialogContent,
//   DialogDescription,
//   DialogFooter,
//   DialogHeader,
//   DialogTitle,
// } from "@/components/ui/dialog";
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
  studentSemesterEntryId: string; // The enrollment record ID used for grade submission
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
  // Avoid doubling the prefix when section.code already contains it (e.g., "L03")
  const rawCode = String(code ?? "");
  const hasPrefixAlready = prefix && rawCode.toUpperCase().startsWith(prefix.toUpperCase());
  const codeStr = hasPrefixAlready ? rawCode : `${prefix}${rawCode}`;

  const baseName = name ? `${dept} ${num}.${codeStr}: ${name}` : `${dept} ${num}.${codeStr}`;

  return `${baseName} - ${capitalizeFirst(term)} ${year}`;
}

/**
 * Capitalize first letter of a string
 */
function capitalizeFirst(str: string | undefined): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

const InstructorRosterPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [selectedSectionId, setSelectedSectionId] = useState<string | undefined>();
  const [selectedClassNbr, setSelectedClassNbr] = useState<number | undefined>();
  const [selectedSemesterId, setSelectedSemesterId] = useState<number | undefined>();

  // Grade management state
  const [gradeChanges, setGradeChanges] = useState<Map<string, { student: RosterStudent; newGrade: string }>>(
    new Map(),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Replace incomplete modal state (HIDDEN - using dropdown instead, but keeping state for commented code)
  const [replaceIncompleteModal, setReplaceIncompleteModal] = useState<{
    open: boolean;
    studentName: string;
    studentSemesterEntryId: string;
    newGrade: string;
  }>({
    open: false,
    studentName: "",
    studentSemesterEntryId: "",
    newGrade: "A",
  });

  // Mark as used to avoid linter warnings (used in commented modal code)
  void replaceIncompleteModal;
  void setReplaceIncompleteModal;

  // Sections state (fetched from backend)
  const [sections, setSections] = useState<ApiCourseSectionRoster[]>([]);
  const [sectionsLoading, setSectionsLoading] = useState(true);
  const [sectionsError, setSectionsError] = useState<string | null>(null);

  // Students state (fetched from backend)
  const [students, setStudents] = useState<RosterStudent[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [enrollmentCount, setEnrollmentCount] = useState(0);

  // Sorting state
  const [sortBy, setSortBy] = useState<"id" | "name">("id");
  const [sortedStudents, setSortedStudents] = useState<RosterStudent[]>([]);

  // Search state for filtering sections
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Sort sections by term, subject, course number, then section code
  const sortSections = (sectionsList: ApiCourseSectionRoster[]): ApiCourseSectionRoster[] => {
    return [...sectionsList].sort((a, b) => {
      // 1. Sort by term (year desc, then term: Fall > Spring > Winter > Summer)
      if (a.semester.year !== b.semester.year) {
        return b.semester.year - a.semester.year; // Most recent year first
      }

      const termOrder: Record<string, number> = { fall: 0, spring: 1, winter: 2, summer: 3 };
      const termA = termOrder[a.semester.term.toLowerCase()] ?? 99;
      const termB = termOrder[b.semester.term.toLowerCase()] ?? 99;
      if (termA !== termB) {
        return termA - termB;
      }

      // 2. Sort by subject alphabetically
      const deptCompare = a.course.department.localeCompare(b.course.department);
      if (deptCompare !== 0) {
        return deptCompare;
      }

      // 3. Sort by course number
      if (a.course.number !== b.course.number) {
        return a.course.number - b.course.number;
      }

      // 4. Sort by section code (complex: no prefix first, then by prefix letter, then by number)
      const codeA = String(a.section.code ?? "");
      const codeB = String(b.section.code ?? "");

      // Extract prefix (letters) and number from section code
      const matchA = codeA.match(/^([A-Z]*)(\d+)$/);
      const matchB = codeB.match(/^([A-Z]*)(\d+)$/);

      if (matchA && matchB) {
        const [, prefixA, numA] = matchA;
        const [, prefixB, numB] = matchB;

        // No prefix comes first
        if (prefixA === "" && prefixB !== "") return -1;
        if (prefixA !== "" && prefixB === "") return 1;

        // Compare prefixes alphabetically
        if (prefixA !== prefixB) {
          return prefixA.localeCompare(prefixB);
        }

        // Compare numbers numerically
        return parseInt(numA) - parseInt(numB);
      }

      // Fallback to string comparison
      return codeA.localeCompare(codeB);
    });
  };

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

  // Select first section by default (or restore from sessionStorage after refresh)
  useEffect(() => {
    if (sections.length > 0 && !selectedSectionId) {
      // Check if we have a saved section from before page reload
      const savedSectionId = sessionStorage.getItem("lastSelectedSectionId");
      const savedClassNbr = sessionStorage.getItem("lastSelectedClassNbr");
      const savedSemesterId = sessionStorage.getItem("lastSelectedSemesterId");

      if (savedSectionId && savedClassNbr) {
        // Verify the saved section still exists
        const savedSection = sections.find((s) => String(s.classNumber) === savedSectionId);
        if (savedSection) {
          setSelectedSectionId(savedSectionId);
          setSelectedClassNbr(Number(savedClassNbr));
          setSelectedSemesterId(savedSemesterId ? Number(savedSemesterId) : undefined);

          // Clear the saved values after restoring
          sessionStorage.removeItem("lastSelectedSectionId");
          sessionStorage.removeItem("lastSelectedClassNbr");
          sessionStorage.removeItem("lastSelectedSemesterId");
          return;
        }
      }

      // Default to first section if no saved section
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

  // Sort students when students or sortBy changes
  useEffect(() => {
    if (students.length === 0) {
      setSortedStudents([]);
      return;
    }

    const sorted = [...students].sort((a, b) => {
      if (sortBy === "id") {
        return a.SBU_ID - b.SBU_ID;
      } else {
        return a.name.localeCompare(b.name);
      }
    });

    setSortedStudents(sorted);
  }, [students, sortBy]);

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
  const handleGradeChange = (student: RosterStudent, newGrade: string, currentGrade: string | undefined) => {
    // According to requirements, grades can only be changed if current grade is undefined, null, or "I"
    // After grades are submitted, they cannot be changed (except "I" grades via the replace incomplete feature)
    if (currentGrade && currentGrade !== "I") {
      toast.error("Grades cannot be changed after submission (except Incomplete grades)");
      return;
    }

    // Use studentSemesterEntryId as unique key (always present)
    const uniqueKey = student.studentSemesterEntryId;

    setGradeChanges((prev) => {
      const updated = new Map(prev);
      updated.set(uniqueKey, { student, newGrade });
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
      // Map all grade changes to submission format
      const grades = Array.from(gradeChanges.values()).map(({ student, newGrade }) => ({
        studentSemesterEntryId: student.studentSemesterEntryId,
        newGrade,
      }));

      if (grades.length === 0) {
        toast.error("No grade changes to submit");
        setIsSubmitting(false);
        return;
      }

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

        // Save the current section before refresh to restore it after
        const currentSectionId = selectedSectionId;
        const currentClassNbr = selectedClassNbr;
        const currentSemesterId = selectedSemesterId;

        // Store in sessionStorage to persist across reload
        if (currentSectionId) {
          sessionStorage.setItem("lastSelectedSectionId", currentSectionId);
          sessionStorage.setItem("lastSelectedClassNbr", String(currentClassNbr));
          if (currentSemesterId) {
            sessionStorage.setItem("lastSelectedSemesterId", String(currentSemesterId));
          }
        }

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

  // Open replace incomplete modal (HIDDEN - using dropdown instead, kept for commented code)
  // const handleOpenReplaceIncomplete = (studentName: string, studentSemesterEntryId: string) => {
  //   setReplaceIncompleteModal({
  //     open: true,
  //     studentName,
  //     studentSemesterEntryId,
  //     newGrade: "A",
  //   });
  // };

  // Submit replacement for incomplete grade (HIDDEN - using dropdown instead, kept for commented code)

  // const handleReplaceIncomplete = async () => {
  //   const { studentSemesterEntryId, newGrade } = replaceIncompleteModal;

  //   try {
  //     const response = await apiFetch<{ success: boolean; message: string }>(
  //       `/course-sections/student-semester-entries/${studentSemesterEntryId}/replace-incomplete`,
  //       {
  //         method: "PUT",
  //         body: JSON.stringify({ newGrade }),
  //         headers: { "Content-Type": "application/json" },
  //       },
  //     );

  //     // Type guard to ensure we got JSON response
  //     if (response instanceof Response) {
  //       toast.error("Unexpected response format");
  //       return;
  //     }

  //     // Now TypeScript knows response is the JSON type
  //     const apiResponse = response as { success: boolean; message: string };

  //     if (apiResponse.success) {
  //       toast.success(apiResponse.message || "Incomplete grade replaced");
  //       setReplaceIncompleteModal({ open: false, studentName: "", studentSemesterEntryId: "", newGrade: "A" });
  //       // Refresh roster
  //       window.location.reload();
  //     } else {
  //       toast.error(apiResponse.message || "Failed to replace incomplete");
  //     }
  //   } catch (error) {
  //     console.error("Error replacing incomplete:", error);
  //     toast.error(error instanceof Error ? error.message : "Failed to replace incomplete");
  //   }
  // };

  // Navigate to student profile using SBU_ID (not MongoDB _id)
  // TP: Claude Sonnet 4 - Fixed profile navigation to use SBU_ID instead of MongoDB ObjectId
  const handleViewProfile = (sbuId: number) => {
    navigate(`/user-search/${sbuId}`);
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

  // Apply sorting and filtering to sections
  const sortedAndFilteredSections = sortSections(sections).filter((section) => {
    if (!searchQuery) return true;
    const displayName = formatSectionNameWithTerm(section);
    return displayName.toLowerCase().includes(searchQuery.toLowerCase());
  });

  // TP: Copilot
  return (
    <div className="p-6 text-sm">
      <h1 className="text-2xl font-bold mb-4">{pageTitle}</h1>

      {/* Search and dropdown for class selection */}
      <div className="mb-4 space-y-2">
        <Input
          type="text"
          placeholder="Search classes by name (e.g., CSE 113.R09: Foundations of Computer Science I - Fall 2025)"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full"
        />
        <Select value={selectedSectionId} onValueChange={handleSectionChange}>
          <SelectTrigger>
            <SelectValue placeholder="Select a class" />
          </SelectTrigger>
          <SelectContent>
            {sortedAndFilteredSections.map((section) => {
              const sectionId = String(section.classNumber);
              return (
                <SelectItem key={sectionId} value={sectionId} className="hover:bg-gray-200 cursor-pointer">
                  {formatSectionNameWithTerm(section)}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-3">
          {selectedSection && (
            <SectionDetailsCard section={selectedSection} enrollmentCount={enrollmentCount} students={students} />
          )}
        </div>
        <div className="md:col-span-1 flex items-start">
          <InstructorInfoCard instructor={user} />
        </div>
      </div>

      <div className="mt-6">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center space-x-4">
            <h2 className="text-xl font-bold">Class Roster & Grade Submission</h2>
            {/* Sort dropdown */}
            <Select value={sortBy} onValueChange={(value) => setSortBy(value as "id" | "name")}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Sort by..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="id" className="hover:bg-gray-200 cursor-pointer">
                  Sort by ID
                </SelectItem>
                <SelectItem value="name" className="hover:bg-gray-200 cursor-pointer">
                  Sort by Name
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              className="bg-red-600 hover:bg-red-700 text-white hover:shadow-md hover:scale-[1.01] transition-transform duration-100"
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
                  <TableHead className="w-[200px]">Grade</TableHead>
                  <TableHead className="w-[400px]">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedStudents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-gray-500 italic">
                      No students enrolled
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedStudents.map((student) => {
                    // Determine if grade is submitted (not null/undefined and not empty)
                    const hasSubmittedGrade = student.gradeSymbol && student.gradeSymbol.trim() !== "";
                    const isIncomplete = student.gradeSymbol === "I";
                    const canEditGrade = !hasSubmittedGrade || isIncomplete;

                    return (
                      <TableRow key={student._id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{student.name}</div>
                            <div className="text-xs text-gray-500">{student.email}</div>
                          </div>
                        </TableCell>
                        <TableCell>{student.SBU_ID}</TableCell>
                        <TableCell className="w-[200px]">
                          {canEditGrade ? (
                            <Select
                              value={
                                gradeChanges.get(student.studentSemesterEntryId)?.newGrade || student.gradeSymbol || ""
                              }
                              onValueChange={(value) => handleGradeChange(student, value, student.gradeSymbol)}
                            >
                              <SelectTrigger className="w-[140px]">
                                <SelectValue placeholder="Select Grade" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="A" className="hover:bg-gray-200 cursor-pointer">
                                  A
                                </SelectItem>
                                <SelectItem value="A-" className="hover:bg-gray-200 cursor-pointer">
                                  A-
                                </SelectItem>
                                <SelectItem value="B+" className="hover:bg-gray-200 cursor-pointer">
                                  B+
                                </SelectItem>
                                <SelectItem value="B" className="hover:bg-gray-200 cursor-pointer">
                                  B
                                </SelectItem>
                                <SelectItem value="B-" className="hover:bg-gray-200 cursor-pointer">
                                  B-
                                </SelectItem>
                                <SelectItem value="C+" className="hover:bg-gray-200 cursor-pointer">
                                  C+
                                </SelectItem>
                                <SelectItem value="C" className="hover:bg-gray-200 cursor-pointer">
                                  C
                                </SelectItem>
                                <SelectItem value="C-" className="hover:bg-gray-200 cursor-pointer">
                                  C-
                                </SelectItem>
                                <SelectItem value="D+" className="hover:bg-gray-200 cursor-pointer">
                                  D+
                                </SelectItem>
                                <SelectItem value="D" className="hover:bg-gray-200 cursor-pointer">
                                  D
                                </SelectItem>
                                <SelectItem value="F" className="hover:bg-gray-200 cursor-pointer">
                                  F
                                </SelectItem>
                                <SelectItem value="I" className="hover:bg-gray-200 cursor-pointer">
                                  I
                                </SelectItem>
                                <SelectItem value="NC" className="hover:bg-gray-200 cursor-pointer">
                                  NC
                                </SelectItem>
                                <SelectItem value="NR" className="hover:bg-gray-200 cursor-pointer">
                                  NR
                                </SelectItem>
                                <SelectItem value="P" className="hover:bg-gray-200 cursor-pointer">
                                  P
                                </SelectItem>
                                <SelectItem value="R" className="hover:bg-gray-200 cursor-pointer">
                                  R
                                </SelectItem>
                                <SelectItem value="S" className="hover:bg-gray-200 cursor-pointer">
                                  S
                                </SelectItem>
                                <SelectItem value="U" className="hover:bg-gray-200 cursor-pointer">
                                  U
                                </SelectItem>
                                <SelectItem value="W" className="hover:bg-gray-200 cursor-pointer">
                                  W
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <div className="w-[140px] px-3 py-2 border rounded-md bg-gray-100 text-gray-700 font-semibold">
                              {student.gradeSymbol}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="w-[400px]">
                          <div className="flex space-x-2">
                            <Button
                              variant="outline"
                              className="border border-indigo-900 bg-indigo-100 text-indigo-950 hover:bg-indigo-700 hover:text-white transition duration-100 hover:shadow-md"
                              size="sm"
                              onClick={() => handleViewProfile(student.SBU_ID)}
                            >
                              VIEW PROFILE
                            </Button>
                            {/* HIDDEN: REPLACE I GRADE button - now using dropdown directly */}
                            {/* {isIncomplete && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="hover:shadow-md hover:bg-gray-100 hover: transition-transform duration-150"
                                onClick={() => handleOpenReplaceIncomplete(student.name, student.studentSemesterEntryId)}
                              >
                                REPLACE I GRADE
                              </Button>
                            )} */}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* HIDDEN: Replace Incomplete Modal - now using dropdown directly */}
      {/* <Dialog
        open={replaceIncompleteModal.open}
        onOpenChange={(open) => setReplaceIncompleteModal((prev) => ({ ...prev, open }))}
      >
        <DialogContent className="bg-white">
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
              className="hover:shadow-md hover:bg-gray-100 hover: transition-transform duration-100"
              onClick={() =>
                setReplaceIncompleteModal({ open: false, studentName: "", studentSemesterEntryId: "", newGrade: "A" })
              }
            >
              Cancel
            </Button>
            <Button
              variant="outline"
              className="hover:shadow-md hover:bg-gray-100 hover: transition-transform duration-100"
              onClick={handleReplaceIncomplete}
            >
              Replace Grade
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog> */}
    </div>
  );
};

/**
 * Component showing course section details like schedule, enrollment, etc.
 */
function SectionDetailsCard({
  section,
  enrollmentCount,
  students,
}: {
  section: ApiCourseSectionRoster;
  enrollmentCount: number;
  students: RosterStudent[];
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
          {/* TP: Claude Sonnet 4 - Count students with no grade or Incomplete grade as not submitted */}
          <p className="text-red-600">
            {students.filter((s) => !s.gradeSymbol || s.gradeSymbol === "I").length}/{enrollmentCount || 0}
          </p>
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
