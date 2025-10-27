// ClassResults.tsx
import { useState } from "react";
import type { ApiCourseSectionCatalogGroupedByCourse } from "@app-types";
import { ChevronDown, ChevronUp } from "lucide-react";

const ClassResults = ({ courseSections }: { courseSections: ApiCourseSectionCatalogGroupedByCourse[] }) => {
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

  const formatTime = (date: Date) => {
    return new Date(date).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const formatDays = (days: string[]) => {
    return days.map((d) => d.slice(0, 3)).join(", ");
  };

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4 text-text">
        Search Results ({courseSections.length} Course{courseSections.length !== 1 ? "s" : ""} found)
      </h2>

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

            {/* Accordion Content */}
            {isOpen && (
              <div className="border-t">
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
