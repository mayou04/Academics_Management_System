import type { Course } from "@app-types";

const CourseResults = ({ courses }: { courses: Course[] }) => {
  return (
    <div>
      {courses.map((course) => {
        const classieUrl = `https://classie-evals.stonybrook.edu/?SearchKeyword=${course.courseCode}&SearchTerm=ALL`;
        return (
          <div key={course.courseCode} className="rounded-lg bg-background-card shadow-sm p-6 mb-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <div className="text-xl font-bold mb-1 text-text">
                  {course.courseCode} - {course.name}
                </div>
                <div className="text-text-light mb-1.5">{course.credits} Credits</div>
                <div className="mb-2 text-sm text-text">{course.description}</div>
                {course.prerequisites && (
                  <div className="italic text-sm text-text-light">
                    <span className="font-bold">Prerequisites:</span> {course.prerequisites}
                  </div>
                )}
                {course.corequisites && (
                  <div className="italic text-sm text-text-light">
                    <span className="font-bold">Corequisites:</span> {course.corequisites}
                  </div>
                )}
                {course.antirequisites && (
                  <div className="italic text-sm text-text-light">
                    <span className="font-bold">Anti-requisites:</span> {course.antirequisites}
                  </div>
                )}
                {course.advisoryPrerequisites && (
                  <div className="italic text-sm text-text-light">
                    <span className="font-bold">Advisory Prerequisites:</span> {course.advisoryPrerequisites}
                  </div>
                )}
                {course.sbcs && course.sbcs.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {course.sbcs.map((sbc: string) => (
                      <span key={sbc} className="px-2 py-1 rounded bg-blue-100 text-blue-800 text-xs font-semibold border border-blue-300">
                        {sbc}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <a
                href={classieUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-shrink-0 mt-2 md:mt-0 inline-flex items-center gap-3 bg-primary text-primary-onPrimary px-5 py-2 rounded-lg font-semibold shadow-2xl hover:scale-105 transform transition-all duration-150 ring-2 ring-primary/25"
                title={`Open Classie evaluations for ${course.courseCode}`}
              >
                <span>Classie Evals</span>
              </a>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default CourseResults;
