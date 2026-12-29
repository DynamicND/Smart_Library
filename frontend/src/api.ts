import type { Role } from "./library";

export type User = { username: string; role: Role; readerId: string | null };
export type Mutation = <T = void>(method: "POST" | "PUT", path: string, body?: object) => Promise<T>;

export class ApiError extends Error {
  constructor(public status: number, detail: string) {
    super(detail);
  }
}

export function message(error: unknown) {
  return error instanceof Error ? error.message : "Không thể kết nối máy chủ.";
}

export async function request<T>(path: string, method = "GET", body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api" + path, {
    method, signal, cache: "no-store", credentials: "same-origin",
    headers: method === "GET" ? {} : { "X-Library-Request": "1", "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch((error: unknown) => {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "Không thể kết nối Spring Boot. Vui lòng thử lại.");
  });
  const payload = response.headers.get("content-type")?.includes("application/json") ? await response.json() : undefined;
  if (!response.ok) throw new ApiError(response.status, payload?.detail ?? "Yêu cầu không thành công.");
  return payload as T;
}
