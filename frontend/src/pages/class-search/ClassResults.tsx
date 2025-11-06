// ClassResults.tsx
import { useState } from "react";
import type { ApiCourseSectionCatalogGroupedByCourse } from "@app-types";
// TEMP: Extend type to allow description and sbcs for frontend display
type CourseWithMeta = ApiCourseSectionCatalogGroupedByCourse & {
  description?: string;
  sbcs?: string[];
};
import { ChevronDown, ChevronUp } from "lucide-react";

const ClassResults = ({ courseSections }: { courseSections: CourseWithMeta[] }) => {
  const formatDays = (days: string[]) => {
    if (!days || days.length === 0) return "TBA";
    return days.join(" ");
  };
  const [openAccordions, setOpenAccordions] = useState<Set<string>>(new Set());

  const toggleAccordion = (courseCode: string) => {
    setOpenAccordions((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(courseCode)) {
        newSet.delete(courseCode);
      } else {
        newSet.add(courseCode);
      }
      return newSet;
    });
  };

  // Format time from UTC date, ignoring timezone conversion
  const formatTime = (date: Date | string) => {
    if (!date) return "TBA";
    const d = new Date(date);
    // Get hours and minutes in UTC
    const hours = d.getUTCHours();
    const minutes = d.getUTCMinutes();
    let hour12 = hours % 12 || 12;
    const ampm = hours < 12 ? "AM" : "PM";
    return `${hour12}:${minutes.toString().padStart(2, "0")} ${ampm}`;
  };

  return (
    <div>
      {courseSections.map((course) => {
        const isOpen = openAccordions.has(course.courseCode);
        return (
          <div key={course.courseCode} className="rounded-lg bg-background-card shadow-sm mb-4">
            {/* Accordion Header */}
            <button
              onClick={() => toggleAccordion(course.courseCode)}
              className="w-full p-6 flex items-center justify-between hover:bg-background-hover transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="text-xl font-bold text-text">
                  {course.courseCode}
                  {/* TODO: Add course title when backend provides it */}
                </div>
                <div className="text-sm text-text-light">
                  {course.sections.length} section{course.sections.length !== 1 ? "s" : ""}
                </div>
              </div>
              {isOpen ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
            </button>

            {/* Course Description and SBCs */}
            {isOpen && (
              <div className="border-t">
                {course.description && (
                  <div className="p-6 pt-3 pb-0 text-sm text-text">
                    <span className="font-semibold">Description:</span> {course.description}
                  </div>
                )}
                {course.sbcs && course.sbcs.length > 0 && (
                  <div className="p-6 pt-0 pb-0 flex flex-wrap gap-2">
                    {course.sbcs.map((sbc: string) => (
                      <span
                        key={sbc}
                        className="px-2 py-1 rounded bg-blue-100 text-blue-800 text-xs font-semibold border border-blue-300"
                      >
                        {sbc}
                      </span>
                    ))}
                  </div>
                )}
                {course.sections.map((section, idx) => (
                  <div
                    key={section.classNumber}
                    className={`p-6 ${idx !== course.sections.length - 1 ? "border-b" : ""}`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left Column */}
                      <div>
                        <div className="text-sm mb-2">
                          <span className="font-semibold">Class #:</span> {section.classNumber}
                        </div>
                        <div className="text-sm mb-2">
                          <span className="font-semibold">Section:</span> {section.section.code} ({section.section.type}
                          )
                        </div>
                        <div className="text-sm mb-2">
                          <span className="font-semibold">Semester:</span> {section.semester.term}{" "}
                          {section.semester.year}
                        </div>
                        <div className="text-sm mb-2">
                          <span className="font-semibold">Instructor(s):</span>{" "}
                          {section.section.instructors.length > 0 ? section.section.instructors.join(", ") : "TBA"}
                        </div>
                      </div>

                      {/* Right Column */}
                      <div>
                        <div className="text-sm mb-2">
                          <span className="font-semibold">Meeting:</span> {formatDays(section.meeting.days)}
                        </div>
                        <div className="text-sm mb-2">
                          <span className="font-semibold">Time:</span> {formatTime(section.meeting.startTime)} -{" "}
                          {formatTime(section.meeting.endTime)}
                        </div>
                        <div className="text-sm mb-2">
                          <span className="font-semibold">Location:</span> {section.meeting.location.building}{" "}
                          {section.meeting.location.room}
                        </div>
                        <div className="text-sm mb-2">
                          <span className="font-semibold">Mode:</span> {section.meeting.mode}
                        </div>
                        <div className="text-sm">
                          <span
                            className={`inline-block px-2 py-1 rounded text-xs font-semibold ${
                              section.enrollment.status === "open"
                                ? "bg-green-100 text-green-800"
                                : section.enrollment.status === "waitlist"
                                  ? "bg-yellow-100 text-yellow-800"
                                  : "bg-red-100 text-red-800"
                            }`}
                          >
                            {section.enrollment.status.toUpperCase()}
                          </span>
                          {section.enrollment.status === "waitlist" && (
                            <span className="ml-2 text-xs text-text-light">
                              Waitlist: {section.enrollment.waitlistCount}/{section.enrollment.waitlistCapacity}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default ClassResults;
