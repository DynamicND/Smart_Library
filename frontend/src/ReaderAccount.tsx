import { CommunitySettings } from "./Community";
import { useEffect, useState } from "react";
import { cardStatus, shortDate, type Reader, type Book } from "./library";
import { ApiError, message, request, type Mutation } from "./api";

type Reminder = { id: number; title: string; loanId: string; due: string; read: boolean; kind: "UPCOMING" | "DUE" | "OVERDUE" };
const labels = { UPCOMING: "Sắp đến hạn", DUE: "Đến hạn", OVERDUE: "Quá hạn" };

export function Profile({reader, books, remove, error}: {reader: Reader; books: Pick<Book,"id"|"title"|"active">[]; remove: (id: string) => void; error: string}) {
  return <main className="mx-auto max-w-3xl px-4 py-8 pb-32">
    <h1 className="text-headline-md font-headline-md mb-6">Hồ sơ của tôi</h1>
    <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-6">
      <h2 className="font-title-lg text-title-lg text-primary">{reader.name}</h2>
      <dl className="mt-5 divide-y divide-outline-variant">
        {Object.entries({"Mã thẻ": reader.id, "Trạng thái": cardStatus(reader), "Hạn thẻ": shortDate(reader.expiry),
          "Gợi ý cá nhân": reader.personalized ? "Đã bật" : "Đã tắt"}).map(([label,value]) =>
          <div key={label} className="flex flex-wrap justify-between gap-2 py-3">
            <dt className="text-on-surface-variant">{label}</dt><dd className="font-semibold break-all">{value}</dd>
          </div>)}
      </dl>
      <p className="mt-4 text-on-surface-variant">Để cập nhật hồ sơ hoặc gia hạn thẻ, hãy liên hệ thủ thư tại quầy.</p>
      <div className="mt-5 flex flex-wrap gap-5 text-primary underline">
        <a href="#/lich-su">Tùy chọn gợi ý sách</a><a href="#/thong-bao">Thông báo của tôi</a>
      </div>
    </section>
    <section className="mt-6 rounded-xl border border-outline-variant bg-surface-container-lowest p-6">
      <h2 className="text-xl font-semibold">Danh sách muốn đọc</h2>
      <p className="mt-1 text-sm text-on-surface-variant">Danh sách riêng của tài khoản, đồng bộ trên các thiết bị.</p>
      {error && <p role="alert" className="text-error">{error}</p>}
      {!books.length && <p className="mt-4">Chưa có sách đã lưu.</p>}
      {books.map(book => <div key={book.id} className="mt-3 flex items-center justify-between gap-3 border-t border-outline-variant pt-3">
        {book.active ? <a className="min-w-0 break-words text-primary hover:underline"
          href={"#/sach/" + encodeURIComponent(book.id) + "?from=/ho-so"}>{book.title}</a>
          : <span className="min-w-0 break-words">{book.title} · Ngừng lưu hành</span>}
        <button className="shrink-0 py-3 text-sm text-primary underline" onClick={() => remove(book.id)}>Bỏ lưu</button>
      </div>)}
    </section>
    <CommunitySettings/>
  </main>;
}

export function useInbox(enabled: boolean, refreshKey: unknown, path: string) {
  const [items, setItems] = useState<Reminder[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    if (!enabled) { setItems(undefined); setError(""); return; }
    const controller = new AbortController();
    const {signal} = controller;
    let timer: number;
    async function load() {
      try {
        const notices = await request<Reminder[]>("/library/me/reminders","GET",undefined,signal);
        if (!signal.aborted) { setItems(notices); setError(""); }
      } catch (e) {
        if (signal.aborted) return;
        if (e instanceof ApiError && e.status === 401) location.reload();
        setError(message(e));
      }
      if (!signal.aborted) timer = window.setTimeout(load, 60000);
    }
    void load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [enabled,refreshKey,path]);
  return {items, error, unread: items?.filter(item => !item.read).length ?? 0};
}

export function Inbox({inbox, busy, mutate}: {inbox: ReturnType<typeof useInbox>; busy: boolean; mutate: Mutation}) {
  const [failure,setFailure] = useState("");
  async function markRead(id: number) {
    setFailure("");
    try { await mutate("PUT", "/me/reminders/"+id+"/read"); }
    catch (e) { setFailure(message(e)); }
  }
  return <main className="mx-auto max-w-3xl px-4 py-8 pb-32">
    <h1 className="text-headline-md font-headline-md">Thông báo của tôi</h1>
    <p className="mt-2 mb-6 text-on-surface-variant">Nhắc lúc 08:00 trước hạn 2 ngày, vào ngày đến hạn và ngày đầu quá hạn.</p>
    {(failure || inbox.error) && <p role="alert" className="text-error">{failure || inbox.error}</p>}
    {!inbox.error && !inbox.items && <p role="status">Đang tải thông báo…</p>}
    {inbox.items?.length === 0 && <p className="p-6 rounded-xl bg-surface-container-low">Bạn chưa có thông báo nhắc hạn.</p>}
    {inbox.items?.map(n => <article key={n.id} className="mb-3 p-5 rounded-xl border border-outline-variant bg-surface-container-lowest">
      <div className="flex flex-wrap justify-between gap-2">
        <span className={n.kind === "OVERDUE" ? "text-error" : "text-primary"}>{labels[n.kind]}</span>
        <span className="text-sm">{n.read ? "Đã đọc" : "● Chưa đọc"}</span>
      </div>
      <h2 className="font-title-lg text-title-lg mt-2">{n.title}</h2>
      <p className="break-all text-sm">Hạn trả {shortDate(n.due)} · {n.loanId}</p>
      {!n.read && <button className="mt-4 text-primary underline" disabled={busy} onClick={() => markRead(n.id)}>Đánh dấu đã đọc</button>}
    </article>)}
    <a className="inline-block mt-4 text-primary underline" href="#/dang-muon">Xem sách đang mượn</a>
  </main>;
}
