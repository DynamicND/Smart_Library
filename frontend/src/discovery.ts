import { useEffect, useState } from "react";
import { ApiError, request } from "./api";
import type { Library } from "./library";

type Result<T> =
  | { state: "idle" | "loading" | "error" }
  | { state: "ready"; value: T };

export type Ranking = { bookIds: string[]; method: "embedding" | "lexical" | "none" };
export type Summary = { summary: string; source: string };
export type Recommendations = Ranking & { reasons: Record<string, string>; status: "ready" | "disabled" | "no_history" | "no_match" };

export function useDiscovery<T>(path: string | null, db: Library, body?: string, attempt = 0): Result<T> {
  const [settled, setSettled] = useState<{ path: string; db: Library; body?: string; attempt: number; result: Result<T> }>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8500)]);
    const complete = (result: Result<T>) => {
      if (!controller.signal.aborted) setSettled({ path, db, body, attempt, result });
    };
    request<T>(path, body ? "POST" : "GET", body ? JSON.parse(body) : undefined, signal)
      .then((value) => complete({ state: "ready", value }))
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) {
          if (!controller.signal.aborted) location.reload();
        } else {
          complete({ state: "error" });
        }
      });
    return () => controller.abort();
  }, [path, db, body, attempt]);

  if (!path) return { state: "idle" };
  if (settled?.path === path && settled.db === db && settled.body === body && settled.attempt === attempt) {
    return settled.result;
  }
  return { state: "loading" };
}

