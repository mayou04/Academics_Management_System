import { useEffect, useState } from "react";
import type { Course } from "@/types/course";
import { apiFetch } from "@/lib/utils";

type ServiceResponse<T> = { success: boolean; message: string; data?: T; statusCode: number };
import FullPageContainer from "@/components/FullPageContainer";
import CourseSearchForm from "@/pages/course-catalog/CourseSearchForm";
import CourseResults from "@/pages/course-catalog/CourseResults";
import Pager from "@/components/Pager";

const CourseCatalogPage = () => {
  const [searchResults, setSearchResults] = useState<Course[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);
  const [loading, setLoading] = useState(false);
  const [lastFilters, setLastFilters] = useState<Record<string, unknown> | null>(null);

  // Load initial courses (no filters) on mount
  useEffect(() => {
    // load first page on mount
    fetchCourses({}, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchCourses = async (filters: Record<string, unknown> | null, pageToLoad = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters) {
        for (const [k, v] of Object.entries(filters)) {
          if (v !== undefined && v !== null && String(v).trim() !== "" && String(v) !== "Any") {
            params.set(k, String(v));
          }
        }
      }
      params.set("page", String(pageToLoad));
      params.set("pageSize", String(pageSize));

      const resp = (await apiFetch<ServiceResponse<{ items: Course[]; total: number }>>(
        `/courses/search?${params.toString()}`,
      )) as ServiceResponse<{ items: Course[]; total: number }>;

      if (resp && resp.data) {
        setSearchResults(resp.data.items ?? []);
        setTotal(resp.data.total ?? 0);
        setPage(pageToLoad);
        setLastFilters(filters);
      }
    } catch (err) {
      console.error("Failed to load courses:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (
    filters:
      | { subject?: string; courseNumber?: string; numberOperator?: string; description?: string; sbc?: string }
      | unknown,
  ) => {
    // normalize filters and remove empty values in fetchCourses
    const f: Record<string, unknown> = {};
    if (filters && typeof filters === "object") {
      for (const [k, v] of Object.entries(filters as Record<string, unknown>)) {
        if (v !== undefined && v !== null && String(v).trim() !== "" && String(v) !== "Any") {
          f[k] = v;
        }
      }
    }
    await fetchCourses(f, 1);
  };

  return (
    <FullPageContainer>
      <div className="w-full max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold mb-4 text-text">Course Catalog</h1>
        <div className="rounded-lg bg-background-card shadow-sm p-6 mb-6">
          <CourseSearchForm onSearch={handleSearch} />
        </div>
        <Pager
          page={page}
          pageSize={pageSize}
          total={total}
          loading={loading}
          onPage={(p) => fetchCourses(lastFilters, p)}
          className="mb-4"
        />

        <CourseResults courses={searchResults} />
        {loading && <div className="mt-3 text-sm text-muted">Loading...</div>}

        <Pager
          page={page}
          pageSize={pageSize}
          total={total}
          loading={loading}
          onPage={(p) => fetchCourses(lastFilters, p)}
        />
      </div>
    </FullPageContainer>
  );
};

export default CourseCatalogPage;
