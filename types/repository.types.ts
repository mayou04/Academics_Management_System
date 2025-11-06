import { z } from "./zod-setup";

// ============================================================================
// Paginated Result
// ============================================================================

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

// ============================================================================
// Zod Schemas for Request Validation
// ============================================================================

export const SortItemSchema = z.object({
  field: z.string(),
  direction: z.enum(["asc", "desc"]),
});

export const PaginationOptionsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(50),
  sortList: z.array(SortItemSchema).optional(),
});

// Helper schemas for filters
export const NumericFilterSchema = z.union([
  z.number(),
  z.object({
    eq: z.number().optional(),
    ne: z.number().optional(),
    gt: z.number().optional(),
    gte: z.number().optional(),
    lt: z.number().optional(),
    lte: z.number().optional(),
  }),
]);

export const StringFilterSchema = z.union([
  z.string(),
  z.object({
    eq: z.string().optional(),
    ne: z.string().optional(),
    contains: z.string().optional(),
    startsWith: z.string().optional(),
    endsWith: z.string().optional(),
  }),
]);

// Generic query options schema factory
export function createQueryOptionsSchema<T extends z.ZodTypeAny>(filterSchema: T) {
  return z.object({
    pagination: PaginationOptionsSchema,
    filter: filterSchema.optional(),
    search: z.string().optional(),
  });
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Checks if a numeric value matches the filter criteria
 */
export function matchesNumericFilter(value: number, filter: NumericFilter): boolean {
  if (typeof filter === "number") {
    return value === filter;
  }

  if (filter.eq !== undefined && value !== filter.eq) return false;
  if (filter.ne !== undefined && value === filter.ne) return false;
  if (filter.gt !== undefined && value <= filter.gt) return false;
  if (filter.gte !== undefined && value < filter.gte) return false;
  if (filter.lt !== undefined && value >= filter.lt) return false;
  if (filter.lte !== undefined && value > filter.lte) return false;

  return true;
}

/**
 * Checks if a string value matches the filter criteria
 */
export function matchesStringFilter(value: string, filter: StringFilter): boolean {
  if (typeof filter === "string") {
    return value.toLowerCase() === filter.toLowerCase();
  }

  const lowerValue = value.toLowerCase();

  if (filter.eq !== undefined && lowerValue !== filter.eq.toLowerCase()) return false;
  if (filter.ne !== undefined && lowerValue === filter.ne.toLowerCase()) return false;
  if (filter.contains !== undefined && !lowerValue.includes(filter.contains.toLowerCase())) return false;
  if (filter.startsWith !== undefined && !lowerValue.startsWith(filter.startsWith.toLowerCase())) return false;
  if (filter.endsWith !== undefined && !lowerValue.endsWith(filter.endsWith.toLowerCase())) return false;

  return true;
}
