type PagerProps = {
  page: number;
  pageSize: number;
  total: number;
  loading?: boolean;
  onPage: (page: number) => void;
  className?: string;
};

const Pager = ({ page, pageSize, total, loading = false, onPage, className = "" }: PagerProps) => {
  const lastPage = Math.max(1, Math.ceil(total / pageSize));

  // Calculate range for current page
  const startIdx = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(page * pageSize, total);

  return (
    <div className={`flex items-center justify-between ${className}`}>
      <div className="text-sm text-text-light">{`Showing ${startIdx}-${endIdx} of ${total} courses`}</div>
      <div className="flex items-center gap-2">
        <button
          className="px-3 py-1 border rounded disabled:opacity-50"
          disabled={page <= 1 || loading}
          onClick={() => onPage(1)}
        >
          First
        </button>
        <button
          className="px-3 py-1 border rounded disabled:opacity-50"
          disabled={page <= 1 || loading}
          onClick={() => onPage(Math.max(1, page - 1))}
        >
          Prev
        </button>
        <div className="px-3 py-1 text-sm">
          Page {page} of {lastPage}
        </div>
        <button
          className="px-3 py-1 border rounded disabled:opacity-50"
          disabled={page >= lastPage || loading}
          onClick={() => onPage(Math.min(lastPage, page + 1))}
        >
          Next
        </button>
        <button
          className="px-3 py-1 border rounded disabled:opacity-50"
          disabled={page >= lastPage || loading}
          onClick={() => onPage(lastPage)}
        >
          Last
        </button>
      </div>
    </div>
  );
};

export default Pager;
