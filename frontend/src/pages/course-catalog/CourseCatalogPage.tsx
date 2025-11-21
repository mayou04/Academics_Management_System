import { useState, useMemo } from "react";
import { useAutoApiResource } from "@/hooks/api";
import CourseSearchForm from "@/pages/course-catalog/CourseSearchForm";
import CourseResults from "@/pages/course-catalog/CourseResults";
import FullPageContainer from "@/components/FullPageContainer";
import Pager from "@/components/Pager";
import type { Course } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";
import { getSemesterId, SemesterTerm } from "@shared/semesterTerm";

const SEMESTERS = [
  { label: "Spring", value: SemesterTerm.Spring },
  { label: "Summer I", value: SemesterTerm.SummerI },
  { label: "Summer II", value: SemesterTerm.SummerII },
  { label: "Fall", value: SemesterTerm.Fall },
  { label: "Winter", value: SemesterTerm.Winter },
];
const CURRENT_YEAR = new Date().getFullYear();

const CourseCatalogPage = () => {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);
  const [filters, setFilters] = useState<Record<string, string>>({});
  // Semester/year state
  const [semester, setSemester] = useState(SEMESTERS[3].value); // Default: Fall
  const [year, setYear] = useState(CURRENT_YEAR);

  // Remove semester/year from filters
  const filteredFilters = useMemo(() => {
    return { ...filters };
  }, [filters]);

  const path = useMemo(() => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    // Compute semesterId from year and semester
    const semesterId = getSemesterId(year, semester);
    params.set("semesterId", String(semesterId));
    for (const [key, value] of Object.entries(filteredFilters)) {
      if (value) params.set(key, value);
    }
    return `/courses?${params.toString()}`;
  }, [page, pageSize, filteredFilters, semester, year]);

  const { data, loading } = useAutoApiResource<ApiResponse<Course>>(path);

  // Type guard for paginated response
  let courses: Course[] = [];
  let total = 0;
  let invalidApiResponse = false;
  if (data) {
    if (data.type === "paginated") {
      courses = data.data;
      total = data.pagination.total;
    } else {
      invalidApiResponse = true;
    }
  }

  const handleSearch = (newFilters: Record<string, string>) => {
    setFilters(newFilters);
    setPage(1);
  };

  const handleEnterSearch = () => {
    // Trigger search by updating filters (force re-render)
    setFilters({ ...filters });
  };

  let content;
  if (loading || data == null) {
    content = <div className="mt-3 text-sm text-muted">Loading...</div>;
  } else if (invalidApiResponse) {
    content = <div className="mt-3 text-sm text-error">Invalid API Response</div>;
  } else if (courses.length === 0) {
    content = <div className="mt-3 text-sm text-muted">No courses found with your search result.</div>;
  } else {
    content = (
      <>
        <CourseResults courses={courses} />
        <Pager page={page} pageSize={pageSize} total={total} loading={loading} onPage={setPage} />
      </>
    );
  }

  return (
    <FullPageContainer>
      <div className="w-full max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold mb-4 text-text">Course Catalog</h1>
        {/* Semester/year selector */}
        <div className="flex gap-4 mb-6 items-center">
          <label className="font-medium">Semester:</label>
          <select
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
            className="border rounded px-2 py-1"
          >
            {SEMESTERS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <label className="font-medium">Year:</label>
          <input
            type="number"
            value={year}
            min={2000}
            max={2100}
            onChange={(e) => setYear(Number(e.target.value))}
            className="border rounded px-2 py-1 w-20"
          />
        </div>
        <div className="rounded-lg bg-background-card shadow-sm p-6 mb-6">
          <CourseSearchForm onSearch={handleSearch} onEnterSearch={handleEnterSearch} />
        </div>
        <Pager page={page} pageSize={pageSize} total={total} loading={loading} onPage={setPage} className="mb-4" />
        {loading && <div className="mt-3 text-sm text-muted">Loading...</div>}
        {!loading && content}
      </div>
    </FullPageContainer>
  );
};

export default CourseCatalogPage;
