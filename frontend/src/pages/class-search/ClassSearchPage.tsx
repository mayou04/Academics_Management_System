import { useState, useMemo } from "react";
import { useAutoApiResource } from "@/hooks/api";
import FullPageContainer from "@/components/FullPageContainer";
import ClassSearchForm from "@/pages/class-search/ClassSearchForm";
import ClassResults from "@/pages/class-search/ClassResults";
import Pager from "@/components/Pager";
import type { ApiCourseSectionCatalogGroupedByCourse } from "@app-types";

type ApiResponse = {
  type: "paginated";
  success: boolean;
  message: string;
  data: ApiCourseSectionCatalogGroupedByCourse[];
  pagination: { total: number; page: number; pageSize: number; totalPages: number };
  statusCode: number;
};

const ClassSearchPage = () => {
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

    return `/course-sections/grouped?${params.toString()}`;
  }, [page, pageSize, filters]);

  const { data, loading } = useAutoApiResource<ApiResponse>(path);

  const courseSections = data?.data ?? [];
  const total = data?.pagination?.total ?? 0;

  const handleSearch = (newFilters: Record<string, string>) => {
    setFilters(newFilters);
    setPage(1);
  };

  return (
    <FullPageContainer>
      <div className="w-full max-w-6xl mx-auto">
        <h1 className="text-2xl font-bold mb-4 text-text">Class Search</h1>
        <div className="rounded-lg bg-background-card shadow-sm p-6 mb-6">
          <ClassSearchForm onSearch={handleSearch} />
        </div>
        <Pager page={page} pageSize={pageSize} total={total} loading={loading} onPage={setPage} className="mb-4" />
        <ClassResults courseSections={courseSections} />
        {loading && <div className="mt-3 text-sm text-muted">Loading...</div>}
        <Pager page={page} pageSize={pageSize} total={total} loading={loading} onPage={setPage} />
      </div>
    </FullPageContainer>
  );
};

export default ClassSearchPage;
