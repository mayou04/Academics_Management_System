import type { NumericFilter, StringFilter } from "@shared/apiRequest";

// ============================================================================
// MongoDB/Mongoose Query Builders
// ============================================================================

export type NumericQuery = {
  $eq?: number;
  $ne?: number;
  $gt?: number;
  $gte?: number;
  $lt?: number;
  $lte?: number;
};

export type ArrayFilter<T = string> =
  | T // Single value - matches if array contains it
  | T[] // Multiple values - matches if array contains any
  | {
      in?: T[]; // Array contains any of these values ($in)
      all?: T[]; // Array contains all of these values ($all)
      size?: number; // Array has this length ($size)
    };

export function buildNumericQuery(filter: NumericFilter): number | NumericQuery | undefined {
  if (typeof filter === "number") {
    return filter;
  }

  const conditions: NumericQuery = {};
  if (filter.eq !== undefined) conditions.$eq = filter.eq;
  if (filter.ne !== undefined) conditions.$ne = filter.ne;
  if (filter.gt !== undefined) conditions.$gt = filter.gt;
  if (filter.gte !== undefined) conditions.$gte = filter.gte;
  if (filter.lt !== undefined) conditions.$lt = filter.lt;
  if (filter.lte !== undefined) conditions.$lte = filter.lte;

  return Object.keys(conditions).length > 0 ? conditions : undefined;
}

export function buildMongoStringQuery(filter: StringFilter) {
  if (typeof filter === "string") {
    return { $regex: filter, $options: "i" }; // Case-insensitive exact match
  }

  if (filter.eq) {
    return { $regex: `^${escapeRegex(filter.eq)}$`, $options: "i" };
  }
  if (filter.ne) {
    return { $not: { $regex: `^${escapeRegex(filter.ne)}$`, $options: "i" } };
  }
  if (filter.contains) {
    return { $regex: escapeRegex(filter.contains), $options: "i" };
  }
  if (filter.startsWith) {
    return { $regex: `^${escapeRegex(filter.startsWith)}`, $options: "i" };
  }
  if (filter.endsWith) {
    return { $regex: `${escapeRegex(filter.endsWith)}$`, $options: "i" };
  }

  return undefined;
}

export function buildArrayQuery<T = string>(filter: ArrayFilter<T>) {
  // Single value - array contains this value
  if (typeof filter === "string" || typeof filter === "number") {
    return filter; // MongoDB's default behavior is $eq which checks if array contains value
  }

  // Array of values - array contains any of these
  if (Array.isArray(filter)) {
    return { $in: filter };
  }

  // Object with operators
  if (typeof filter === "object" && filter !== null) {
    const conditions: Record<string, unknown> = {};
    if ("in" in filter && filter.in) conditions.$in = filter.in;
    if ("all" in filter && filter.all) conditions.$all = filter.all;
    if ("size" in filter && filter.size !== undefined) conditions.$size = filter.size;
    return Object.keys(conditions).length > 0 ? conditions : undefined;
  }

  return undefined;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ============================================================================
// Generic Filter Application
// ============================================================================

/**
 * Apply filters to a query
 */
export function applyFilters<T extends Record<string, unknown>>(
  filter: T,
  fieldTypes: Partial<Record<keyof T, "number" | "string" | "array" | "exact">>,
): Record<string, unknown> {
  const query: Record<string, unknown> = {};

  for (const [field, value] of Object.entries(filter)) {
    if (value === undefined) continue;

    const fieldType = fieldTypes[field as keyof T];
    if (!fieldType) continue; // Skip fields not explicitly allowed

    if (fieldType === "number") {
      const condition = buildNumericQuery(value as NumericFilter);
      if (condition !== undefined) query[field] = condition;
    } else if (fieldType === "string") {
      const condition = buildMongoStringQuery(value as StringFilter);
      if (condition !== undefined) query[field] = condition;
    } else if (fieldType === "array") {
      const condition = buildArrayQuery(value as ArrayFilter);
      if (condition !== undefined) query[field] = condition;
    } else {
      // Exact match for enums, IDs, dates, etc.
      query[field] = value;
    }
  }

  return query;
}
