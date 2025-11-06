import { useState, useMemo } from "react";
import { useAutoApiResource } from "@/hooks/api";
import FullPageContainer from "@/components/FullPageContainer";
import CourseSearchForm from "@/pages/course-catalog/CourseSearchForm";
import CourseResults from "@/pages/course-catalog/CourseResults";
import Pager from "@/components/Pager";
import type { Course, ApiResponse } from "@app-types";

const CourseCatalogPage = () => {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);
  const [filters, setFilters] = useState<Record<string, string>>({});

  const path = useMemo(() => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));

    for (const [key, value] of Object.entries(filters)) {
      if (value) params.set(key, value);
    }

    return `/courses?${params.toString()}`;
  }, [page, pageSize, filters]);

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
        <div className="rounded-lg bg-background-card shadow-sm p-6 mb-6">
          <CourseSearchForm onSearch={handleSearch} />
        </div>
        <Pager page={page} pageSize={pageSize} total={total} loading={loading} onPage={setPage} className="mb-4" />
        {content}
      </div>
    </FullPageContainer>
  );
};

export default CourseCatalogPage;
