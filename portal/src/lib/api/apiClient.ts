import { env } from "@/lib/env";

export type ApiErrorShape = {
  message: string;
  code?: string;
  details?: unknown;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(status: number, body: ApiErrorShape) {
    super(body.message);
    this.name = "ApiError";
    this.status = status;
    this.code = body.code;
    this.details = body.details;
  }
}

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  /** Undefined values are omitted from query parameters. */
  query?: Record<string, string | number | boolean | undefined | null>;
};

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const base = /^https?:\/\//i.test(path) ? path : `${env.NEXT_PUBLIC_API_BASE_URL}${path}`;
  if (!query) return base;

  const url = new URL(
    base,
    typeof window === "undefined" ? "http://localhost:3000" : window.location.origin,
  );
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

async function parseError(response: Response): Promise<ApiErrorShape> {
  try {
    const body = (await response.json()) as Partial<ApiErrorShape> & { error?: string };
    return {
      message: body.message ?? body.error ?? `HTTP ${response.status}`,
      code: body.code,
      details: body.details,
    };
  } catch {
    return { message: `HTTP ${response.status} ${response.statusText}` };
  }
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const { body, query, headers, ...rest } = options;

  return fetch(buildUrl(path, query), {
    ...rest,
    credentials: rest.credentials ?? "include",
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options);

  if (!response.ok) {
    throw new ApiError(response.status, await parseError(response));
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: "POST", body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PATCH", body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: "PUT", body }),
  delete: <T>(path: string, options?: RequestOptions) =>
    apiRequest<T>(path, { ...options, method: "DELETE" }),
};
