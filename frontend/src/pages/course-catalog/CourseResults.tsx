import type { Course } from "@/types/course";

// Renders a list of courses with a highlighted external link to Classie evaluations.
const CourseResults = ({ courses }: { courses: Course[] }) => {
  return (
    <div>
      <h2 className="text-lg font-semibold mb-4 text-text">Search Results ({courses.length} Courses found)</h2>
      {courses.map((course) => {
        const dept = (course.department || "").trim();
        const num = typeof course.number === "number" ? course.number : undefined;
        const keyword = dept && typeof num === "number" ? `${dept}${num}` : (course.id || "").replace(/\s+/g, "");
        const classieUrl = `https://classie-evals.stonybrook.edu/?SearchKeyword=${encodeURIComponent(
          keyword,
        )}&SearchTerm=ALL`;

        return (
          <div key={course.id} className="rounded-lg bg-background-card shadow-sm p-6 mb-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <div className="text-xl font-bold mb-1 text-text">
                  {course.id} - {course.name}
                </div>
                <div className="text-text-light mb-1.5">{course.credits} Credits</div>
                <div className="mb-2 text-sm text-text">{course.description}</div>
                {course.prerequisites ? (
                  <div className="italic text-sm text-text-light">
                    <span className="font-bold">Prerequisites:</span> {course.prerequisites}
                  </div>
                ) : null}
              </div>

              <a
                href={classieUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-shrink-0 mt-2 md:mt-0 inline-flex items-center gap-3 bg-primary text-primary-onPrimary px-5 py-2 rounded-lg font-semibold shadow-2xl hover:scale-105 transform transition-all duration-150 ring-2 ring-primary/25"
                title={`Open Classie evaluations for ${keyword}`}
              >
                <span>CLASSIE Evals</span>
              </a>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default CourseResults;
