export type Status =
  | "pending"
  | "processing"
  | "retry"
  | "completed"
  | "dead_letter";
export type Receipt = {
  event_id: string;
  account_id: number;
  duplicate: boolean;
  status: Status;
};
export type Reading = Record<string, unknown>;
export type EventDetail = {
  event_id: string;
  status: Status;
  attempts: number;
  warnings: string[];
  next_retry_at: string | null;
  last_error: string | null;
  last_error_code: string | null;
  data: { sensor: Reading; location: Reading } | null;
};
type Fault = {
  code: string;
  path: string;
  message: string;
  request_id: string;
};
export type Result<T> = { http: number; ms: number } & (
  | { ok: true; value: T }
  | { ok: false; fault: Fault }
);
const base = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");
export const endpoint = base + "/api/webhook/tive";

async function request<T>(
  path: string,
  key: string,
  signal: AbortSignal,
  body?: string,
): Promise<Result<T>> {
  const start = performance.now();
  const headers: Record<string, string> = { "X-API-Key": key };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(base + path, {
    headers,
    method: body === undefined ? "GET" : "POST",
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    body,
    redirect: "error",
    cache: "no-store",
    credentials: "omit",
  });
  const value = await response.json();
  const meta = {
    http: response.status,
    ms: Math.round(performance.now() - start),
  };
  return response.ok
    ? { ...meta, ok: true, value }
    : { ...meta, ok: false, fault: value };
}

export function post(body: string, key: string, signal: AbortSignal) {
  return request<Receipt>("/api/webhook/tive", key, signal, body);
}

export function terminal(status: Status) {
  return status === "completed" || status === "dead_letter";
}

export async function poll(
  id: string,
  key: string,
  signal: AbortSignal,
  onUpdate: (event: EventDetail) => void,
) {
  const path = "/api/events/" + encodeURIComponent(id);
  for (let attempt = 0; attempt < 18; attempt++) {
    if (attempt)
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(
          () => {
            signal.removeEventListener("abort", cancel);
            resolve();
          },
          Math.min(300 * 2 ** attempt, 3000),
        );
        function cancel() {
          clearTimeout(timer);
          reject(signal.reason);
        }
        signal.addEventListener("abort", cancel, { once: true });
      });
    signal.throwIfAborted();
    const result = await request<EventDetail>(path, key, signal);
    if (!result.ok) {
      if (result.http === 503) continue;
      return result;
    }
    signal.throwIfAborted();
    onUpdate(result.value);
    if (terminal(result.value.status)) return result;
  }
  return null;
}
