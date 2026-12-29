import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { Profile, Inbox, type useInbox } from "./ReaderAccount";
import { PAGE_SIZE, pageSlice, available, copiesOf, day, normalize, opened, type Book, type Library } from "./library";
import { request, message, type Mutation, type User } from "./api";
import { CatalogDesktop, CatalogMobile, BookDetail, HistoryDesktop, HistoryMobile, LoansDesktop, LoansMobile } from "./stitch/ReaderViews";
import { useDiscovery, type Ranking, type Recommendations, type Summary } from "./discovery";
import { StitchDialog } from "./stitch/StitchDialog";

type Props = { inbox: ReturnType<typeof useInbox>; path: string; db: Library; user: User; mutate: Mutation; busy: boolean };
const desktop = window.matchMedia("(min-width: 768px)");
const catalogMedia = window.matchMedia("(min-width: 1024px)");
const subscribeCatalog = (update: () => void) => {
  catalogMedia.addEventListener("change", update);
  return () => catalogMedia.removeEventListener("change", update);
};
const subscribe = (update: () => void) => {
  desktop.addEventListener("change", update);
  return () => desktop.removeEventListener("change", update);
};

type CatalogPosition = {
  user: string | null;
  mode: "keyword" | "description";
  query: string;
  submitted: string;
  genre: string;
  availability: string;
  page: number;
  scroll: number;
};
let lastCatalog: CatalogPosition | undefined;
export function resetCatalogPosition() { lastCatalog = undefined; }

export function ReaderArea({ inbox, path, db, user, mutate, busy }: Props) {
  const wide = useSyncExternalStore(subscribe, () => desktop.matches);
  const desktopCatalog = useSyncExternalStore(subscribeCatalog, () => catalogMedia.matches);
  const isBook = path.startsWith("/sach/");
  const [saved, setSaved] = useState<{id:string; title:string; active:boolean}[]>([]);
  const [saveError, setSaveError] = useState("");
  const [saving,setSaving]=useState(false);
  useEffect(() => {
    if(!isBook && path!=="/ho-so") return;
    const controller=new AbortController();
    async function loadWishlist() {
      const entries: typeof saved=[];
      for(let page=1;;page++) {
        const response=await request<{items:typeof saved;total:number}>("/community/me/wishlist?size=50&page="+page,"GET",undefined,controller.signal);
        entries.push(...response.items);
        if(entries.length>=response.total || !response.items.length) break;
      }
      if(!controller.signal.aborted) setSaved(entries);
    }
    loadWishlist().catch(e=>{if(!controller.signal.aborted)setSaveError(message(e));});
    return ()=>controller.abort();
  },[isBook,path,user.readerId]);
  async function toggleSaved(id: string) {
    if(saving) return;
    setSaving(true);
    const enabled=!saved.some(item=>item.id===id);
    try {
      await request("/community/books/"+encodeURIComponent(id)+"/wishlist","PUT",{enabled});
      setSaved(items=>enabled && book ? [book,...items] : items.filter(item=>item.id!==id));
      setSaveError("");
    } catch(e) {setSaveError(message(e));} finally {setSaving(false);}
  }
  const previous = path === "/danh-muc" && lastCatalog?.user === user.readerId ? lastCatalog : undefined;
  const [mode, setMode] = useState<"keyword" | "description">(previous?.mode ?? "keyword");
  const [query, setQuery] = useState(previous?.query ?? "");
  const [submitted, setSubmitted] = useState(previous?.submitted ?? "");
  const [attempt, setAttempt] = useState(0);
  const [genre, setGenre] = useState(previous?.genre ?? "");
  const [availability, setAvailability] = useState(previous?.availability ?? "");
  const [error, setError] = useState("");
  const [page,setPage] = useState(previous?.page ?? 1);
  const [guide, setGuide] = useState(false);
  const reader = db.readers.find(({ id }) => id === user.readerId);
  const publicBooks = db.books.filter((book) => book.active);
  const book = isBook ? publicBooks.find((item) => encodeURIComponent(item.id) === path.split("/")[2].split("?")[0]) : undefined;
  const hasCopy = (id: string) => copiesOf(db, id).some((copy) => available(db, copy));
  const inLibrary = publicBooks.filter((item) => hasCopy(item.id));
  const descriptionSearch = path === "/danh-muc" && mode === "description" && submitted !== "";
  const ranking = useDiscovery<Ranking>(descriptionSearch ? "/ai/search" : null, db,
    descriptionSearch ? JSON.stringify({ query: submitted, genre, availability }) : undefined, attempt);
  const params = new URLSearchParams({ q: submitted, genre, availability, page: String(page), size: String(PAGE_SIZE) });
  const catalog = useDiscovery<{items: Book[]; total: number}>(
    path === "/danh-muc" && !descriptionSearch ? "/library/catalog?" + params : null, db);
  useEffect(() => {
    if (catalog.state === "ready" && page > 1 && !catalog.value.items.length)
      setPage(Math.max(1,Math.ceil(catalog.value.total/PAGE_SIZE)));
  }, [catalog, page]);
  const [restoreScroll, setRestoreScroll] = useState<number | undefined>(previous?.scroll);
  useEffect(() => {
    if (path !== "/danh-muc") {
      if (!isBook) lastCatalog = undefined;
      return;
    }
    lastCatalog = undefined;
    const remember = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('a[href^="#/sach/"]')) {
        lastCatalog = { user: user.readerId, mode, query, submitted, genre, availability, page, scroll: window.scrollY };
      }
    };
    const main = document.querySelector(".reader-catalog");
    main?.addEventListener("click", remember, true);
    return () => main?.removeEventListener("click", remember, true);
  }, [path, isBook, user.readerId, mode, query, submitted, genre, availability, page]);
  useEffect(() => {
    if (restoreScroll === undefined || catalog.state === "loading" || ranking.state === "loading") return;
    const frame = requestAnimationFrame(() => {
      window.scrollTo(0, restoreScroll);
      setRestoreScroll(undefined);
    });
    return () => cancelAnimationFrame(frame);
  }, [restoreScroll, catalog.state, ranking.state]);
  const summary = useDiscovery<Summary>(book ? "/ai/books/" + encodeURIComponent(book.id) + "/summary" : null, db);
  const recommendations = useDiscovery<Recommendations>(
    path === "/lich-su" ? "/ai/recommendations" : null, db);

  if (!reader) return <p className="p-6 text-error" role="alert">Không tìm thấy hồ sơ độc giả của tài khoản này.</p>;

  if (path === "/ho-so") return <Profile reader={reader} books={saved}
    remove={toggleSaved} error={saveError} />;
  if (path === "/thong-bao") return <Inbox inbox={inbox} busy={busy} mutate={mutate} />;
  if (path === "/dang-muon") {
    const Loans = wide ? LoansDesktop : LoansMobile;
    const items = db.loans.filter(opened).sort((a, b) => a.due.localeCompare(b.due));
    return <>
      <Loans db={db} items={items} overdue={items.filter((loan) => loan.due < day()).length} guide={() => setGuide(true)} />
      {guide && <StitchDialog title="Hướng dẫn gia hạn tại quầy" dismiss={() => setGuide(false)}>
        <p>Mang sách và thẻ độc giả đến quầy để thủ thư kiểm tra điều kiện gia hạn. Phiếu đủ điều kiện có thể được gia hạn một lần, thêm 7 ngày.</p>
      </StitchDialog>}
    </>;
  }

  if (path === "/lich-su") {
    const History = wide ? HistoryDesktop : HistoryMobile;
    const items = db.loans.filter((loan) => loan.returned).sort((a, b) => b.returned!.localeCompare(a.returned!));
    const suggested = recommendations.state === "ready" ? recommendations.value : undefined;
    const recommended = orderedBooks(suggested?.bookIds ?? [], inLibrary);
    const note = recommendations.state === "loading" ? "Đang tải gợi ý…" :
      recommendations.state === "error" ? "Không tải được gợi ý. Hãy thử làm mới dữ liệu." :
      suggested?.status === "no_history" ? "Cần trả ít nhất hai đầu sách khác nhau để nhận gợi ý cá nhân." :
      suggested?.status === "no_match" ? "Chưa có gợi ý cá nhân phù hợp." : "";
    async function toggle() {
      if (!reader) return;
      setError("");
      try { await mutate("PUT", "/preference", { enabled: !reader.personalized }); }
      catch (failure) { setError(message(failure)); }
    }
    return <History db={db} items={items} books={recommended} reasons={suggested?.reasons ?? {}}
      heading={suggested?.status === "ready" ? "Gợi ý từ sách bạn đã trả" : "Sách phổ biến trong 30 ngày"}
      note={note}
      personalized={reader.personalized} busy={busy} toggle={toggle}
      error={error && <p className="text-error" role="alert">{error}</p>} />;
  }

  if (isBook) {

    if (!book) return <Missing title="Không tìm thấy sách" />;
    const result = summary.state === "ready" ? summary.value : undefined;
    const text = summary.state === "loading" ? "Đang tóm tắt từ mô tả sách…" :
      summary.state === "error" ? "Dịch vụ tóm tắt đang gián đoạn. Bạn có thể đọc phần giới thiệu sách." :
      result?.summary || "Chưa có mô tả để tóm tắt.";
    const from = new URLSearchParams(path.split("?")[1]).get("from");
    const article = from && /^\/goc-ban-doc\/bai\/[a-zA-Z0-9_-]+$/.test(from);
    const back = article ? {href: "#" + from, label: "Quay lại bài viết"}
      : from === "/ho-so" ? {href: "#/ho-so", label: "Quay lại hồ sơ"}
      : from === "/lich-su" ? {href: "#/lich-su", label: "Quay lại lịch sử"}
      : {href: "#/danh-muc", label: "Quay lại danh mục"};
    return <BookDetail back={back} saving={saving} saved={saved.some(item=>item.id===book.id)} toggleSaved={() => toggleSaved(book.id)}
      saveError={saveError} db={db} book={book} summary={text} summarySource={result?.source}
      related={inLibrary.filter((item) => item.id !== book.id && item.genre === book.genre).slice(0, 4)} />;
  }

  if (path !== "/danh-muc") return <Missing title="Không tìm thấy trang" />;
  const Catalog = desktopCatalog ? CatalogDesktop : CatalogMobile;
  const aiNote = ranking.state === "loading" ? "Đang tìm sách phù hợp với mô tả…" :
    ranking.state === "error" ? "Tìm theo mô tả đang gián đoạn. Đang hiển thị kết quả khớp tên sách, tác giả hoặc ISBN." :
    ranking.state === "ready" && ranking.value.method === "lexical" ? "Tìm ngữ nghĩa đang gián đoạn. Kết quả tạm thời dựa trên từ khóa." :
    ranking.state === "ready" && !ranking.value.bookIds.length ? "Hãy thử mô tả thêm chủ đề, nhân vật hoặc bối cảnh." :
    ranking.state === "ready" ? "Kết quả xếp theo mức độ phù hợp với mô tả." :
      "Nhập chủ đề, bối cảnh hoặc nội dung bạn nhớ về cuốn sách.";
  const search = normalize(submitted);
  const filtered = publicBooks.filter((item) =>
    (!genre || item.genre === genre) && (!availability || hasCopy(item.id) === (availability === "available")));
  const books = ranking.state === "ready" ? orderedBooks(ranking.value.bookIds, filtered) :
    ranking.state === "loading" ? [] :
    filtered.filter((item) => normalize([item.title, item.author, item.isbn].join(" ")).includes(search));
  const total = catalog.state === "ready" ? catalog.value.total : books.length;
  const pages = Math.max(1,Math.ceil(total/PAGE_SIZE));
  const pending = catalog.state === "loading" || ranking.state === "loading";
  const visible = catalog.state === "ready" ? catalog.value.items : pageSlice(books,page);
  const move = (next: number) => { setPage(next); window.scrollTo({top:0}); };
  const pager = <div className="pb-6">
    {pending && <p role="status">Đang tải danh mục…</p>}
    {catalog.state === "error" && <p role="alert">Đang hiển thị danh mục từ lần tải gần nhất.</p>}
    {!pending && (pages > 1 || page > 1) && <nav aria-label="Phân trang danh mục" className="flex justify-center items-center gap-4 my-4">
      <button className="rounded-lg border p-2 text-primary disabled:opacity-40" disabled={page<=1} onClick={() => move(Math.min(page-1,pages))}>Trước</button>
      <span aria-live="polite">Trang {page} / {pages}</span>
      <button className="rounded-lg border p-2 text-primary disabled:opacity-40" disabled={page>=pages} onClick={() => move(page+1)}>Sau</button>
    </nav>}
  </div>;
  const genres = [...new Set(publicBooks.map((book) => book.genre))].sort((a, b) => a.localeCompare(b, "vi"));
  function submit(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setSubmitted(query.trim());
    setAttempt((previous) => previous + 1);
  }
  function changeMode(next: typeof mode) {
    if (next === mode) return;
    setPage(1);
    setMode(next);
    setSubmitted("");
  }
  function reset() { setPage(1); setQuery(""); setSubmitted(""); setGenre(""); setAvailability(""); }
  return <Catalog db={db} books={pending ? [] : visible} total={total} pager={pager} mode={mode} setMode={changeMode} query={query} setQuery={setQuery} submit={submit}
    genre={genre} setGenre={value => { setPage(1); setGenre(value); }} genres={genres} availability={availability} setAvailability={value => { setPage(1); setAvailability(value); }} reset={reset} aiNote={aiNote} pending={pending} />;
}

function orderedBooks(ids: string[], books: Book[]) {
  const byId = new Map(books.map((item) => [item.id, item]));
  return ids.flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
}

function Missing({ title }: { title: string }) {
  return <main className="mx-auto max-w-7xl px-4 py-8 md:px-8"><h1 className="mb-3 font-headline-md text-headline-md">{title}</h1><a className="text-primary underline" href="#/danh-muc">Về danh mục</a></main>;
}

