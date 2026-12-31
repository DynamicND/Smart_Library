import type { FormEvent, ReactNode } from "react";
import {
  available,
  copyStatus,
  cardStatus,
  copiesOf,
  day,
  loanStatus,
  opened,
  shortDate,
  titleOf,
  type Book,
  type Copy,
  type Library,
  type Loan,
  type Reader,
} from "../library";
import { emptyRow, pillClass } from "./shared";

// Markup from the four librarian Stitch exports. Values and actions come from React controllers.

export function CounterLoan({ db, loan }: { db: Library; loan: Loan }) {
  return (
    <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant">
      <div className="flex items-start justify-between gap-2">
        <div className="font-label-md text-label-md text-on-surface">
          {titleOf(db, loan.copy)}
        </div>
        <span className={pillClass(loanStatus(loan))}>{loanStatus(loan)}</span>
      </div>
      <div className="font-mono-sm text-mono-sm text-on-surface-variant mt-1">
        {loan.copy}
      </div>
      <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-outline-variant font-body-sm text-body-sm text-on-surface-variant">
        <span>Hạn trả</span>
        <span className="font-mono-sm text-mono-sm text-on-surface">
          {shortDate(loan.due)}
        </span>
      </div>
    </div>
  );
}

type CounterProps = {
  db: Library;
  mode: "borrow" | "return";
  changeMode: (value: "borrow" | "return") => void;
  card: string;
  setCard: (value: string) => void;
  barcode: string;
  setBarcode: (value: string) => void;
  reader?: Reader;
  found?: Copy;
  condition: Copy["condition"];
  setCondition: (value: Copy["condition"]) => void;
  busy: boolean;
  feedback: ReactNode;
  reset: () => void;
  preview: (event: FormEvent<HTMLFormElement>) => void;
};

export function CounterView({
  db,
  mode,
  changeMode,
  card,
  setCard,
  barcode,
  setBarcode,
  reader,
  found,
  condition,
  setCondition,
  busy,
  feedback,
  reset,
  preview,
}: CounterProps) {
  const book = db.books.find(({ id }) => id === found?.bookId);
  const openLoans = reader
    ? db.loans.filter((loan) => loan.reader === reader.id && opened(loan))
    : [];
  return (
    <main className="flex-1 min-w-0 px-4 md:px-8 py-5 md:py-8 max-w-[1216px] mx-auto w-full">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-outline-variant mb-8">
        <div>
          <h1 className="font-headline-md text-headline-md text-on-surface">
            Quầy mượn trả
          </h1>
          <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
            Quét mã thẻ độc giả và mã vạch bản sách để thực hiện giao dịch
            nhanh.
          </p>
        </div>
        <div
          aria-label="Chế độ quầy"
          className="inline-flex p-1 rounded-xl bg-surface-container border border-outline-variant self-start"
          role="tablist"
        >
          <button
            aria-selected={mode === "borrow"}
            className="px-5 py-2 rounded-lg font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors aria-selected:border aria-selected:border-outline-variant aria-selected:bg-surface-container-lowest aria-selected:text-primary"
            id="tab-borrow"
            role="tab"
            type="button"
            onClick={() => changeMode("borrow")}
          >
            Mượn sách
          </button>
          <button
            aria-selected={mode === "return"}
            className="px-5 py-2 rounded-lg font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors aria-selected:border aria-selected:border-outline-variant aria-selected:bg-surface-container-lowest aria-selected:text-primary"
            id="tab-return"
            role="tab"
            type="button"
            onClick={() => changeMode("return")}
          >
            Trả sách
          </button>
        </div>
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h2
              className="font-title-lg text-title-lg text-on-surface"
              id="form-title"
            >
              {mode === "borrow"
                ? "Thông tin giao dịch mượn"
                : "Thông tin giao dịch trả"}
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container-low border border-outline-variant font-mono-sm text-mono-sm text-on-surface-variant">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[16px] text-primary"
              >
                barcode_scanner
              </span>
              <span>Sẵn sàng quét</span>
            </span>
          </div>
          <form className="space-y-6" id="circulation-form" onSubmit={preview}>
            {mode === "borrow" && (
              <div>
                <label
                  className="block font-label-md text-label-md text-on-surface mb-2"
                  htmlFor="reader-id"
                >
                  Mã thẻ độc giả
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative flex-1">
                    <span
                      aria-hidden="true"
                      className="material-symbols-outlined text-[20px] text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    >
                      badge
                    </span>
                    <input
                      autoComplete="off"
                      className="w-full h-11 pl-11 pr-4 rounded-lg bg-surface-container-lowest border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary font-mono-md text-mono-md text-on-surface transition-colors"
                      id="reader-id"
                      placeholder="Quét hoặc nhập mã thẻ..."
                      type="text"
                      value={card}
                      onChange={(event) =>
                        setCard(event.target.value.toUpperCase().trim())
                      }
                      required
                    />
                  </div>
                  {reader && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary-fixed text-on-primary-fixed-variant font-label-sm text-label-sm shrink-0">
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined text-[16px]"
                      >
                        check_circle
                      </span>
                      <span>{cardStatus(reader)}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            <div>
              <label
                className="block font-label-md text-label-md text-on-surface mb-2"
                htmlFor="book-barcode"
              >
                Mã vạch bản sách
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[20px] text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                >
                  qr_code_scanner
                </span>
                <input
                  autoComplete="off"
                  className="w-full h-11 pl-11 pr-4 rounded-lg bg-surface-container-lowest border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary font-mono-md text-mono-md text-on-surface transition-colors"
                  id="book-barcode"
                  placeholder="Quét mã vạch trên nhãn sách..."
                  type="text"
                  value={barcode}
                  onChange={(event) =>
                    setBarcode(event.target.value.toUpperCase().trim())
                  }
                  required
                />
              </div>
              {found && (
                <div className="flex-wrap mt-3 p-4 rounded-xl bg-surface-container-low border border-outline-variant flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-14 rounded-lg bg-secondary-container border border-outline-variant flex items-center justify-center shrink-0 text-primary">
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined text-[22px]"
                      >
                        book_2
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="font-title-md text-title-md text-on-surface truncate">
                        {titleOf(db, found.barcode)}
                      </div>
                      <div className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                        {(book?.author ? book.author + " · " : "") +
                          found.barcode}
                      </div>
                      <div className="flex items-center gap-3 mt-2">
                        <span className="inline-flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant">
                          <span
                            aria-hidden="true"
                            className="material-symbols-outlined text-[15px]"
                          >
                            shelves
                          </span>
                          <span>
                            Vị trí:
                            <strong className="font-medium text-on-surface">
                              {found.shelf}
                            </strong>
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                  <span
                    className={pillClass(
                      copyStatus(db, found),
                    )}
                  >
                    {copyStatus(db, found)}
                  </span>
                </div>
              )}
            </div>
            {mode === "borrow" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-outline-variant">
                <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant">
                  <div className="font-label-sm text-label-sm text-on-surface-variant">
                    Ngày mượn
                  </div>
                  <div className="font-mono-md text-mono-md text-on-surface mt-1 font-medium">
                    {shortDate(day())}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant">
                  <div className="flex items-center justify-between">
                    <span className="font-label-sm text-label-sm text-on-surface-variant">
                      Ngày phải trả (14 ngày)
                    </span>
                    <span className="font-label-sm text-label-sm text-primary">
                      Tự động tính
                    </span>
                  </div>
                  <div className="font-mono-md text-mono-md text-primary mt-1 font-semibold">
                    {shortDate(day(14))}
                  </div>
                </div>
              </div>
            )}
            {mode === "return" && (
              <label className="block font-label-md text-label-md text-on-surface">
                Tình trạng bản khi trả
                <select
                  className="mt-2 block w-full rounded-lg border-outline-variant"
                  value={condition}
                  onChange={(event) =>
                    setCondition(event.target.value as Copy["condition"])
                  }
                >
                  <option>Tốt</option>
                  <option>Hỏng</option>
                  <option>Mất</option>
                </select>
              </label>
            )}
            {feedback}
            <div className="flex items-center justify-between pt-2">
              <button
                className="h-10 px-4 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface font-label-md text-label-md hover:bg-surface-container-low transition-colors"
                type="button"
                onClick={reset}
              >
                Làm mới
              </button>
              <button
                className="h-10 px-6 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md hover:bg-primary transition-colors inline-flex items-center gap-2"
                id="submit-btn"
                type="submit"
                disabled={busy}
              >
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px]"
                >
                  check_circle
                </span>
                <span>Kiểm tra giao dịch</span>
              </button>
            </div>
          </form>
        </section>
        <aside className="lg:col-span-4 space-y-6">
          {!reader && (
            <p className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5 text-body-sm text-on-surface-variant">
              Thông tin độc giả hiện khi nhập mã thẻ hoặc tìm thấy phiếu đang
              mở.
            </p>
          )}
          {reader && (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-outline-variant">
                <div>
                  <div className="font-label-sm text-label-sm text-on-surface-variant">
                    Thông tin độc giả
                  </div>
                  <h3 className="font-title-lg text-title-lg text-on-surface mt-0.5">
                    {reader.name}
                  </h3>
                  <div className="font-mono-sm text-mono-sm text-on-surface-variant mt-1">
                    {reader.id}
                  </div>
                </div>
                <span className={pillClass(cardStatus(reader))}>
                  {cardStatus(reader)}
                </span>
              </div>
              <div className="pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Hạn mức mượn
                  </span>
                  <span className="font-label-md text-label-md text-on-surface">
                    Đang mượn
                    <span className="font-mono-md text-mono-md text-primary font-semibold">
                      {openLoans.length + "/3"}
                    </span>
                    cuốn
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                  <div className="h-full bg-primary-container rounded-full"></div>
                </div>
              </div>
            </div>
          )}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-title-md text-title-md text-on-surface">
                Phiếu đang mở
              </h3>
              <span className="px-2 py-0.5 rounded-lg bg-surface-container font-mono-sm text-mono-sm text-on-surface-variant">
                {openLoans.length}
              </span>
            </div>
            <div className="space-y-3">
              {openLoans.length === 0 && (
                <p className="text-body-sm text-on-surface-variant">
                  Không có phiếu đang mở.
                </p>
              )}
              {openLoans.map((loan) => (
                <CounterLoan key={loan.id} db={db} loan={loan} />
              ))}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

export function BookRow({
  db,
  book,
  activeId,
  select,
}: {
  db: Library;
  book: Book;
  activeId?: string;
  select: () => void;
}) {
  const copies = copiesOf(db, book.id);
  return (
    <tr
      className="hover:bg-surface-container-low data-[selected=true]:bg-surface-container-low"
      data-selected={book.id === activeId}
    >
      <td className="py-3.5 px-4 font-mono-sm text-mono-sm text-on-surface-variant whitespace-nowrap">
        {book.isbn || "—"}
      </td>
      <td className="py-3.5 px-4">
        <div className="font-title-md text-title-md text-on-surface">
          {book.title}
        </div>
        <div className="font-body-sm text-body-sm text-on-surface-variant">
          {book.active ? book.author : book.author + " · Ngừng lưu hành"}
        </div>
      </td>
      <td className="py-3.5 px-4 font-body-sm text-body-sm text-on-surface-variant whitespace-nowrap">
        {book.genre}
      </td>
      <td className="py-3.5 px-4 font-mono-sm text-mono-sm text-on-surface text-right whitespace-nowrap">
        {(book.active
          ? copies.filter((copy) => available(db, copy)).length
          : 0) +
          " / " +
          copies.length}
      </td>
      <td className="py-3.5 px-4 text-right whitespace-nowrap">
        <div className="inline-flex items-center gap-2">
          <button
            className="font-label-sm text-label-sm text-primary hover:underline"
            type="button"
            onClick={select}
            aria-pressed={book.id === activeId}
          >
            Xem bản sao
          </button>
        </div>
      </td>
    </tr>
  );
}

export function CopyRow({ copy, active, retireCopy }: { copy: Copy; active: boolean; retireCopy: (barcode: string) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-surface-container-lowest">
      <div className="flex flex-col gap-0.5 min-w-0">
        <span className="break-all font-mono-md text-mono-md text-on-surface">
          {copy.barcode}
        </span>
        <span className="font-body-sm text-body-sm text-on-surface-variant">
          {copy.shelf}
        </span>
      </div>
      <span
        className={pillClass(
          !active
            ? "Ngừng lưu hành"
            : copy.borrowed
              ? "Đang mượn"
              : copy.condition === "Tốt"
                ? "Sẵn sàng"
                : copy.condition,
        )}
      >
        {!active
          ? "Ngừng lưu hành"
          : copy.borrowed
            ? "Đang mượn"
            : copy.condition === "Tốt"
              ? "Sẵn sàng"
              : copy.condition}
      </span>
      {active && !copy.borrowed && <button type="button" className="text-error text-sm underline"
        aria-label={"Ngừng lưu hành bản " + copy.barcode} onClick={() => retireCopy(copy.barcode)}>Ngừng lưu hành</button>}
    </div>
  );
}

type SearchProps = {
  query: string;
  setQuery: (value: string) => void;
  filter: string;
  setFilter: (value: string) => void;
  feedback: ReactNode;
};
type InventoryProps = SearchProps & {
  retireCopy: (barcode: string) => void;
  db: Library;
  genres: string[];
  genre: string;
  setGenre: (value: string) => void;
  rows: Book[];
  selected?: Book;
  copies: Copy[];
  select: (id: string) => void;
  add: () => void;
  edit: () => void;
  addCopy: () => void;
  retire: () => void;
};

export function InventoryView({
  retireCopy,
  db,
  query,
  setQuery,
  filter,
  setFilter,
  genres,
  genre,
  setGenre,
  rows,
  selected,
  copies,
  select,
  add,
  edit,
  addCopy,
  retire,
  feedback,
}: InventoryProps) {
  const borrowed = copies.filter((copy) => copy.borrowed).length;
  return (
    <main className="flex-1 min-w-0 px-4 py-6 md:px-4 md:px-8 md:py-5 md:py-8 w-full">
      <div className="max-w-7xl mx-auto flex flex-col gap-6">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline-lg text-headline-lg text-on-surface">
              Quản lý Danh mục &amp; Bản sao
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Tra cứu đầu sách, quản lý mã vạch bản sao và tình trạng lưu hành
            </p>
          </div>
          <button
            className="inline-flex items-center justify-center gap-2 bg-primary-container hover:bg-primary text-on-primary rounded-lg h-10 px-4 font-label-md text-label-md transition-colors duration-150 shrink-0"
            type="button"
            onClick={add}
          >
            <span>Thêm đầu sách</span>
          </button>
        </header>
        <section
          aria-label="Tìm kiếm và bộ lọc"
          className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 bg-surface-container-lowest border border-outline-variant rounded-xl p-3"
        >
          <div className="relative flex-1 min-w-0">
            <span
              aria-hidden="true"
              className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline pointer-events-none"
              data-icon="search"
            >
              search
            </span>
            <input
              className="w-full h-10 pl-10 pr-3 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-colors"
              id="searchInput"
              placeholder="Tên sách, tác giả hoặc ISBN"
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Tìm trong danh mục"
            />
          </div>
          <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-center">
            <div className="grid min-w-0 grid-cols-[76px_minmax(0,1fr)] items-center gap-2 sm:flex">
              <label
                className="font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap"
                htmlFor="genreFilter"
              >
                Thể loại:
              </label>
              <select
                className="min-w-0 max-w-full h-10 pl-3 pr-8 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container"
                id="genreFilter"
                value={genre}
                onChange={(event) => setGenre(event.target.value)}
              >
                {["", ...genres].map((item) => (
                  <option key={item} value={item}>
                    {item || "Tất cả"}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid min-w-0 grid-cols-[76px_minmax(0,1fr)] items-center gap-2 sm:flex">
              <label
                className="font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap"
                htmlFor="statusFilter"
              >
                Trạng thái:
              </label>
              <select
                className="min-w-0 max-w-full h-10 pl-3 pr-8 bg-surface-container-lowest border border-outline-variant rounded-lg font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container"
                id="statusFilter"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="">Tất cả</option>
                <option value="available">Còn bản</option>
                <option value="empty">Hết bản</option>
                <option value="retired">Ngừng lưu hành</option>
              </select>
            </div>
          </div>
        </section>
        {feedback}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 xl:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
            <div className="divide-y divide-outline-variant xl:hidden">
              {!rows.length && <p role="status" className="p-5">Không có đầu sách phù hợp.</p>}
              {rows.map(book => {
                const stock = copiesOf(db, book.id);
                const count = stock.filter(copy => available(db, copy)).length;
                return <article key={book.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-stretch">
                  <div className="min-w-0 break-words">
                    <h3 className="font-semibold">{book.title}</h3>
                    <p className="text-sm text-on-surface-variant">{book.author} · {book.genre}</p>
                    {book.isbn && <p className="break-all text-xs text-on-surface-variant">ISBN {book.isbn}</p>}
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-3">
                    <span className="text-sm">{book.active ? count + " / " + stock.length + " bản sẵn" : "Ngừng lưu hành"}</span>
                    <button type="button" className="min-h-11 rounded-lg bg-secondary-container px-3 text-sm font-medium text-primary"
                      aria-pressed={selected?.id === book.id}
                      onClick={() => {
                        select(book.id);
                        document.getElementById("copy-panel")?.focus({preventScroll: true});
                        document.getElementById("copy-panel")?.scrollIntoView({block:"start"});
                      }}>Xem bản sao</button>
                  </div>
                </article>;
              })}
            </div>
            <div className="hidden overflow-x-auto xl:block">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface-container-low">
                    <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap">
                      Mã ISBN
                    </th>
                    <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant">
                      Tên sách &amp; Tác giả
                    </th>
                    <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap">
                      Thể loại
                    </th>
                    <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap text-right">
                      Bản sẵn / Tổng
                    </th>
                    <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap text-right">
                      Thao tác
                    </th>
                  </tr>
                </thead>
                <tbody
                  className="divide-y divide-outline-variant"
                  id="catalogTableBody"
                >
                  {rows.length === 0 &&
                    emptyRow(5, "Không có đầu sách phù hợp.")}
                  {rows.map((book) => (
                    <BookRow
                      key={book.id}
                      db={db}
                      book={book}
                      activeId={selected?.id}
                      select={() => select(book.id)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          {selected && (
            <aside
              aria-label="Chi tiết bản sao" id="copy-panel" tabIndex={-1}
              className="min-w-0 break-words lg:sticky lg:top-5 lg:col-span-5 xl:col-span-4 bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col gap-5"
            >
              <div className="flex flex-col gap-2 pb-4 border-b border-outline-variant">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-sm text-mono-sm text-on-surface-variant">
                    {"ISBN " + (selected.isbn || "—")}
                  </span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-primary-fixed text-on-primary-fixed-variant font-label-sm text-label-sm">
                    {selected.genre}
                  </span>
                </div>
                <h2 className="font-headline-sm text-headline-sm text-on-surface">
                  {selected.title}
                </h2>
                <p className="font-body-md text-body-md text-on-surface-variant">
                  {"Tác giả: " + selected.author}
                </p>
                <div className="flex items-center gap-2.5 pt-2">
                  <button
                    className="flex-1 min-h-10 py-2 px-2 bg-surface-container-lowest border border-outline-variant rounded-lg font-label-md text-label-md text-on-surface hover:bg-surface-container-low transition-colors"
                    type="button"
                    onClick={edit}
                  >
                    Sửa thông tin
                  </button>
                  {selected.active && (
                    <button
                      className="flex-1 min-h-10 py-2 px-2 bg-surface-container-low border border-outline-variant rounded-lg font-label-md text-label-md text-outline cursor-not-allowed"
                      disabled
                      type="button"
                      onClick={retire}
                    >
                      Ngừng lưu hành
                    </button>
                  )}
                </div>
              </div>
              {selected.active && borrowed > 0 && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-surface-container-low border border-outline-variant">
                  <span
                    aria-hidden="true"
                    className="material-symbols-outlined text-on-surface-variant shrink-0 mt-0.5"
                    data-icon="info"
                  >
                    info
                  </span>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {"Không thể ngừng lưu hành vì hiện còn " +
                      borrowed +
                      " bản đang được độc giả mượn."}
                  </p>
                </div>
              )}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-title-md text-title-md text-on-surface">
                    {"Danh sách bản sao (" + copies.length + ")"}
                  </h3>
                  {selected.active && (
                    <button
                      className="font-label-sm text-label-sm text-primary hover:underline"
                      type="button"
                      onClick={addCopy}
                    >
                      + Thêm bản sao
                    </button>
                  )}
                </div>
                <div className="flex flex-col divide-y divide-outline-variant border border-outline-variant rounded-lg overflow-hidden">
                  {copies.length === 0 && (
                    <p className="p-3 text-body-sm">Chưa có bản sao.</p>
                  )}
                  {copies.map((copy) => (
                    <CopyRow
                      key={copy.barcode}
                      copy={copy}
                      active={selected.active && !copy.retired} retireCopy={retireCopy}
                    />
                  ))}
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>
    </main>
  );
}

export function ReaderRow({
  db,
  item,
  selectedId,
  select,
}: {
  db: Library;
  item: Reader;
  selectedId?: string;
  select: () => void;
}) {
  return (
    <tr
      className="transition-colors hover:bg-surface-container-low/60 data-[selected=true]:bg-surface-container-low"
      data-selected={item.id === selectedId}
    >
      <td className="py-3.5 px-4 font-mono-sm text-mono-sm text-primary font-medium">
        <button
          className="text-left hover:underline"
          aria-pressed={item.id === selectedId}
          onClick={select}
        >
          {item.id}
        </button>
      </td>
      <td className="py-3.5 px-4 font-body-md text-body-md text-on-surface font-medium">
        {item.name}
      </td>
      <td className="py-3.5 px-4 font-mono-sm text-mono-sm text-on-surface-variant">
        {shortDate(item.expiry)}
      </td>
      <td className="py-3.5 px-4 font-mono-sm text-mono-sm text-on-surface text-center">
        {
          db.loans.filter((loan) => loan.reader === item.id && opened(loan))
            .length
        }
      </td>
      <td className="py-3.5 px-4">
        <span className={pillClass(cardStatus(item))}>{cardStatus(item)}</span>
      </td>
    </tr>
  );
}

function ReaderPanel({
  db,
  reader,
  loans,
  edit,
  lock,
  busy,
}: {
  db: Library;
  reader: Reader;
  loans: Loan[];
  edit: () => void;
  lock: () => void;
  busy: boolean;
}) {
  const current = loans.filter(opened);
  const returned = loans.filter((loan) => !opened(loan));
  return (
    <>
      <div className="flex items-start justify-between gap-4 border-b border-outline-variant pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-headline-sm text-headline-sm text-on-surface">
              {reader.name}
            </h3>
            <span className={pillClass(cardStatus(reader))}>
              {cardStatus(reader)}
            </span>
          </div>
          <div className="mt-1 font-mono-md text-mono-md text-primary">
            {reader.id}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 border-b border-outline-variant py-4">
        <div>
          <div className="font-label-sm text-label-sm text-on-surface-variant">
            Hạn thẻ
          </div>
          <div className="mt-0.5 font-mono-md text-mono-md text-on-surface">
            {shortDate(reader.expiry)}
          </div>
        </div>
        <div>
          <div className="font-label-sm text-label-sm text-on-surface-variant">
            Số phiếu mở
          </div>
          <div className="mt-0.5 font-mono-md text-mono-md text-on-surface">
            {current.length}/3
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-b border-outline-variant py-4">
        <button
          type="button"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 font-label-md text-label-md text-on-surface hover:bg-surface-container-low"
          onClick={edit}
        >
          <span
            className="material-symbols-outlined text-[18px]"
            aria-hidden="true"
          >
            edit
          </span>
          <span>Sửa thông tin</span>
        </button>
        <button
          type="button"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-outline-variant px-3.5 font-label-md text-label-md text-error hover:bg-error-container disabled:opacity-50"
          disabled={busy}
          onClick={lock}
        >
          <span
            className="material-symbols-outlined text-[18px]"
            aria-hidden="true"
          >
            {reader.locked ? "lock_open" : "lock"}
          </span>
          <span>{reader.locked ? "Mở khóa thẻ" : "Khóa thẻ"}</span>
        </button>
      </div>
      <div className="space-y-3 py-4">
        <h3 className="font-title-md text-title-md">Phiếu đang mở</h3>
        {current.length ? (
          current.map((loan) => (
            <CounterLoan key={loan.id} db={db} loan={loan} />
          ))
        ) : (
          <p className="text-body-sm text-on-surface-variant">
            Không có phiếu đang mở.
          </p>
        )}
      </div>
      <div className="space-y-3 border-t border-outline-variant pt-4">
        <h3 className="font-title-md text-title-md">Lịch sử đã trả</h3>
        {returned.length ? (
          returned.map((loan) => (
            <p className="text-body-sm" key={loan.id}>
              {titleOf(db, loan.copy)} · {shortDate(loan.returned!)}
            </p>
          ))
        ) : (
          <p className="text-body-sm text-on-surface-variant">
            Chưa có phiếu đã trả.
          </p>
        )}
      </div>
    </>
  );
}

type CardsProps = SearchProps & {
  db: Library;
  rows: Reader[];
  reader?: Reader;
  loans: Loan[];
  busy: boolean;
  select: (id: string) => void;
  add: () => void;
  edit: () => void;
  lock: () => void;
};

export function CardsView({
  db,
  rows,
  reader,
  loans,
  busy,
  query,
  setQuery,
  filter,
  setFilter,
  feedback,
  select,
  add,
  edit,
  lock,
}: CardsProps) {
  return (
    <main className="flex-1 min-w-0 w-full">
      <div className="max-w-7xl mx-auto px-8 py-8">
        <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-headline-lg text-headline-lg text-on-surface">
              Quản lý Độc giả &amp; Thẻ
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1">
              Tra cứu hồ sơ độc giả, cấp thẻ mới và kiểm soát trạng thái lưu
              thông
            </p>
          </div>
          <button
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md hover:bg-primary transition-colors duration-150"
            id="openNewCardModalBtn"
            type="button"
            onClick={add}
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[18px]"
            >
              add
            </span>
            <span>Cấp thẻ mới</span>
          </button>
        </header>
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[280px] max-w-md">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-on-surface-variant text-[20px] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            >
              search
            </span>
            <input
              className="w-full h-10 pl-10 pr-4 rounded-lg bg-surface-container-lowest border border-outline-variant font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container"
              id="searchInput"
              placeholder="Tìm theo mã thẻ (VD: DG-2026-0412) hoặc tên độc giả..."
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Tìm trong độc giả"
            />
          </div>
          <div
            aria-label="Lọc trạng thái thẻ"
            className="flex flex-wrap items-center gap-2"
            role="group"
          >
            <span className="font-label-sm text-label-sm text-on-surface-variant mr-1">
              Trạng thái:
            </span>
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface-variant hover:bg-surface-container-low aria-pressed:bg-primary-fixed aria-pressed:text-on-primary-fixed-variant"
              data-filter="all"
              type="button"
              onClick={() => setFilter("")}
              aria-pressed={filter === ""}
            >
              Tất cả
            </button>
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface-variant hover:bg-surface-container-low aria-pressed:bg-primary-fixed aria-pressed:text-on-primary-fixed-variant"
              data-filter="active"
              type="button"
              onClick={() => setFilter("Hoạt động")}
              aria-pressed={filter === "Hoạt động"}
            >
              Hoạt động
            </button>
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface-variant hover:bg-surface-container-low aria-pressed:bg-primary-fixed aria-pressed:text-on-primary-fixed-variant"
              data-filter="locked"
              type="button"
              onClick={() => setFilter("Đã khóa")}
              aria-pressed={filter === "Đã khóa"}
            >
              Đã khóa
            </button>
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface-variant hover:bg-surface-container-low aria-pressed:bg-primary-fixed aria-pressed:text-on-primary-fixed-variant"
              data-filter="expired"
              type="button"
              onClick={() => setFilter("Hết hạn")}
              aria-pressed={filter === "Hết hạn"}
            >
              Hết hạn
            </button>
          </div>
        </section>
        {feedback}
        <div className="grid grid-cols-12 gap-6 items-start">
          <section className="col-span-12 lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between">
              <h2 className="font-title-md text-title-md text-on-surface">
                Danh sách độc giả
              </h2>
              <span
                className="font-mono-sm text-mono-sm text-on-surface-variant"
                id="readerCount"
              >
                {rows.length + " hồ sơ"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant bg-surface-container-low">
                    <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant">
                      Mã thẻ
                    </th>
                    <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant">
                      Họ tên
                    </th>
                    <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant">
                      Hạn thẻ
                    </th>
                    <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant text-center">
                      Số phiếu mở
                    </th>
                    <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant">
                      Trạng thái thẻ
                    </th>
                  </tr>
                </thead>
                <tbody
                  className="divide-y divide-outline-variant"
                  id="readersTableBody"
                >
                  {rows.length === 0 &&
                    emptyRow(5, "Không có độc giả phù hợp.")}
                  {rows.map((item) => (
                    <ReaderRow
                      key={item.id}
                      db={db}
                      item={item}
                      selectedId={reader?.id}
                      select={() => select(item.id)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <aside className="col-span-12 lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-xl p-6">
            {reader && (
              <ReaderPanel
                db={db}
                reader={reader}
                loans={loans}
                edit={edit}
                lock={lock}
                busy={busy}
              />
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}

export function CirculationRow({
  db,
  item,
  select,
}: {
  db: Library;
  item: Loan;
  select: () => void;
}) {
  return (
    <tr className="circulation-row min-h-[44px] hover:bg-surface-container-low/50 transition-colors duration-150">
      <td className="py-3 px-4 font-mono-sm text-mono-sm text-on-surface whitespace-nowrap">
        {item.id}
      </td>
      <td className="py-3 px-4">
        <div className="font-body-md text-body-md text-on-surface font-medium">
          {db.readers.find(({ id }) => id === item.reader)?.name ?? "—"}
        </div>
        <div className="font-mono-sm text-mono-sm text-on-surface-variant">
          {item.reader}
        </div>
      </td>
      <td className="py-3 px-4">
        <div className="font-body-md text-body-md text-on-surface">
          {titleOf(db, item.copy)}
        </div>
        <div className="font-mono-sm text-mono-sm text-on-surface-variant">
          {item.copy}
        </div>
      </td>
      <td className="py-3 px-4 font-mono-sm text-mono-sm text-on-surface-variant text-right whitespace-nowrap">
        {shortDate(item.start)}
      </td>
      <td className="py-3 px-4 font-mono-sm text-mono-sm text-error text-right whitespace-nowrap">
        {shortDate(item.due)}
      </td>
      <td className="py-3 px-4 whitespace-nowrap">
        <span className={pillClass(loanStatus(item))}>{loanStatus(item)}</span>
      </td>
      <td className="py-3 px-4 text-right whitespace-nowrap">
        <button
          className="font-label-sm text-label-sm text-primary hover:underline"
          type="button"
          onClick={select}
        >
          Chi tiết phiếu
        </button>
      </td>
    </tr>
  );
}

export function CirculationView({
  db,
  rows,
  query,
  setQuery,
  filter,
  setFilter,
  select,
  feedback,
}: SearchProps & { db: Library; rows: Loan[]; select: (id: string) => void }) {
  return (
    <main className="flex-1 min-w-0 w-full">
      <div className="max-w-7xl mx-auto px-8 py-8 flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline-md text-headline-md text-on-surface">
              Theo dõi lưu thông
            </h1>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Giám sát toàn bộ phiếu mượn, hạn trả và xử lý gia hạn hoặc nhận
              trả tài liệu.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <a
              className="h-10 px-4 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md hover:bg-primary transition-colors duration-150 inline-flex items-center gap-2"
              href="#/thu-thu"
            >
              Quầy mượn trả
            </a>
          </div>
        </header>
        <section className="flex flex-wrap items-center justify-between gap-4 bg-surface-container-lowest border border-outline-variant rounded-xl p-3">
          <div
            aria-label="Bộ lọc trạng thái phiếu mượn"
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
          >
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface-variant hover:bg-surface-container-low aria-pressed:bg-primary-fixed aria-pressed:text-on-primary-fixed-variant"
              data-filter="all"
              type="button"
              onClick={() => setFilter("Tất cả")}
              aria-pressed={filter === "Tất cả"}
            >
              Tất cả
            </button>
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface-variant hover:bg-surface-container-low aria-pressed:bg-primary-fixed aria-pressed:text-on-primary-fixed-variant"
              data-filter="Đang mượn"
              type="button"
              onClick={() => setFilter("Đang mượn")}
              aria-pressed={filter === "Đang mượn"}
            >
              Đang mượn
            </button>
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface-variant hover:bg-surface-container-low aria-pressed:bg-primary-fixed aria-pressed:text-on-primary-fixed-variant"
              data-filter="Sắp đến hạn"
              type="button"
              onClick={() => setFilter("Sắp đến hạn")}
              aria-pressed={filter === "Sắp đến hạn"}
            >
              Sắp đến hạn
            </button>
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface-variant hover:bg-surface-container-low aria-pressed:bg-primary-fixed aria-pressed:text-on-primary-fixed-variant"
              data-filter="Đến hạn hôm nay"
              type="button"
              onClick={() => setFilter("Đến hạn hôm nay")}
              aria-pressed={filter === "Đến hạn hôm nay"}
            >
              Đến hạn hôm nay
            </button>
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface-variant hover:bg-surface-container-low aria-pressed:bg-primary-fixed aria-pressed:text-on-primary-fixed-variant"
              data-filter="Quá hạn"
              type="button"
              onClick={() => setFilter("Quá hạn")}
              aria-pressed={filter === "Quá hạn"}
            >
              Quá hạn
            </button>
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm text-on-surface-variant hover:bg-surface-container-low aria-pressed:bg-primary-fixed aria-pressed:text-on-primary-fixed-variant"
              data-filter="Đã trả"
              type="button"
              onClick={() => setFilter("Đã trả")}
              aria-pressed={filter === "Đã trả"}
            >
              Đã trả
            </button>
          </div>
          <div className="relative w-80">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            >
              search
            </span>
            <input
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface placeholder:text-on-surface-variant/70 font-body-sm text-body-sm focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container transition-colors duration-150"
              id="searchInput"
              placeholder="Tìm mã phiếu, mã thẻ, tên sách..."
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Tìm trong phiếu lưu thông"
            />
          </div>
        </section>
        {feedback}
        <section className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container-low/60">
                  <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap">
                    Mã phiếu
                  </th>
                  <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap">
                    Độc giả &amp; Mã thẻ
                  </th>
                  <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap">
                    Tên sách &amp; Mã vạch
                  </th>
                  <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap text-right">
                    Ngày mượn
                  </th>
                  <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap text-right">
                    Hạn trả
                  </th>
                  <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap">
                    Trạng thái
                  </th>
                  <th className="py-3 px-4 font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap text-right">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody
                className="divide-y divide-outline-variant"
                id="circulationTableBody"
              >
                {rows.length === 0 && emptyRow(7, "Không có phiếu phù hợp.")}
                {rows.map((item) => (
                  <CirculationRow
                    key={item.id}
                    db={db}
                    item={item}
                    select={() => select(item.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-outline-variant bg-surface-container-low/40 flex items-center justify-between font-body-sm text-body-sm text-on-surface-variant">
            <span id="rowCountLabel">
              {"Hiển thị " +
                rows.length +
                " trên " +
                db.loans.length +
                " phiếu lưu thông"}
            </span>
          </div>
        </section>
      </div>
    </main>
  );
}
