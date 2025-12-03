import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Calendar, CheckCircle, Clock, ArrowDown, Search, Plus } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/utils";
import type { ApiResponse } from "@shared/apiResponse";
import { GPNCModal } from "@/components/GPNCModal";
import { isGPNCAllowed } from "@/lib/gpnc-courses";
import { useAuth } from "@/contexts/AuthContext";

// ============================================================================
// Types
// ============================================================================

interface SemesterOption {
  semesterId: number;
  term: string;
  year: number;
}

interface RegistrationSummary {
  enrolled: CourseEnrollment[];
  waitlisted: CourseEnrollment[];
  dropped: CourseEnrollment[];
  semester: {
    _id: string;
    semesterId: number;
    courses: string[];
  };
}

interface CourseEnrollment {
  _id: string;
  courseSection: {
    _id: string;
    classNumber: number;
    sectionNumber: string;
    type: string;
    course: {
      department: string;
      number: number;
      name: string;
      credits: number;
    };
    instructors: Array<{ _id: string; name: string }>;
    meetingTimes: Array<{
      timeStart: Date;
      timeEnd: Date;
      weekdays: string[];
      location?: { building: string; room: string };
    }>;
    capacity: number;
  };
  status: string;
  waitlistPosition?: number;
  attemptedCredits: number;
  GPNC?: string | null;
}

interface RegistrationWindow {
  start: Date;
  end: Date;
}

// ============================================================================
// Helper Functions
// ============================================================================

function capitalizeFirst(str: string | undefined): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function formatTime(date: Date | string | undefined): string | null {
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
}

function formatSchedule(meetingTimes: CourseEnrollment["courseSection"]["meetingTimes"]): {
  timeStr: string;
  locationStr: string;
} {
  if (!meetingTimes || meetingTimes.length === 0) {
    return { timeStr: "TBA", locationStr: "TBA" };
  }

  const dayAbbreviations: Record<string, string> = {
    MONDAY: "Mo",
    TUESDAY: "Tu",
    WEDNESDAY: "We",
    THURSDAY: "Th",
    FRIDAY: "Fr",
    SATURDAY: "Sa",
    SUNDAY: "Su",
  };

  // Handle multiple meeting times - join them with semicolons
  const timeStrings: string[] = [];
  const locationStrings: string[] = [];

  for (const meeting of meetingTimes) {
    const weekdays = meeting.weekdays || [];
    const timeStart = formatTime(meeting.timeStart);
    const timeEnd = formatTime(meeting.timeEnd);
    const location = meeting.location;

    const daysStr = weekdays.length > 0 ? weekdays.map((day) => dayAbbreviations[day] || day).join("") : "";

    let timeStr = "";
    if (daysStr && timeStart && timeEnd) {
      timeStr = `${daysStr} ${timeStart} – ${timeEnd}`;
    } else if (daysStr) {
      timeStr = daysStr;
    } else if (timeStart && timeEnd) {
      timeStr = `${timeStart} – ${timeEnd}`;
    } else {
      timeStr = "TBA";
    }

    // Handle location display
    // Note: Online classes have no location in the database (location is undefined)
    // because "ONLINE" locations are not created as Location documents
    let locationStr = "TBA";
    if (location && location.building && location.room) {
      // Has a real location
      locationStr = `${location.building} ${location.room}`.trim();
    } else if (!location && weekdays.length === 0) {
      // No location and no weekdays = online asynchronous
      locationStr = "Online";
    } else if (!location && (timeStart || timeEnd)) {
      // No location but has time = online synchronous
      locationStr = "Online";
    }

    timeStrings.push(timeStr);
    locationStrings.push(locationStr);
  }

  return {
    timeStr: timeStrings.join("; "),
    locationStr: locationStrings.join("; "),
  };
}

function formatSectionNumber(sectionNumber: string, type: string): string {
  const prefixMap: Record<string, string> = {
    LEC: "",
    LAB: "L",
    REC: "R",
    SEM: "S",
    TUT: "T",
  };
  const prefix = prefixMap[type] || "";
  const rawCode = String(sectionNumber);
  const hasPrefixAlready = prefix && rawCode.toUpperCase().startsWith(prefix.toUpperCase());
  return hasPrefixAlready ? rawCode : `${prefix}${rawCode}`;
}

function formatInstructors(instructors?: Array<{ _id: string; name: string }>): string {
  if (!instructors || instructors.length === 0) {
    return "Staff";
  }
  // Join multiple instructors with commas
  return instructors.map((inst) => inst.name).join(", ");
}

// ============================================================================
// Main Component
// ============================================================================

const CourseRegistrationPage = () => {
  const { user } = useAuth();
  const [selectedSemester, setSelectedSemester] = useState<string>("");
  const [semesters, setSemesters] = useState<SemesterOption[]>([]);
  const [loadingSemesters, setLoadingSemesters] = useState(true);
  const [registrationSummary, setRegistrationSummary] = useState<RegistrationSummary | null>(null);
  const [registrationWindow, setRegistrationWindow] = useState<RegistrationWindow | null>(null);
  const [loading, setLoading] = useState(false);
  const [dropping, setDropping] = useState<Set<number>>(new Set());

  // GPNC functionality
  const [gpncModalOpen, setGpncModalOpen] = useState(false);
  const [selectedEntryForGPNC, setSelectedEntryForGPNC] = useState<CourseEnrollment | null>(null);
  const [isGPNCDeadlinePassed, setIsGPNCDeadlinePassed] = useState(false);
  const [, setSemesterDetails] = useState<{ GPNCSelectionEnd: Date } | null>(null);

  // Search/Add functionality
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    Array<{
      classNumber: number;
      course: { department: string; number: number; name: string; credits: number };
      section: { code: string; type: string };
      enrollment: { status: string };
    }>
  >([]);
  const [isSearching, setIsSearching] = useState(false);
  const [enrolling, setEnrolling] = useState<Set<number>>(new Set());

  // Fetch available semesters
  useEffect(() => {
    const fetchSemesters = async () => {
      try {
        const response = await apiFetch<ApiResponse<SemesterOption>>("/semesters");
        if (
          response &&
          "success" in response &&
          response.success &&
          response.type === "simple" &&
          Array.isArray(response.data)
        ) {
          setSemesters(response.data);
          // Auto-select first semester (usually current or next)
          if (response.data.length > 0) {
            setSelectedSemester(String(response.data[0].semesterId));
          }
        }
      } catch (err) {
        toast.error("Failed to load semesters");
        console.error(err);
      } finally {
        setLoadingSemesters(false);
      }
    };

    fetchSemesters();
  }, []);

  // Fetch registration summary when semester changes or user changes (role switch)
  useEffect(() => {
    if (selectedSemester && user) {
      fetchRegistrationSummary();
      fetchRegistrationWindow();
    }
  }, [selectedSemester, user]);

  const fetchRegistrationSummary = async () => {
    if (!selectedSemester) return;

    setLoading(true);
    try {
      const response = await apiFetch<ApiResponse<RegistrationSummary>>(
        `/registration/summary?semesterId=${selectedSemester}`,
      );

      if (response && "success" in response && response.success && response.type === "simple") {
        setRegistrationSummary(response.data);
      } else if (response && "message" in response) {
        toast.error(response.message || "Failed to load registration summary");
      } else {
        toast.error("Failed to load registration summary");
      }
    } catch (err) {
      toast.error("Failed to load registration summary");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRegistrationWindow = async () => {
    if (!selectedSemester) return;

    try {
      const response = await apiFetch<ApiResponse<RegistrationWindow>>(
        `/registration/window?semesterId=${selectedSemester}`,
      );

      if (response && "success" in response && response.success && response.type === "simple") {
        setRegistrationWindow(response.data);
      }

      // Fetch semester details for GPNC deadline
      const semesterResponse = await apiFetch<
        ApiResponse<{ semesterId: number; GPNCSelectionEnd: string; [key: string]: unknown }>
      >(`/semesters/${selectedSemester}`);

      if (semesterResponse && "success" in semesterResponse && semesterResponse.success) {
        const semesterData = semesterResponse.data;
        if (semesterData && !Array.isArray(semesterData) && "GPNCSelectionEnd" in semesterData) {
          const deadlineStr = semesterData.GPNCSelectionEnd as string;
          setSemesterDetails({ GPNCSelectionEnd: new Date(deadlineStr) });

          // Fetch system date from backend (respects manual date override)
          const dateResponse = await apiFetch<{ mode: string; currentDate: string }>("/date/settings");
          const currentDate =
            dateResponse && typeof dateResponse === "object" && "currentDate" in dateResponse
              ? new Date(dateResponse.currentDate)
              : new Date(); // Fallback to client date if API fails

          const deadline = new Date(deadlineStr);
          const isPassed = currentDate > deadline;

          console.log("[GPNC Deadline Check]");
          console.log("  Current Date (system):", currentDate.toISOString());
          console.log(
            "  Date Mode:",
            dateResponse && typeof dateResponse === "object" && "mode" in dateResponse ? dateResponse.mode : "unknown",
          );
          console.log("  Deadline (from DB):", deadline.toISOString());
          console.log("  Deadline Passed?:", isPassed);

          setIsGPNCDeadlinePassed(isPassed);
        }
      }
    } catch (err) {
      console.error("Failed to load registration window:", err);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim() || !selectedSemester) {
      toast.error("Please enter a search term and select a semester");
      return;
    }

    setIsSearching(true);
    try {
      // Search by class number or department+course number
      const params = new URLSearchParams();
      params.set("semesterId", selectedSemester);
      params.set("pageSize", "50");

      // If query is all digits, search by class number
      if (/^\d+$/.test(searchQuery.trim())) {
        params.set("classNumber", searchQuery.trim());
      } else {
        // Otherwise search by department or department+number (e.g., "CSE" or "CSE 416")
        const parts = searchQuery.trim().toUpperCase().split(/\s+/);
        params.set("course.department", parts[0]);
        if (parts[1]) {
          params.set("course.number", parts[1]);
        }
      }

      const response = await apiFetch<ApiResponse<unknown>>(`/course-sections?${params.toString()}`);

      if (response && "success" in response && response.success && response.type === "paginated" && response.data) {
        // Backend returns paginated response with data: T[]
        const items = Array.isArray(response.data) ? response.data : [];
        setSearchResults(items as unknown as typeof searchResults);
        if (items.length === 0) {
          toast.info("No classes found. Try a different search term.");
        }
      } else {
        setSearchResults([]);
        toast.info("No classes found");
      }
    } catch (err) {
      toast.error("Failed to search classes");
      console.error(err);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleEnroll = async (classNumber: number) => {
    setEnrolling((prev) => new Set(prev).add(classNumber));

    try {
      const response = await apiFetch<ApiResponse<{ status: string; waitlistPosition?: number }>>(
        "/registration/enroll",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ classNumber }),
        },
      );

      if (response && "success" in response && response.success) {
        const message = "message" in response ? response.message : "Successfully enrolled";
        toast.success(message || "Successfully enrolled");
        await fetchRegistrationSummary();
        setSearchResults([]); // Clear search after enrolling
        setSearchQuery("");
      } else if (response && "message" in response) {
        toast.error(response.message || "Failed to enroll");
      } else {
        toast.error("Failed to enroll");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to enroll");
    } finally {
      setEnrolling((prev) => {
        const next = new Set(prev);
        next.delete(classNumber);
        return next;
      });
    }
  };

  const handleDrop = async (classNumber: number) => {
    setDropping((prev) => new Set(prev).add(classNumber));

    try {
      const response = await apiFetch<ApiResponse<{ entry: CourseEnrollment }>>("/registration/drop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classNumber }),
      });

      if (response && "success" in response && response.success) {
        toast.success("message" in response ? response.message || "Successfully dropped" : "Successfully dropped");
        await fetchRegistrationSummary();
      } else if (response && "message" in response) {
        toast.error(response.message || "Failed to drop course");
      } else {
        toast.error("Failed to drop course");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to drop course");
    } finally {
      setDropping((prev) => {
        const next = new Set(prev);
        next.delete(classNumber);
        return next;
      });
    }
  };

  const openGPNCModal = (entry: CourseEnrollment) => {
    setSelectedEntryForGPNC(entry);
    setGpncModalOpen(true);
  };

  const handleGPNCSubmit = async (thresholdGrade: string | null) => {
    if (!selectedEntryForGPNC) return;

    try {
      const response = await apiFetch<ApiResponse<unknown>>("/registration/gpnc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryId: selectedEntryForGPNC._id,
          thresholdGrade,
        }),
      });

      if (response && "success" in response && response.success) {
        toast.success(thresholdGrade ? "GPNC option selected successfully" : "GPNC option removed");
        fetchRegistrationSummary(); // Refresh enrollment data
        fetchRegistrationWindow(); // Refresh deadline status
      } else if (response && "message" in response) {
        toast.error(response.message || "Failed to select GPNC");
        throw new Error(response.message);
      } else {
        toast.error("Failed to select GPNC");
        throw new Error("Failed to select GPNC");
      }
    } catch (error) {
      throw error;
    }
  };

  const enrolled = registrationSummary?.enrolled || [];
  const waitlisted = registrationSummary?.waitlisted || [];
  const dropped = registrationSummary?.dropped || [];

  const enrolledCount = enrolled.length;
  const waitlistedCount = waitlisted.length;
  const enrolledCredits = enrolled.reduce((sum, e) => sum + (e.attemptedCredits || 0), 0);

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <h1 className="text-2xl font-bold mb-6">Course Registration</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Left Card: Select Term + Summary */}
        <div className="bg-white rounded-lg shadow p-6 border border-gray-200">
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">Select Term</label>
            <Select value={selectedSemester} onValueChange={setSelectedSemester} disabled={loadingSemesters}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={loadingSemesters ? "Loading semesters..." : "Select semester"} />
              </SelectTrigger>
              <SelectContent>
                {semesters.map((semester) => (
                  <SelectItem
                    key={semester.semesterId}
                    value={String(semester.semesterId)}
                    className="hover:bg-gray-200 cursor-pointer"
                  >
                    {capitalizeFirst(semester.term)} {semester.year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Summary Metrics */}
          {selectedSemester && (
            <div className="grid grid-cols-3 gap-4 mt-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600">{enrolledCount}</div>
                <div className="text-xs text-gray-600 mt-1">Class Enrolled</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-red-600">{waitlistedCount}</div>
                <div className="text-xs text-gray-600 mt-1">Waitlisted</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-black">{enrolledCredits}</div>
                <div className="text-xs text-gray-600 mt-1">Credits Enrolled</div>
              </div>
            </div>
          )}

          {/* Calendar Button */}
          <div className="mt-6 flex justify-end">
            <Button className="bg-red-600 hover:bg-red-700 text-white" disabled>
              <Calendar className="mr-2 h-4 w-4" />
              CALENDAR VIEW
            </Button>
            {/* TODO: Implement calendar view */}
          </div>
        </div>

        {/* Right Card: Registration Time */}
        <div className="bg-white rounded-lg shadow p-6 border border-gray-200">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle className="h-5 w-5 text-gray-500" />
            <h2 className="font-bold text-base">Registration Time</h2>
          </div>
          {registrationWindow ? (
            <p className="text-gray-800 text-lg">
              {new Date(registrationWindow.start).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}{" "}
              –{" "}
              {new Date(registrationWindow.end).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
          ) : (
            <p className="text-gray-500 text-sm">Loading registration window...</p>
          )}
        </div>
      </div>

      {/* Search and Add Classes Section */}
      {selectedSemester && (
        <div className="bg-white rounded-lg shadow mb-6 border border-gray-200 p-6">
          <h2 className="font-bold text-base mb-4">Search Classes</h2>
          <div className="flex gap-2 mb-4">
            <Input
              placeholder="Enter class number, department, or course (e.g., 12345, CSE, CSE 416)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="flex-1"
            />
            <Button
              onClick={handleSearch}
              disabled={isSearching || !searchQuery.trim()}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              <Search className="mr-2 h-4 w-4" />
              {isSearching ? "Searching..." : "Search"}
            </Button>
          </div>

          {/* Search Results */}
          {searchResults.length > 0 && (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>Class Number</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {searchResults.map((result) => (
                    <TableRow key={result.classNumber}>
                      <TableCell>
                        <div className="font-bold">
                          {result.course.department} {result.course.number}.
                          {formatSectionNumber(result.section.code, result.section.type)}
                          <span className="ml-2 text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded">
                            {result.course.credits} Credits
                          </span>
                        </div>
                        <div className="text-sm text-gray-600">{result.course.name}</div>
                      </TableCell>
                      <TableCell className="text-sm">{result.classNumber}</TableCell>
                      <TableCell>
                        <span
                          className={`text-xs px-2 py-1 rounded ${
                            result.enrollment.status === "open"
                              ? "bg-green-100 text-green-800"
                              : result.enrollment.status === "waitlist"
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-red-100 text-red-800"
                          }`}
                        >
                          {result.enrollment.status?.toUpperCase() || "UNKNOWN"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          className="bg-green-600 hover:bg-green-700 text-white"
                          onClick={() => handleEnroll(result.classNumber)}
                          disabled={enrolling.has(result.classNumber)}
                        >
                          <Plus className="mr-1 h-3 w-3" />
                          {enrolling.has(result.classNumber) ? "ENROLLING..." : "ADD"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {isSearching && <div className="text-center py-4 text-gray-500">Searching...</div>}

          {!isSearching && searchQuery && searchResults.length === 0 && (
            <div className="text-center py-4 text-gray-500">No classes found. Try a different search term.</div>
          )}
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="text-center py-8">
          <p className="text-gray-500">Loading registration data...</p>
        </div>
      )}

      {/* Enrolled Classes Section */}
      {!loading && selectedSemester && (
        <div className="bg-white rounded-lg shadow mb-6 border border-gray-200">
          <div className="p-4 border-b flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-600" />
            <h2 className="font-bold text-base">Enrolled Classes</h2>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Course</TableHead>
                  <TableHead>Class #</TableHead>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {enrolled.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-gray-500 italic">
                      No enrolled classes
                    </TableCell>
                  </TableRow>
                ) : (
                  enrolled.map((entry) => {
                    // Handle both regular enrollments and imported/historical courses
                    const section = entry.courseSection;

                    // If no courseSection (imported/historical), show basic info from _fields
                    if (!section) {
                      const entryAny = entry as {
                        _department?: string;
                        _courseNumber?: string;
                        _sectionNumber?: string;
                        _classNumber?: number;
                        credits?: number;
                      };
                      return (
                        <TableRow key={entry._id}>
                          <TableCell>
                            <div className="font-bold">
                              {entryAny._department} {entryAny._courseNumber}
                              {entryAny._sectionNumber ? `.${entryAny._sectionNumber}` : ""}
                              <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">Imported</span>
                            </div>
                            <div className="text-sm text-gray-500">Historical/Imported Course</div>
                          </TableCell>
                          <TableCell className="text-sm text-gray-800">{entryAny._classNumber || "N/A"}</TableCell>
                          <TableCell className="text-gray-500">N/A</TableCell>
                          <TableCell className="text-gray-500">N/A</TableCell>
                          <TableCell className="text-gray-500">N/A</TableCell>
                          <TableCell>
                            <Button variant="ghost" size="sm" disabled>
                              Cannot Drop
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    }

                    const course = section.course;
                    const { timeStr, locationStr } = formatSchedule(section.meetingTimes);
                    const instructorName = formatInstructors(section.instructors);

                    // Display enrolled/capacity
                    const enrolled = (section as { enrolled?: number }).enrolled ?? 0;
                    const enrollmentText = `${enrolled}/${section.capacity || "N/A"}`;

                    return (
                      <TableRow key={entry._id}>
                        <TableCell>
                          <div className="font-bold">
                            {course.department} {course.number}.
                            {formatSectionNumber(section.sectionNumber, section.type)}
                            <span className="ml-2 text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded">
                              {course.credits} Credits
                            </span>
                          </div>
                          <div className="text-sm text-gray-900">{course.name}</div>
                        </TableCell>
                        <TableCell className="text-sm text-gray-800">{section.classNumber || "N/A"}</TableCell>
                        <TableCell className="text-gray-800">{instructorName}</TableCell>
                        <TableCell>
                          <div className="font-bold">{timeStr}</div>
                          <div className="text-sm text-gray-600">{locationStr}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-gray-900 text-sm">{enrollmentText}</div>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button
                              variant="destructive"
                              className="bg-red-600 hover:bg-red-700"
                              size="sm"
                              onClick={() => handleDrop(section.classNumber)}
                              disabled={dropping.has(section.classNumber)}
                            >
                              {dropping.has(section.classNumber) ? "DROPPING..." : "DROP"}
                            </Button>

                            {/* GPNC Button */}
                            {isGPNCDeadlinePassed ? (
                              <Button variant="ghost" size="sm" disabled title="GPNC deadline has passed">
                                GPNC (Closed)
                              </Button>
                            ) : isGPNCAllowed(course.department, course.number) ? (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openGPNCModal(entry)}
                                className="border-blue-500 text-blue-600 hover:bg-blue-50"
                                title={
                                  entry.GPNC
                                    ? `GPNC selected: minimum grade ${entry.GPNC}`
                                    : "Select GPNC option for this course"
                                }
                              >
                                {entry.GPNC ? `GPNC: ${entry.GPNC}` : "GPNC"}
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Waitlisted Classes Section */}
      {!loading && selectedSemester && waitlisted.length > 0 && (
        <div className="bg-white rounded-lg shadow mb-6 border border-gray-200">
          <div className="p-4 border-b flex items-center gap-2">
            <Clock className="h-5 w-5 text-yellow-600" />
            <h2 className="font-bold text-base">Waitlisted Classes</h2>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Course</TableHead>
                  <TableHead>Class #</TableHead>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead>Position</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {waitlisted.map((entry) => {
                  const section = entry.courseSection;
                  const course = section.course;
                  const { timeStr, locationStr } = formatSchedule(section.meetingTimes);
                  const instructorName = formatInstructors(section.instructors);

                  return (
                    <TableRow key={entry._id}>
                      <TableCell>
                        <div className="font-bold">
                          {course.department} {course.number}.{formatSectionNumber(section.sectionNumber, section.type)}
                          <span className="ml-2 text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded">
                            {course.credits} Credits
                          </span>
                        </div>
                        <div className="text-sm text-gray-900">{course.name}</div>
                      </TableCell>
                      <TableCell className="text-sm text-gray-800">{section.classNumber || "N/A"}</TableCell>
                      <TableCell className="text-gray-800">{instructorName}</TableCell>
                      <TableCell>
                        <div className="font-bold">{timeStr}</div>
                        <div className="text-sm text-gray-600">{locationStr}</div>
                      </TableCell>
                      <TableCell>
                        <div className="inline-block px-3 py-1 bg-yellow-100 border border-yellow-400 rounded-full text-yellow-800 font-medium">
                          #{entry.waitlistPosition || "?"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="destructive"
                          className="bg-red-600 hover:bg-red-700"
                          size="sm"
                          onClick={() => handleDrop(section.classNumber)}
                          disabled={dropping.has(section.classNumber)}
                        >
                          {dropping.has(section.classNumber) ? "DROPPING..." : "DROP WAITLIST"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Dropped Classes Section */}
      {!loading && selectedSemester && dropped.length > 0 && (
        <div className="bg-white rounded-lg shadow mb-6 border border-gray-200">
          <div className="p-4 border-b flex items-center gap-2">
            <ArrowDown className="h-5 w-5 text-blue-600" />
            <h2 className="font-bold text-base">Dropped Classes</h2>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Course</TableHead>
                  <TableHead>Class #</TableHead>
                  <TableHead>Instructor</TableHead>
                  <TableHead>Schedule</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dropped.map((entry) => {
                  const section = entry.courseSection;
                  const course = section.course;
                  const { timeStr, locationStr } = formatSchedule(section.meetingTimes);
                  const instructorName = formatInstructors(section.instructors);

                  return (
                    <TableRow key={entry._id}>
                      <TableCell>
                        <div className="font-bold">
                          {course.department} {course.number}.{formatSectionNumber(section.sectionNumber, section.type)}
                          <span className="ml-2 text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded">
                            {course.credits} Credits
                          </span>
                        </div>
                        <div className="text-sm text-gray-900">{course.name}</div>
                      </TableCell>
                      <TableCell className="text-sm text-gray-800">{section.classNumber || "N/A"}</TableCell>
                      <TableCell className="text-gray-800">{instructorName}</TableCell>
                      <TableCell>
                        <div className="font-bold">{timeStr}</div>
                        <div className="text-sm text-gray-600">{locationStr}</div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* GPNC Modal */}
      {selectedEntryForGPNC && (
        <GPNCModal
          isOpen={gpncModalOpen}
          onClose={() => setGpncModalOpen(false)}
          course={{
            department: selectedEntryForGPNC.courseSection.course.department,
            number: selectedEntryForGPNC.courseSection.course.number,
            name: selectedEntryForGPNC.courseSection.course.name,
          }}
          entryId={selectedEntryForGPNC._id}
          currentGPNC={selectedEntryForGPNC.GPNC}
          onSubmit={handleGPNCSubmit}
        />
      )}
    </div>
  );
};

export default CourseRegistrationPage;
