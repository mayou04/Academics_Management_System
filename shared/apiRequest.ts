// ============================================================================
// Paginated Result
// ============================================================================

/**
 * @deprecated Use the `paginatedResult` in `apiResponse.ts` instead
 * */
export type PaginatedResult<T> = {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

// ============================================================================
// Filter Operators
// ============================================================================

export type ComparisonOperator = "eq" | "ne" | "gt" | "gte" | "lt" | "lte";
export type StringOperator = "contains" | "startsWith" | "endsWith";
export type Operator = ComparisonOperator | StringOperator;

// Numeric filter with comparison operators
export type NumericFilter =
  | number // shorthand for equals
  | {
      eq?: number;
      ne?: number;
      gt?: number;
      gte?: number;
      lt?: number;
      lte?: number;
    };

// String filter with text operators
export type StringFilter =
  | string // shorthand for equals
  | {
      eq?: string;
      ne?: string;
      contains?: string;
      startsWith?: string;
      endsWith?: string;
    };

// Generic field filter (can be extended for dates, booleans, etc.)
export type FieldFilter<T> = T extends number ? NumericFilter : T extends string ? StringFilter : T; // fallback to direct value for other types

// ============================================================================
// Query Options
// ============================================================================

export type SortItem = {
  field: string;
  direction: "asc" | "desc";
};

export type PaginationOptions = {
  page: number;
  pageSize: number;
  sortList?: SortItem[];
};

export type QueryOptions<TFilter = Record<string, unknown>> = {
  pagination: PaginationOptions;
  filter?: TFilter;
  search?: string; // Global search across all searchable fields
};

// ...existing code...
