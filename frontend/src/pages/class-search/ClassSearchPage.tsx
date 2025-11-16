import { useState, useMemo } from "react";
import { useAutoApiResource } from "@/hooks/api";
import FullPageContainer from "@/components/FullPageContainer";
import ClassSearchForm from "@/pages/class-search/ClassSearchForm";
import ClassResults from "@/pages/class-search/ClassResults";
import Pager from "@/components/Pager";
import { getSemesterId, SemesterTerm } from "../../../../shared/semesterTerm";
import type { ApiCourseSectionCatalogGroupedByCourse } from "@app-types";

interface PaginatedApiResponse {
  data: ApiCourseSectionCatalogGroupedByCourse[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
}

const SEMESTERS = [
  { label: "Spring", value: SemesterTerm.Spring },
  { label: "Summer I", value: SemesterTerm.SummerI },
  { label: "Summer II", value: SemesterTerm.SummerII },
  { label: "Fall", value: SemesterTerm.Fall },
  { label: "Winter", value: SemesterTerm.Winter },
];
const CURRENT_YEAR = new Date().getFullYear();

const ClassSearchPage = () => {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);
  const [filters, setFilters] = useState<Record<string, string>>({});
  // Semester/year state
  const [semester, setSemester] = useState(SEMESTERS[3].value); // Default: Fall
  const [year, setYear] = useState(CURRENT_YEAR);

  // Remove unused import
  // import type { ApiCourseSectionCatalogGroupedByCourse } from "@app-types";

  // Remove unused destructuring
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
    return `/course-sections/grouped?${params.toString()}`;
  }, [page, pageSize, filteredFilters, semester, year]);

  const { data, loading } = useAutoApiResource(path);
  const courseSections = (data as PaginatedApiResponse)?.data ?? [];
  const total = (data as PaginatedApiResponse)?.pagination?.total ?? 0;

  const handleSearch = (newFilters: Record<string, string>) => {
    setFilters(newFilters);
    setPage(1);
  };

  const handleEnterSearch = () => {
    // Trigger search by updating filters (force re-render)
    setFilters({ ...filters });
  };

  return (
    <FullPageContainer>
      <div className="w-full max-w-6xl mx-auto">
        <h1 className="text-2xl font-bold mb-4 text-text">Class Search</h1>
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
          <ClassSearchForm onSearch={handleSearch} onEnterSearch={handleEnterSearch} />
        </div>
        <Pager page={page} pageSize={pageSize} total={total} loading={loading} onPage={setPage} className="mb-4" />
        {loading && <div className="mt-3 text-sm text-muted">Loading...</div>}
        {!loading && <ClassResults courseSections={courseSections} />}
        {!loading && <Pager page={page} pageSize={pageSize} total={total} loading={loading} onPage={setPage} />}
      </div>
    </FullPageContainer>
  );
};

export default ClassSearchPage;
