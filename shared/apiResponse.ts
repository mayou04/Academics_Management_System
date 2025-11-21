// ============================================================================
// API Response Types (Discriminated Union)
// ============================================================================

export type PaginationResponse = {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type ApiResponse<T> =
  | {
      type: "simple";
      success: boolean;
      message: string;
      data: T;
      statusCode: number;
    }
  | {
      type: "paginated";
      success: boolean;
      message: string;
      data: T[];
      statusCode: number;
      pagination: PaginationResponse;
    }
  | {
      type: "error";
      success: false;
      message: string;
      data: null;
      statusCode: number;
      errors?: Record<string, string[]>; // For validation errors
    };

// ============================================================================
// Response Factory Functions
// ============================================================================

export const ApiResponse = {
  /**
   * Create a successful response with single data item
   */
  success: <T>(message: string, data: T, statusCode = 200): ApiResponse<T> => ({
    type: "simple",
    success: true,
    message,
    data,
    statusCode,
  }),

  /**
   * Create a successful paginated response
   * Works seamlessly with PaginatedResult from repository.types.ts
   */
  page: <T>(
    message: string,
    data: T[],
    total: number,
    page: number,
    pageSize: number,
    statusCode = 200,
  ): ApiResponse<T> => ({
    type: "paginated",
    success: true,
    message,
    data,
    statusCode,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
  }),

  /**
   * Create a successful paginated response from PaginatedResult
   * @example
   * const result = await getCourses(options);
   * return ApiResponse.fromPaginated("Success", result);
   */
  fromPaginated: <T>(
    message: string,
    result: { data: T[]; total: number; page: number; pageSize: number; totalPages: number },
    statusCode = 200,
  ): ApiResponse<T> => ({
    type: "paginated",
    success: true,
    message,
    data: result.data,
    statusCode,
    pagination: {
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
    },
  }),

  /**
   * Create an error response
   */
  fail: (message: string, statusCode = 400, errors?: Record<string, string[]>): ApiResponse<never> => ({
    type: "error",
    success: false,
    message,
    data: null,
    statusCode,
    errors,
  }),
};

// ============================================================================
// Usage Examples
// ============================================================================

/*
// Simple success response
const user = { id: 1, name: "John" };
const response1 = ApiResponse.success("User fetched", user);

// Paginated response (manual)
const response2 = ApiResponse.page(
  "Courses fetched",
  [{ id: 1 }, { id: 2 }],
  100,  // total
  1,    // page
  20    // pageSize
);

// Paginated response (from PaginatedResult)
const result = await getCourses(options);
const response3 = ApiResponse.fromPaginated("Courses fetched", result);

// Error response
const response4 = ApiResponse.fail("Not found", 404);

// Validation error
const response5 = ApiResponse.fail("Validation failed", 400, {
  email: ["Email is required", "Email must be valid"],
  password: ["Password must be at least 8 characters"],
});
*/
