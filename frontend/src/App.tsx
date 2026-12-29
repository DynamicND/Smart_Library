import { useEffect, useRef, useState } from "react";
import type { Library } from "./library";
import { ApiError, message, request, type Mutation, type User } from "./api";
import { useInbox } from "./ReaderAccount";
import { ReaderArea, resetCatalogPosition } from "./ReaderArea";
import { Community, resetCommunityPosition } from "./Community";
import { StaffArea } from "./StaffArea";
import { SystemStatus } from "./SystemStatus";
import { Login } from "./stitch/Login";
import { ReaderShell, StaffShell } from "./stitch/Shell";


export function App() {
  const [path, setPath] = useState(() => location.hash.slice(1) || "/dang-nhap");
  const [user, setUser] = useState<User | null>();
  const [db, setDb] = useState<Library>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const role = user?.role;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);
  const inbox = useInbox(role === "reader" && !!db, db, path);

  useEffect(() => {
    const sync = () => setPath(location.hash.slice(1) || "/dang-nhap");
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    request<User>("/auth/session", "GET", undefined, controller.signal)
      .then((identity) => {
        setUser(identity);
        if (path === "/dang-nhap") location.hash = identity.role === "staff" ? "/thu-thu" : "/danh-muc";
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setUser(null);
          if (!(failure instanceof ApiError && failure.status === 401)) setError(message(failure));
        }
      });
    return () => controller.abort();
    // Restore the server session once on entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refresh() {
    try {
      setDb(await request<Library>("/library"));
      setError("");
    } catch (failure) {
      setError(message(failure));
      if (failure instanceof ApiError && failure.status === 401) setUser(null);
    }
  }
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    request<Library>("/library", "GET", undefined, controller.signal)
      .then(setDb).catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(message(failure));
          if (failure instanceof ApiError && failure.status === 401) setUser(null);
        }
      });
    return () => controller.abort();
  }, [user]);

  const mutate: Mutation = async <T,>(method: "POST" | "PUT", target: string, body?: object) => {
    if (pending.current) throw new Error("Đang xử lý thao tác trước. Vui lòng đợi.");
    pending.current = true;
    setBusy(true);
    try {
      const result = await request<T>("/library" + target, method, body);
      await refresh();
      return result;
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) setUser(null);
      if (failure instanceof ApiError && failure.status === 409) await refresh();
      throw failure;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  async function login(username: string, password: string) {
    resetCatalogPosition();
    resetCommunityPosition();
    const identity = await request<User>("/auth/login", "POST", { username, password });
    setError("");
    setDb(undefined);
    setUser(identity);
    location.hash = identity.role === "staff" ? "/thu-thu" : "/danh-muc";
  }
  async function logout() {
    resetCatalogPosition();
    resetCommunityPosition();
    try {
      await request("/auth/logout", "POST");
      setDb(undefined);
      setUser(null);
      location.hash = "/dang-nhap";
    } catch (failure) {
      setError(message(failure));
    }
  }
  if (path === "/he-thong") return <><div className="mx-auto max-w-3xl p-4 text-primary underline"><a href="#/dang-nhap">Quay lại thư viện</a></div><SystemStatus /></>;
  if (user === undefined) return <main className="mx-auto max-w-7xl p-6"><p role="status">Đang kiểm tra phiên đăng nhập…</p></main>;
  if (!user || !role || path === "/dang-nhap") return <Login login={login} initialError={error} />;
  if (path.startsWith("/thu-thu") !== (role === "staff")) {
    return <main className="mx-auto max-w-7xl p-6"><h1>Trang này dành cho vai trò khác</h1><a href={role === "staff" ? "#/thu-thu" : "#/danh-muc"}>Về trang của tôi</a></main>;
  }
  const Shell = role === "staff" ? StaffShell : ReaderShell;
  return <Shell path={path} account={{ unread: inbox.unread, username: user.username, busy, refresh, logout }}>
    {error && <div className="m-4 rounded-lg bg-error-container p-4 text-on-error-container" role="alert">{error} <button onClick={refresh} className="underline">Tải lại dữ liệu</button></div>}
    {db ? (path.startsWith("/goc-ban-doc") || path.startsWith("/thu-thu/goc-ban-doc") || path === "/thu-thu/kiem-duyet"
      ? <Community key={path} path={path} db={db} user={user} />
      : role === "staff"
      ? <StaffArea key={path} path={path} db={db} mutate={mutate} busy={busy} />
      : <ReaderArea inbox={inbox} key={path} path={path} db={db} user={user} mutate={mutate} busy={busy} />)
      : !error && <main className="mx-auto max-w-7xl p-6"><p role="status">Đang tải dữ liệu thư viện…</p></main>}
  </Shell>;
}
