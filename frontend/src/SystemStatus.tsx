import { useEffect, useState } from "react";

type Status = "checking" | "ready" | "unavailable";

const apiStatusText: Record<Status, string> = {
  checking: "Đang kiểm tra kết nối…",
  ready: "Spring Boot và PostgreSQL đã sẵn sàng.",
  unavailable: "Chưa sẵn sàng. Kiểm tra Spring Boot và PostgreSQL.",
};

const aiStatusText: Record<Status, string> = {
  checking: "Đang kiểm tra kết nối…",
  ready: "Spring Boot đã kết nối được với FastAPI.",
  unavailable: "Chưa kết nối được với dịch vụ AI.",
};

export function SystemStatus() {
  const [apiStatus, setApiStatus] = useState<Status>("checking");
  const [aiStatus, setAiStatus] = useState<Status>("checking");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const deadline = AbortSignal.timeout(5000);
    const signal = AbortSignal.any([controller.signal, deadline]);

    async function checkStatus(path: string, expected: string, update: (status: Status) => void) {
      try {
        const response = await fetch(path, { signal, cache: "no-store" });
        if (!response.ok) {
          throw new Error("API not ready");
        }
        const result = await response.json();
        if (!controller.signal.aborted) {
          update(result.status === expected ? "ready" : "unavailable");
        }
      } catch {
        if (!controller.signal.aborted) {
          update("unavailable");
        }
      }
    }

    void checkStatus("/api/ready", "ready", setApiStatus);
    void checkStatus("/api/ai/status", "ok", setAiStatus);
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setApiStatus("checking");
    setAiStatus("checking");
    setAttempt((previous) => previous + 1);
  }

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="font-headline-md text-headline-md text-primary">Thư viện sách thông minh</h1>
      <section className="space-y-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-6" aria-labelledby="connection-title">
        <h2 className="font-title-lg text-title-lg" id="connection-title">Trạng thái hệ thống</h2>
        <div className="space-y-2">
          <h3 className="font-label-md text-label-md">API thư viện</h3>
          <p role="status" className={apiStatus === "unavailable" ? "text-error" : "text-on-surface-variant"}>{apiStatusText[apiStatus]}</p>
          <h3 className="font-label-md text-label-md">Dịch vụ AI</h3>
          <p role="status" className={aiStatus === "unavailable" ? "text-error" : "text-on-surface-variant"}>{aiStatusText[aiStatus]}</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <button className="rounded-lg bg-primary-container px-4 py-2 text-on-primary disabled:opacity-50" type="button" onClick={retry} disabled={apiStatus === "checking" || aiStatus === "checking"}>
            Kiểm tra lại
          </button>
          <a className="text-primary underline" href="/docs">Tài liệu API</a>
        </div>
      </section>
    </main>
  );
}
