/** Browser-side calls to this app's API, with one error type that always carries a readable message. */
export class ApiError extends Error {
  constructor(public status: number, message: string, public fields: Record<string, string> = {}) { super(message); }
}
export async function api<T = { ok: true }>(path: string, init: { method?: string; json?: unknown; form?: FormData; signal?: AbortSignal } = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/${path}`, {
      method: init.method ?? (init.json !== undefined || init.form ? "POST" : "GET"), signal: init.signal,
      ...(init.json !== undefined ? { headers: { "content-type": "application/json" }, body: JSON.stringify(init.json) } : init.form ? { body: init.form } : {}),
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError(0, "You seem to be offline. Check your connection and try again.");
  }
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    if (r.status === 401 && !path.startsWith("auth/")) location.assign("/signin");
    throw new ApiError(r.status, data?.error ?? (r.status === 413 ? "That photo is too large." : "Something went wrong. Please try again."), data?.fields);
  }
  return data as T;
}
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");
