import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { toast } from "sonner";
import type { ApiCourseSectionRoster, ApiCourseSectionCatalog } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";
import { apiFetch } from "@/lib/utils";
import { useAutoApiResource } from "@/hooks/api";

// ============================================================================
// Types
// ============================================================================

interface SemesterOption {
  semesterId?: number;
  displayName?: string;
  term?: string;
  year?: number;
}

interface RosterStudent {
  _id: string;
  SBU_ID: number;
  name: string;
  email: string;
  gradeSymbol?: string;
  gradeEntryId?: string; // Optional - students without grades won't have a gradeEntry yet
  studentSemesterEntryId: string; // Always present - the enrollment record
}

/**
 * Format section display name with term: "CSE 416.01: Software Engineering - Fall 2025"
 */
function formatSectionNameWithTerm(section: ApiCourseSectionRoster): string {
  const dept = section.course.department;
  const num = section.course.number;
  const code = section.section.code;
  const name = section.course.name;
  const sem = section.semester as SemesterOption;
  const semesterId = sem.semesterId;
  const displayName =
    sem.displayName ??
    (sem.term && sem.year ? `${capitalizeFirst(sem.term)} ${sem.year}` : semesterId ? String(semesterId) : "");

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
  return `${baseName} - ${displayName || semesterId}`;
}

function capitalizeFirst(str: string | undefined): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

const RegistrarRosterPage = () => {
  const navigate = useNavigate();
  // Search state
  const [department, setDepartment] = useState("");
  const [courseNumber, setCourseNumber] = useState("");
  const [sectionNumber, setSectionNumber] = useState("");
  const [classNbr, setClassNbr] = useState("");
  const [semesterId, setSemesterId] = useState("");

  // Fetch semesters using existing hook
  const {
    data: semestersResponse,
    loading: loadingSemesters,
    error: semestersError,
  } = useAutoApiResource<ApiResponse<SemesterOption>>("/semesters");

  const semesters: SemesterOption[] =
    semestersResponse &&
    semestersResponse.success &&
    semestersResponse.type === "simple" &&
    Array.isArray(semestersResponse.data)
      ? semestersResponse.data.map((s: SemesterOption) => ({
          semesterId: s.semesterId,
          displayName: s.term && s.year ? `${capitalizeFirst(s.term)} ${s.year}` : String(s.semesterId),
          term: s.term,
          year: s.year,
        }))
      : [];

  // Results state - Using roster type for full section details
  const [sections, setSections] = useState<ApiCourseSectionRoster[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Expanded sections state
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());

  // Rosters state (keyed by section ID)
  const [rosters, setRosters] = useState<Record<string, RosterStudent[]>>({});
  const [loadingRosters, setLoadingRosters] = useState<Set<string>>(new Set());

  // Sorting state for rosters
  const [rosterSortBy, setRosterSortBy] = useState<Record<string, "id" | "name">>({});
  const [sortedRosters, setSortedRosters] = useState<Record<string, RosterStudent[]>>({});

  // Capacity editing modal state
  const [capacityModal, setCapacityModal] = useState<{
    open: boolean;
    sectionId: string;
    classNbr: number;
    currentCapacity: number;
    newCapacity: string;
  }>({
    open: false,
    sectionId: "",
    classNbr: 0,
    currentCapacity: 0,
    newCapacity: "",
  });

  // Navigate to student profile using SBU_ID
  // TP: Claude Sonnet 4 - Added view profile navigation for registrar roster
  const handleViewProfile = (sbuId: number) => {
    navigate(`/profile/${sbuId}`);
  };

  // Sort rosters when rosters or sort preferences change
  useEffect(() => {
    const newSortedRosters: Record<string, RosterStudent[]> = {};

    Object.entries(rosters).forEach(([sectionId, students]) => {
      if (students.length === 0) {
        newSortedRosters[sectionId] = [];
        return;
      }

      const sortBy = rosterSortBy[sectionId] || "id";
      const sorted = [...students].sort((a, b) => {
        if (sortBy === "id") {
          return a.SBU_ID - b.SBU_ID;
        } else {
          return a.name.localeCompare(b.name);
        }
      });

      newSortedRosters[sectionId] = sorted;
    });

    setSortedRosters(newSortedRosters);
  }, [rosters, rosterSortBy]);

  // Handle sort change for a specific section
  const handleSortChange = (sectionId: string, sortBy: "id" | "name") => {
    setRosterSortBy((prev) => ({
      ...prev,
      [sectionId]: sortBy,
    }));
  };

  // Show error toast if semesters fail to load
  useEffect(() => {
    if (semestersError && semesters.length === 0) {
      toast.error("Failed to load semester options");
    }
  }, [semestersError, semesters.length]);

  // Handle search
  const handleSearch = async () => {
    setIsSearching(true);
    setSearchError(null);
    setHasSearched(true);

    try {
      const params = new URLSearchParams();

      if (classNbr.trim()) {
        params.set("classNumber", classNbr.trim());
      } else {
        if (department.trim()) params.set("course.department", department.trim().toUpperCase());
        if (courseNumber.trim()) params.set("course.number", courseNumber.trim());
        if (sectionNumber.trim()) params.set("sectionNumber", sectionNumber.trim());
      }

      if (semesterId.trim()) params.set("semesterId", semesterId.trim());

      // Request all results (set high page size since roster search should show all matches)
      params.set("pageSize", "1000");

      const response = await apiFetch<ApiResponse<ApiCourseSectionCatalog[]>>(`/course-sections?${params.toString()}`);

      // Handle paginated response
      let catalogSections: ApiCourseSectionCatalog[] = [];

      if (response && typeof response === "object" && "type" in response) {
        const apiResponse = response as ApiResponse<ApiCourseSectionCatalog[]>;
        if (apiResponse.type === "paginated" && apiResponse.success && Array.isArray(apiResponse.data)) {
          catalogSections = apiResponse.data.flat();
        } else if (apiResponse.type === "simple" && apiResponse.success) {
          // Handle simple response (shouldn't happen for this endpoint, but just in case)
          catalogSections = Array.isArray(apiResponse.data) ? apiResponse.data : [apiResponse.data];
        } else {
          setSearchError(apiResponse.message || "Failed to search sections");
          setSections([]);
          return;
        }
      } else {
        setSearchError("Unexpected response format");
        setSections([]);
        return;
      }

      // Now fetch full roster details using batch endpoint
      if (catalogSections.length > 0) {
        const classNumbers = catalogSections.map((s) => s.classNumber).join(",");
        const batchResponse = await apiFetch<ApiResponse<ApiCourseSectionRoster>>(
          `/course-sections/batch?classNumbers=${classNumbers}`,
        );

        if (batchResponse && typeof batchResponse === "object" && "success" in batchResponse) {
          if (batchResponse.success && batchResponse.type === "simple" && Array.isArray(batchResponse.data)) {
            const sectionsData = batchResponse.data as ApiCourseSectionRoster[];
            setSections(sectionsData);
          } else {
            setSearchError("Failed to fetch section details");
            setSections([]);
          }
        } else {
          setSearchError("Unexpected batch response format");
          setSections([]);
        }
      } else {
        setSections([]);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Failed to search sections");
      setSections([]);
    } finally {
      setIsSearching(false);
    }
  };

  // Toggle section expansion
  const toggleSection = async (sectionId: string, classNbr: number) => {
    const isExpanded = expandedSections.has(sectionId);

    if (isExpanded) {
      const newExpanded = new Set(expandedSections);
      newExpanded.delete(sectionId);
      setExpandedSections(newExpanded);
    } else {
      const newExpanded = new Set(expandedSections);
      newExpanded.add(sectionId);
      setExpandedSections(newExpanded);

      if (!rosters[sectionId]) {
        await fetchRoster(sectionId, classNbr);
      }
    }
  };

  // Fetch roster for a section
  const fetchRoster = async (sectionId: string, classNbr: number) => {
    const newLoading = new Set(loadingRosters);
    newLoading.add(sectionId);
    setLoadingRosters(newLoading);

    try {
      const response = await apiFetch<ApiResponse<RosterStudent>>(`/course-sections/roster/${classNbr}`);

      if (response && typeof response === "object" && "type" in response && "success" in response) {
        if (response.success && response.type === "simple" && Array.isArray(response.data)) {
          const rosterData = response.data as RosterStudent[];
          setRosters(
            (prev) =>
              ({
                ...prev,
                [sectionId]: rosterData,
              }) as Record<string, RosterStudent[]>,
          );
        } else {
          toast.error(response.message || "Failed to fetch roster");
        }
      } else {
        toast.error("Unexpected response format");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to fetch roster");
    } finally {
      const newLoading = new Set(loadingRosters);
      newLoading.delete(sectionId);
      setLoadingRosters(newLoading);
    }
  };

  // Open capacity edit modal
  const handleOpenCapacityModal = (section: ApiCourseSectionRoster) => {
    setCapacityModal({
      open: true,
      sectionId: String(section.classNumber),
      classNbr: section.classNumber,
      currentCapacity: section.enrollment.capacity || 0,
      newCapacity: String(section.enrollment.capacity || 0),
    });
  };

  // Save capacity change
  const handleSaveCapacity = async () => {
    const newCapacity = parseInt(capacityModal.newCapacity);

    if (isNaN(newCapacity) || newCapacity < 0) {
      toast.error("Please enter a valid capacity (non-negative integer)");
      return;
    }

    try {
      const response = await apiFetch<{ success: boolean; message: string }>(
        `/course-sections/${capacityModal.classNbr}/capacity`,
        {
          method: "PUT",
          body: JSON.stringify({ capacity: newCapacity }),
          headers: { "Content-Type": "application/json" },
        },
      );

      if (response instanceof Response) {
        toast.error("Unexpected response format");
        return;
      }

      const apiResponse = response as { success: boolean; message: string };

      if (apiResponse.success) {
        toast.success(apiResponse.message || "Capacity updated successfully");
        setCapacityModal({ open: false, sectionId: "", classNbr: 0, currentCapacity: 0, newCapacity: "" });
        handleSearch();
      } else {
        toast.error(apiResponse.message || "Failed to update capacity");
      }
    } catch (error) {
      console.error("Error updating capacity:", error);
      toast.error(error instanceof Error ? error.message : "Failed to update capacity");
    }
  };

  return (
    <div className="text-sm">
      {/* Search Form */}
      <div className="border rounded-lg p-4 bg-gray-50 mb-6">
        <h2 className="text-lg font-bold mb-4">Search for Rosters</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Search by Class Number (5 digits)</label>
            <Input placeholder="e.g., 12345" value={classNbr} onChange={(e) => setClassNbr(e.target.value)} />
          </div>

          <div className="flex items-center gap-4">
            <div className="flex-1 border-t"></div>
            <span className="text-xs text-gray-500">OR</span>
            <div className="flex-1 border-t"></div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Search by Department + Course Number + Section</label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <Input
                placeholder="Dept (e.g., CSE)"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
              <Input
                placeholder="Course # (e.g., 416)"
                value={courseNumber}
                onChange={(e) => setCourseNumber(e.target.value)}
              />
              <Input
                placeholder="Section (e.g., 01, R01)"
                value={sectionNumber}
                onChange={(e) => setSectionNumber(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Semester *</label>
            <Select value={semesterId} onValueChange={setSemesterId} disabled={loadingSemesters}>
              <SelectTrigger>
                <SelectValue placeholder={loadingSemesters ? "Loading semesters..." : "Select semester"} />
              </SelectTrigger>
              <SelectContent>
                {semesters.map((semester: SemesterOption) => (
                  <SelectItem
                    key={semester.semesterId}
                    value={String(semester.semesterId)}
                    className="hover:bg-gray-200 cursor-pointer"
                  >
                    {semester.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            onClick={handleSearch}
            disabled={isSearching || !semesterId}
            className="w-full bg-red-600 hover:bg-red-700 text-white"
          >
            <Search className="mr-2 h-4 w-4" />
            {isSearching ? "Searching..." : "Search"}
          </Button>
        </div>

        {searchError && (
          <div className="mt-4 border border-red-500 bg-red-50 rounded-lg p-3">
            <p className="text-red-800">{searchError}</p>
          </div>
        )}
      </div>

      {/* Results */}
      {hasSearched && (
        <div className="space-y-4">
          {sections.length === 0 ? (
            <div className="border border-yellow-500 bg-yellow-50 rounded-lg p-4">
              <p className="text-yellow-800">No sections found matching your search criteria.</p>
            </div>
          ) : (
            <>
              <p className="text-sm text-gray-600">Found {sections.length} section(s)</p>
              {sections.map((section) => {
                const sectionId = String(section.classNumber);
                const isExpanded = expandedSections.has(sectionId);
                const roster = rosters[sectionId] || [];
                const isLoadingRoster = loadingRosters.has(sectionId);

                return (
                  <div key={sectionId} className="border rounded-lg">
                    {/* Section Header - Clickable to expand/collapse */}
                    <button
                      onClick={() => toggleSection(sectionId, section.classNumber)}
                      className="w-full flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex-1 text-left">
                        <h3 className="font-bold">{formatSectionNameWithTerm(section)}</h3>
                        <p className="text-sm text-gray-600">Class #: {section.classNumber}</p>
                      </div>
                      {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                    </button>

                    {/* Section Content - Only render when expanded */}
                    {isExpanded && (
                      <div className="p-4 border-t bg-white">
                        <SectionDetailsCard section={section} enrollmentCount={roster.length} />

                        <div className="mt-4 mb-4">
                          <Button
                            variant="outline"
                            onClick={() => handleOpenCapacityModal(section)}
                            className="border-blue-600 text-blue-600 hover:bg-blue-50"
                          >
                            Edit Class Capacity
                          </Button>
                        </div>

                        <h3 className="text-lg font-bold mb-2 mt-4">Class Roster</h3>
                        {isLoadingRoster ? (
                          <div className="p-4 text-center text-gray-500">Loading roster...</div>
                        ) : (
                          <div>
                            {/* Sort dropdown */}
                            <div className="mb-3 flex items-center space-x-2">
                              <label className="text-sm font-medium">Sort by:</label>
                              <Select
                                value={rosterSortBy[sectionId] || "id"}
                                onValueChange={(value) => handleSortChange(sectionId, value as "id" | "name")}
                              >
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

                            <div className="border rounded-lg">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Student</TableHead>
                                    <TableHead>ID</TableHead>
                                    <TableHead className="w-[120px]">Grade</TableHead>
                                    <TableHead>Actions</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {roster.length === 0 ? (
                                    <TableRow>
                                      <TableCell colSpan={4} className="text-center text-gray-500 italic">
                                        No students enrolled
                                      </TableCell>
                                    </TableRow>
                                  ) : (
                                    (sortedRosters[sectionId] || roster).map((student) => (
                                      <TableRow key={student._id}>
                                        <TableCell>
                                          <div>
                                            <div className="font-medium">{student.name}</div>
                                            <div className="text-xs text-gray-500">{student.email}</div>
                                          </div>
                                        </TableCell>
                                        <TableCell>{student.SBU_ID}</TableCell>
                                        <TableCell className="w-[120px]">
                                          <div className="px-3 py-1 text-center border rounded-md bg-gray-50 text-gray-700">
                                            {student.gradeSymbol || "-"}
                                          </div>
                                        </TableCell>
                                        <TableCell>
                                          <Button
                                            variant="outline"
                                            className="border border-indigo-900 bg-indigo-100 text-indigo-950 hover:bg-indigo-700 hover:text-white transition duration-100 hover:shadow-md"
                                            size="sm"
                                            onClick={() => handleViewProfile(student.SBU_ID)}
                                          >
                                            VIEW PROFILE
                                          </Button>
                                        </TableCell>
                                      </TableRow>
                                    ))
                                  )}
                                </TableBody>
                              </Table>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}

      {/* Capacity Edit Modal */}
      <Dialog open={capacityModal.open} onOpenChange={(open) => setCapacityModal((prev) => ({ ...prev, open }))}>
        <DialogContent className="bg-white">
          <DialogHeader>
            <DialogTitle>Edit Class Capacity</DialogTitle>
            <DialogDescription>
              Enter the new capacity for this class. Current capacity: {capacityModal.currentCapacity}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <label className="block text-sm font-medium mb-2">New Capacity</label>
            <Input
              type="number"
              min="0"
              value={capacityModal.newCapacity}
              onChange={(e) => setCapacityModal((prev) => ({ ...prev, newCapacity: e.target.value }))}
              placeholder="Enter capacity"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setCapacityModal({ open: false, sectionId: "", classNbr: 0, currentCapacity: 0, newCapacity: "" })
              }
            >
              Cancel
            </Button>
            <Button onClick={handleSaveCapacity} className="bg-blue-600 hover:bg-blue-700 text-white">
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

/**
 * Component showing course section details (without "Not Submitted Grade" field for registrar)
 */
function SectionDetailsCard({
  section,
  enrollmentCount,
}: {
  section: ApiCourseSectionRoster;
  enrollmentCount: number;
}) {
  const dayAbbreviations: Record<string, string> = {
    MONDAY: "M",
    TUESDAY: "Tu",
    WEDNESDAY: "W",
    THURSDAY: "Th",
    FRIDAY: "F",
    SATURDAY: "Sa",
    SUNDAY: "Su",
  };

  // Roster type has meeting.times[] array
  const firstMeeting = section.meeting.times?.[0];
  const weekdays = firstMeeting?.days || [];
  const timeStart = firstMeeting?.startTime;
  const timeEnd = firstMeeting?.endTime;
  const locationBuilding = section.meeting.location.building || "";
  const locationRoom = section.meeting.location.room || "";

  const daysStr = weekdays.length > 0 ? weekdays.map((day) => dayAbbreviations[day] || day).join("") : "";

  const formatTime = (date: Date | undefined) => {
    if (!date) return null;
    const d = new Date(date);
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

  const locationStr = locationBuilding || locationRoom ? `${locationBuilding} ${locationRoom}`.trim() : "-";

  const credits = section.course.credits;
  const instructionMode = section.meeting.mode;
  const capacity = section.enrollment.capacity;
  const sem = section.semester as SemesterOption;
  const semesterId = sem.semesterId;
  const displayName =
    sem.displayName ??
    (sem.term && sem.year ? `${capitalizeFirst(sem.term)} ${sem.year}` : semesterId ? String(semesterId) : "");
  const sectionType = section.section.type;
  const classNumber = section.classNumber;
  const instructors = section.section.instructors || [];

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
          <p>{displayName || "N/A"}</p>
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
          <p className="font-bold">Instructor(s)</p>
          <p>{instructors.length > 0 ? instructors.join(", ") : "N/A"}</p>
        </div>
      </div>
    </div>
  );
}

export default RegistrarRosterPage;
