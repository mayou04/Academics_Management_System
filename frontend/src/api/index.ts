
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
// const API_KEY = import.meta.env.VITE_API_KEY as string | undefined;

/**
 * Performs a fetch request to the backend API with the given path and options.
 * Adds Content-Type header and merges any custom headers.
 * @param {string} path - The API endpoint path (e.g., "/users").
 * @param {RequestInit} [options={}] - Fetch options (method, headers, body, etc).
 * @returns {Promise<Response>} The fetch Response promise.
 */
export async function apiFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  return fetch(API_BASE_URL + path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      // ...(API_KEY ? { "Authorization": `Bearer ${API_KEY}` } : {}), // Auth disabled for now
      "Content-Type": "application/json",
    },
  });
}

/**
 * Handles an API call for UI components, setting result and running a success callback.
 * Catches and stringifies errors for display.
 * @template T
 * @param {() => Promise<T>} apiCall - The API call function returning a promise.
 * @param {(msg: string) => void} setResult - Function to set the result string (for UI display).
 * @param {(res: T) => void} [onSuccess] - Optional callback for successful response.
 * @returns {Promise<void>} Resolves when complete.
 */
export async function handleApi<T>(
  apiCall: () => Promise<T>,
  setResult: (msg: string) => void,
  onSuccess: (res: T) => void = () => { }
): Promise<void> {
  try {
    const res = await apiCall();
    onSuccess(res);
    setResult(JSON.stringify(res, null, 2));
  } catch (e) {
    setResult(e instanceof Error ? e.message : String(e));
  }
}

/**
 * Calls the backend health check endpoint and returns the JSON response.
 * Throws an error if the response is not OK or if success is false.
 * @returns {Promise<{ success: boolean; message: string; responseObject: unknown; statusCode: number }>} The health check response JSON.
 */
export const healthCheck = async (): Promise<{
  success: boolean;
  message: string;
  responseObject: unknown;
  statusCode: number;
}> => {
  const response = await apiFetch("/health-check");
  if (!response.ok) throw new Error(`Error: ${response.status}`);
  const data = await response.json();
  if (!data.success) throw new Error(data.message || "Health check failed");
  return data;
};