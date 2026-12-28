import { forceLogout } from "./forceLogout";
import { refreshAuth } from "./refreshAuth";

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  params?: Record<string, string | undefined>;
  body?: unknown;
  signal?: AbortSignal;
};

/** A same-origin API response outside the 2xx range, with its parsed body. */
export class ApiRequestError extends Error {
  status: number;
  data: unknown;

  constructor(status: number, data: unknown) {
    super(`Request failed with status code ${status}`);
    this.status = status;
    this.data = data;
  }
}

/** Parses a response body as JSON, or returns it as is when it isn't JSON. */
export const parseBody = (body: string): unknown => {
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
};

/** The `message` the API sent with a failed request, if any. */
export const getApiErrorMessage = (error: unknown): string | undefined => {
  if (!(error instanceof ApiRequestError)) return undefined;
  const message = (error.data as { message?: unknown } | null)?.message;
  return typeof message === "string" ? message : undefined;
};

/**
 * Calls one of the portal's own `/api/*` routes that aren't part of the generated schema.
 * Use `$api` for everything else. Rejects with ApiRequestError unless the response is 2xx.
 * Routes that need a signed-in user go through requestJSONWithAuth.
 */
export const requestJSON = async <T>(
  path: string,
  { method = "GET", params = {}, body, signal }: RequestOptions = {}
): Promise<T> => {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) searchParams.set(key, value);
  });
  const query = searchParams.toString();

  const response = await fetch(query ? `${path}?${query}` : path, {
    method,
    signal,
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  const data = parseBody(await response.text());

  if (!response.ok) throw new ApiRequestError(response.status, data);
  return data as T;
};

/**
 * requestJSON for routes that answer 401 when the access token has expired: refreshes the session and
 * retries once, or signs the user out when the session can't be refreshed. Like `$api`, it doesn't sign
 * out when only the retry fails, since the session itself is valid by then.
 */
export const requestJSONWithAuth = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
  try {
    return await requestJSON<T>(path, options);
  } catch (error) {
    if (!(error instanceof ApiRequestError) || error.status !== 401) throw error;
    if (await refreshAuth()) return requestJSON<T>(path, options);
    // The caller cancelled the request while the session was refreshing
    if (!options.signal?.aborted) await forceLogout();
    throw error;
  }
};
