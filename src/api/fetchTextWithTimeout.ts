/** Fetches a url and reads its body, both under the same timeout, so a stalled body also times out. */
export const fetchTextWithTimeout = async (url: string, init: Parameters<typeof fetch>[1], timeoutMs: number) => {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  const body = await response.text();
  return { ok: response.ok, status: response.status, body };
};
