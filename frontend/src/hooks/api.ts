import { useState, useRef, useCallback, useEffect } from "react";
import { apiFetch } from "@/lib/utils";
import type { ProgramStatus } from "@/types/degreeStatus";
import { ApiResponse } from "@shared/apiResponse";

// Helper to get token from localStorage
function getAuthToken(): string | null {
  const session = localStorage.getItem("sam_session");
  if (!session) return null;
  try {
    const parsed = JSON.parse(session);
    return parsed.token || null;
  } catch {
    return null;
  }
}

interface ApiResourceState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  fetchResource: (path: string | null | undefined, options?: RequestInit) => Promise<void>;
}

function useApiResourceState<T = unknown>(): ApiResourceState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchResource = useCallback(async (path: string | null | undefined, options?: RequestInit) => {
    if (path === null || path === undefined) return;
    setLoading(true);
    setError(null);
    try {
      // Add Authorization header if token exists
      const token = getAuthToken();
      const headers = {
        ...options?.headers,
        ...(token && { Authorization: `Bearer ${token}` }),
      };

      const fetchOptions: RequestInit = { ...options, headers, credentials: "include" };

      const result = (await apiFetch<T>(path, fetchOptions)) as T;
      setData(result);
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : "An unknown error occurred";
      setError(errorMessage);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  return { data, loading, error, fetchResource };
}

const MINIMUM_DEBOUNCE_DELAY_MS = 300;

interface AutoApiResourceReturn<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  fetchNow: (newPath?: string | null, newOptions?: RequestInit) => void;
}

export function useAutoApiResource<T = unknown>(
  path: string | null,
  options?: RequestInit,
  delayMs: number = MINIMUM_DEBOUNCE_DELAY_MS,
): AutoApiResourceReturn<T> {
  const { data, loading, error, fetchResource } = useApiResourceState<T>();
  const timeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

  const fetchNow = useCallback(
    (newPath: string | null = path, newOptions: RequestInit = options || {}) => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      fetchResource(newPath, newOptions);
    },
    [fetchResource, path, options],
  );

  useEffect(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    if (path === null || path === undefined) {
      return;
    }
    if (delayMs > 0) {
      timeoutRef.current = setTimeout(() => fetchResource(path, options), Math.max(delayMs, MINIMUM_DEBOUNCE_DELAY_MS));
    } else {
      fetchResource(path, options);
    }
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [path, options, delayMs, fetchResource]);

  return { data, loading, error, fetchNow };
}

interface ManualApiResourceReturn<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  fetchNow: (newPath?: string, newOptions?: RequestInit) => Promise<void>;
}

export function useManualApiResource<T = unknown>(): ManualApiResourceReturn<T> {
  const { data, loading, error, fetchResource } = useApiResourceState<T>();

  const fetchNow = useCallback(
    async (newPath?: string, newOptions?: RequestInit) => {
      if (newPath === null || newPath === undefined) return;
      await fetchResource(newPath, newOptions);
    },
    [fetchResource],
  );

  return { data, loading, error, fetchNow };
}

/**
 * Hook to fetch degree status for the current student
 * Returns admission and degree requirement status for all programs
 */
export function useDegreeStatus() {
  return useAutoApiResource<ApiResponse<ProgramStatus[]>>("/programs/degree-status");
}
