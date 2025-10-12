import type { Course } from "@/types/course";
import { Button } from "@/components/ui/button";

const CourseResults = ({ courses }: { courses: Course[] }) => {
  return (
    <div>
      <h2 className="text-lg font-semibold mb-4 text-text">Search Results ({courses.length} Courses found)</h2>
      {courses.map((course) => (
        <div key={course.id} className="rounded-lg bg-background-card shadow-sm p-6 mb-4">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <div className="text-xl font-bold mb-1 text-text">
                {course.id} - {course.name}
              </div>
              <div className="text-text-light mb-1.5">{course.credits} Credits</div>
              <div className="mb-2 text-sm text-text">{course.description}</div>
              <div className="italic text-sm text-text-light">
                <span className="font-bold">Prerequisites:</span> {course.prerequisites}
              </div>
            </div>
            <Button variant="secondary" className="flex-shrink-0 mt-2 md:mt-0 bg-secondary-light text-text">
              CLASSIE Evals
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default CourseResults;
