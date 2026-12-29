import { BookCommunity } from "../Community";
import type { ReactNode, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import {
  available,
  copiesOf, returnInfo,
  loanStatus,
  shortDate,
  titleOf,
  type Book,
  type Library,
  type Loan,
} from "../library";
import { BookCover, bookLink } from "./shared";

// Desktop and mobile markup from the corresponding Stitch reader code.html exports.

type BookProps = { db: Library; book: Book };
type LoanProps = { db: Library; loan: Loan };
type CatalogProps = {
  total: number;
  pager: import("react").ReactNode;
  mode: "keyword" | "description";
  setMode: (mode: "keyword" | "description") => void;
  query: string;
  setQuery: (value: string) => void;
  submit: (event: FormEvent) => void;
  genre: string;
  setGenre: (genre: string) => void;
  genres: string[];
  availability: string;
  setAvailability: (value: string) => void;
  reset: () => void;
  aiNote: string;
  pending: boolean;
  db: Library;
  books: Book[];
};
type DetailProps = BookProps & {
  summary: string;
  summarySource?: string;
  related: Book[];
  saved: boolean;
  saving: boolean;
  toggleSaved: () => void;
  saveError: string;
  back: { href: string; label: string };
};

export function BookDetail({ db, book, summary, summarySource, related, saved, saving, toggleSaved, saveError, back }: DetailProps) {
  const free = stock(db, book);
  const shelves = [...new Set(free.map(copy => copy.shelf))].join(", ");
  const repeated = summarySource && summary.trim().replace(/\s+/g, " ") === book.description.trim().replace(/\s+/g, " ");
  return (
    <main className="mx-auto max-w-6xl px-4 py-5 sm:px-8 md:py-8">
      <a className="inline-flex min-h-11 items-center text-primary hover:underline" href={back.href}>
        ← {back.label}
      </a>
      <section className="book-overview mt-3 grid grid-cols-[88px_minmax(0,1fr)] gap-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:content-start md:gap-x-8 md:gap-y-5 lg:grid-cols-[210px_minmax(0,1fr)]">
        <div className="self-start overflow-hidden rounded-xl shadow-sm aspect-[2/3] sm:row-span-3">
          <BookCover book={book} className="h-full w-full object-cover" />
        </div>
        <div className="min-w-0 space-y-2 self-start">
          <span className="inline-block rounded-full bg-[#f9e8c5] px-3 py-1 text-sm font-medium text-[#75440e]">{book.genre}</span>
          <h1 className="break-words text-xl font-semibold leading-tight sm:text-3xl">{book.title}</h1>
          <p className="text-on-surface-variant">{book.author}</p>
          {book.isbn && <p className="break-all text-sm text-on-surface-variant">ISBN {book.isbn}</p>}
        </div>
        <div className="col-span-2 sm:col-span-1 sm:col-start-2 self-start">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#e5f2ea] p-4">
            <div>
              <p className="font-semibold text-primary">{stockLabel(free.length)}{shelves && " · Vị trí kệ " + shelves}</p>
              <p className="mt-1 text-sm text-on-surface-variant">{free.length ? "Mượn tại quầy thủ thư" : "Hiện chưa có bản để mượn"}</p>
            </div>
            <button aria-pressed={saved} disabled={saving} onClick={toggleSaved}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-on-primary hover:bg-primary-container">
              <span className="material-symbols-outlined" aria-hidden="true">{saved ? "bookmark_added" : "bookmark"}</span>
              {saved ? "Đã lưu" : "Lưu để đọc"}
            </button>
          </div>
          {saved && <p className="mt-2 text-sm text-on-surface-variant" role="status">
            Đã lưu vào danh sách muốn đọc. <a href="#/ho-so" className="text-primary underline">Xem danh sách</a>
          </p>}
          {saveError && <p role="alert" className="mt-2 text-error">{saveError}</p>}
        </div>
        <div className="col-span-2 space-y-5 sm:col-span-1 sm:col-start-2 self-start">
          <section className="max-w-[68ch]">
            <h2 className="mb-2 text-lg font-semibold">Giới thiệu sách</h2>
            <p className="whitespace-pre-line break-words leading-relaxed text-on-surface-variant">{book.description}</p>
          </section>
          {!repeated && <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
            <h2 className="font-semibold text-primary">{summarySource && !summarySource.startsWith("AI") ? "Trích từ mô tả" : "Tóm tắt AI"}</h2>
            <p role="status" className="mt-2 break-words leading-relaxed">{summary}</p>
            {summarySource && <p className="mt-2 text-sm text-on-surface-variant">Nguồn: {summarySource}</p>}
          </section>}
        </div>
      </section>
      <BookCommunity id={book.id}/>
      <section className="mt-8 border-t border-outline-variant pt-6">
        <h2 className="mb-4 text-xl font-semibold">Sách liên quan còn bản</h2>
        {related.length === 0 && <p>Chưa có sách cùng thể loại còn bản.</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {related.map(item => <CatalogRowMobile key={item.id} db={db} book={item} />)}
        </div>
      </section>
    </main>
  );
}

type LoansProps = {
  db: Library;
  items: Loan[];
  overdue: number;
  guide: () => void;
};
type HistoryProps = {
  db: Library;
  items: Loan[];
  books: Book[];
  reasons: Record<string, string>;
  heading: string;
  note: string;
  personalized: boolean;
  busy: boolean;
  toggle: () => void;
  error: ReactNode;
};
const stockLabel = (count: number) =>
  count ? "Còn " + count + " bản" : "Hết bản";
const stock = (db: Library, book: Book) =>
  copiesOf(db, book.id).filter((copy) => available(db, copy));
const findBook = (db: Library, loan: Loan) =>
  db.books.find(({ id }) =>
    db.copies.some((copy) => copy.barcode === loan.copy && copy.bookId === id),
  );

export function CatalogRowDesktop({ db, book }: BookProps) {
  const free = stock(db, book);
  return (
    <article className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5 hover:bg-surface-container-low/50 transition-colors duration-150">
      <div className="flex min-w-0 items-start gap-4">
        <BookCover
          book={book}
          className="w-16 aspect-[2/3] rounded-lg object-cover border border-outline-variant shrink-0"
        />
        <div className="min-w-0 space-y-1 break-words">
          <h3 className="font-title-md text-title-md text-on-surface">
            {book.title}
          </h3>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {book.author}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span className="font-label-sm text-label-sm text-[#71430e] bg-[#f9edcf] px-2 py-0.5 rounded-md">
              {book.genre}
            </span>
            <span className="text-outline-variant">•</span>
            <span className="font-mono-sm text-mono-sm text-on-surface-variant">
              {book.availableCount === 0 ? "—" : (free[0]?.shelf ?? "—")}
            </span>
          </div>
        </div>
      </div>
      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
        <span
          className={
            "inline-flex items-center px-2.5 py-1 rounded-lg font-label-sm text-label-sm bg-primary-fixed text-on-primary-fixed-variant" +
            ((book.availableCount ?? free.length)
              ? ""
              : " !bg-surface-container !text-on-surface-variant")
          }
        >
          {stockLabel((book.availableCount ?? free.length))}
        </span>
        <a
          className="font-label-md text-label-md text-primary hover:underline"
          href={bookLink(book)}
        >
          Xem chi tiết
        </a>
      </div>
    </article>
  );
}

export function CatalogDesktop({
  mode,
  setMode,
  query,
  setQuery,
  submit,
  genre,
  setGenre,
  genres,
  availability,
  setAvailability,
  reset,
  aiNote,
  pending,
  db,
  books, total, pager,
}: CatalogProps) {
  return (
    <main className="reader-catalog max-w-7xl mx-auto px-8 py-8">
      <section className="max-w-3xl mb-6">
        <h1 className="font-headline-lg text-headline-lg text-on-surface flex flex-wrap items-center gap-x-3 gap-y-2">
          <span>Tìm sách</span>
          <img
            alt=""
            className="inline-block w-14 h-9 rounded-lg object-cover border border-outline-variant align-middle"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuDciUUWXJXyS1tY-grD0rnYMouQfatnAHKS_WYej4e_Ur2td5XVrGbGW55mtVVL5dAjdbX35gHZTvkyrG4kL5VZrD3AvhK7ioK5a4Ou5ke_Rz8fTorMIe4DNVzPaGKQa6JCbUNiUdMpXqXPcRQ7jlT6cVlhz_rIXisTMShPXzBrTXdC7rMKHDXIaLR2J_9YET5H14gRKrnaHztHP0iJvsONJpcdA2yeh7pEgC5ILD1V"
          />
          <span>cho buổi đọc tiếp theo</span>
        </h1>
        <p className="mt-2 font-body-lg text-body-lg text-on-surface-variant">
          Tra cứu nhanh kho tài liệu theo nhan đề, tác giả hoặc mô tả nội dung
          bạn đang nhớ.
        </p>
      </section>
      <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 mb-7">
        <div
          aria-label="Chế độ tìm kiếm"
          className="flex flex-wrap items-center gap-2 mb-4"
          role="tablist"
        >
          <button
            aria-selected={mode === "keyword"}
            id="mode-keyword"
            role="tab"
            type="button"
            className={
              mode === "keyword"
                ? "px-3.5 py-1.5 rounded-lg font-label-md text-label-md bg-secondary-container text-on-secondary-fixed font-semibold transition-colors duration-150"
                : "px-3.5 py-1.5 rounded-lg font-label-md text-label-md text-on-surface-variant bg-surface-container-low hover:bg-surface-container transition-colors duration-150"
            }
            onClick={() => setMode("keyword")}
          >
            Từ khóa
          </button>
          <button
            aria-selected={mode === "description"}
            id="mode-description"
            role="tab"
            type="button"
            className={
              mode === "description"
                ? "px-3.5 py-1.5 rounded-lg font-label-md text-label-md bg-secondary-container text-on-secondary-fixed font-semibold transition-colors duration-150"
                : "px-3.5 py-1.5 rounded-lg font-label-md text-label-md text-on-surface-variant bg-surface-container-low hover:bg-surface-container transition-colors duration-150"
            }
            onClick={() => setMode("description")}
          >
            Theo mô tả
          </button>
        </div>
        <form
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          onSubmit={submit}
        >
          <div className="relative flex-1">
            <span
              aria-hidden="true"
              className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]"
            >
              search
            </span>
            <input
              className="w-full h-11 pl-11 pr-4 bg-surface-container-lowest border border-outline-variant rounded-xl font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:ring-0 focus:border-2 focus:border-primary-container transition-colors duration-150"
              id="search-input"
              maxLength={mode === "description" ? 300 : undefined}
              placeholder={
                mode === "keyword"
                  ? "Tên sách, tác giả hoặc ISBN"
                  : "Nhập mô tả cuốn sách bạn muốn tìm…"
              }
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Nội dung tìm kiếm"
            />
          </div>
          <button
            className="h-11 px-6 bg-primary-container hover:bg-primary text-on-primary rounded-lg font-label-md text-label-md transition-colors duration-150 shrink-0"
            type="submit"
          >
            Tìm sách
          </button>
        </form>
        {mode === "description" && (
          <p
            role="status"
            className="mt-3 text-body-sm text-on-surface-variant"
          >
            {aiNote}
          </p>
        )}
      </section>
      <section className="grid grid-cols-12 gap-gutter items-start">
        <aside className="col-span-12 lg:col-span-3 bg-surface-container-lowest border border-outline-variant rounded-xl p-5 space-y-6">
          <div>
            <h2 className="font-title-md text-title-md text-on-surface mb-3">
              Thể loại
            </h2>
            <div className="space-y-2.5">
              {["", ...genres].map((item) => (
                <label
                  className="flex items-center gap-2.5 cursor-pointer group"
                  key={item}
                >
                  <input
                    className="w-4 h-4 rounded border-outline-variant text-primary-container focus:ring-primary-container"
                    type="radio"
                    name="genre"
                    checked={genre === item}
                    onChange={() => setGenre(item)}
                  />
                  <span className="font-body-md text-body-md text-on-surface group-hover:text-primary transition-colors">
                    {item || "Tất cả"}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="pt-5 border-t border-outline-variant">
            <h2 className="font-title-md text-title-md text-on-surface mb-3">
              Tình trạng
            </h2>
            <div className="space-y-2.5">
              <label className="flex items-center gap-2.5 cursor-pointer group">
                <input
                  className="w-4 h-4 rounded border-outline-variant text-primary-container focus:ring-primary-container"
                  type="checkbox"
                  checked={availability === "available"}
                  onChange={() =>
                    setAvailability(
                      availability === "available" ? "" : "available",
                    )
                  }
                />
                <span className="font-body-md text-body-md text-on-surface group-hover:text-primary transition-colors">
                  Còn bản tại kệ
                </span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer group">
                <input
                  className="w-4 h-4 rounded border-outline-variant text-primary-container focus:ring-primary-container"
                  type="checkbox"
                  checked={availability === "empty"}
                  onChange={() =>
                    setAvailability(availability === "empty" ? "" : "empty")
                  }
                />
                <span className="font-body-md text-body-md text-on-surface group-hover:text-primary transition-colors">
                  Hết bản
                </span>
              </label>
            </div>
          </div>
        </aside>
        <div className="col-span-12 lg:col-span-9">
          <div className="flex items-center justify-between mb-4">
            <p
              className="font-body-md text-body-md text-on-surface-variant"
              aria-live="polite"
            >
              Hiển thị
              <span className="mx-1 font-semibold text-on-surface">
                {total}
              </span>
              kết quả phù hợp
            </p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl divide-y divide-outline-variant">
            {!pending && books.length === 0 && (
              <div className="p-5">
                <p role="status">Không tìm thấy sách phù hợp.</p>
                <button className="mt-2 text-primary underline" onClick={reset}>
                  Xóa bộ lọc
                </button>
              </div>
            )}
            {books.map((book) => (
              <CatalogRowDesktop key={book.id} db={db} book={book} />
            ))}
          </div>
          {pager}
        </div>
      </section>
    </main>
  );
}

export function LateDesktop({ db, loan }: LoanProps) {
  const book = findBook(db, loan);
  return (
    <article className="bg-surface-container-lowest border border-error rounded-xl p-5 transition-colors duration-150">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-5">
          <BookCover
            book={book}
            className="w-16 aspect-[2/3] rounded-lg object-cover border border-outline-variant shrink-0 bg-surface-container-low"
          />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-error-container text-on-error-container font-label-sm text-label-sm">
                <span aria-hidden="true" className="material-symbols-outlined">
                  warning
                </span>
                {loanStatus(loan)}
              </span>
              <span className="font-mono-sm text-mono-sm text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded">
                {"Bản sao: " + loan.copy}
              </span>
            </div>
            <h2 className="font-title-md text-title-md text-on-surface">
              {titleOf(db, loan.copy)}
            </h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {book?.author}
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-6 lg:gap-8">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <div className="font-label-sm text-label-sm text-on-surface-variant">
                Ngày mượn
              </div>
              <div className="font-mono-md text-mono-md text-on-surface mt-0.5">
                {shortDate(loan.start)}
              </div>
            </div>
            <div>
              <div className="font-label-sm text-label-sm text-error">
                Hạn trả
              </div>
              <div className="font-mono-md text-mono-md text-error font-medium mt-0.5">
                {shortDate(loan.due)}
              </div>
            </div>
          </div>
          <div className="bg-error-container/60 border border-error/30 rounded-lg px-4 py-2.5 max-w-sm">
            <p className="font-body-sm text-body-sm text-on-error-container font-medium">
              Vui lòng mang sách đến quầy để trả.
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}

export function SoonDesktop({ db, loan }: LoanProps) {
  const book = findBook(db, loan);
  return (
    <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 transition-colors duration-150">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-5">
          <BookCover
            book={book}
            className="w-16 aspect-[2/3] rounded-lg object-cover border border-outline-variant shrink-0 bg-surface-container-low"
          />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-tertiary-fixed text-on-tertiary-fixed font-label-sm text-label-sm">
                <span aria-hidden="true" className="material-symbols-outlined">
                  schedule
                </span>
                {loanStatus(loan)}
              </span>
              <span className="font-mono-sm text-mono-sm text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded">
                {"Bản sao: " + loan.copy}
              </span>
            </div>
            <h2 className="font-title-md text-title-md text-on-surface">
              {titleOf(db, loan.copy)}
            </h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {book?.author}
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-6 lg:gap-8">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <div className="font-label-sm text-label-sm text-on-surface-variant">
                Ngày mượn
              </div>
              <div className="font-mono-md text-mono-md text-on-surface mt-0.5">
                {shortDate(loan.start)}
              </div>
            </div>
            <div>
              <div className="font-label-sm text-label-sm text-tertiary">
                Hạn trả
              </div>
              <div className="font-mono-md text-mono-md text-tertiary font-medium mt-0.5">
                {shortDate(loan.due)}
              </div>
            </div>
          </div>
          <div className="bg-surface-container-low border border-outline-variant rounded-lg px-4 py-2.5 max-w-sm">
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Liên hệ thủ thư để kiểm tra điều kiện gia hạn 7 ngày.
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}

export function OpenDesktop({
  db,
  loan,
  guide,
}: LoanProps & { guide: () => void }) {
  const book = findBook(db, loan);
  return (
    <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 transition-colors duration-150">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-5">
          <BookCover
            book={book}
            className="w-16 aspect-[2/3] rounded-lg object-cover border border-outline-variant shrink-0 bg-surface-container-low"
          />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-secondary-container text-on-secondary-container font-label-sm text-label-sm">
                {loanStatus(loan)}
              </span>
              <span className="font-mono-sm text-mono-sm text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded">
                {"Bản sao: " + loan.copy}
              </span>
            </div>
            <h2 className="font-title-md text-title-md text-on-surface">
              {titleOf(db, loan.copy)}
            </h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {book?.author}
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-6 lg:gap-8">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <div className="font-label-sm text-label-sm text-on-surface-variant">
                Ngày mượn
              </div>
              <div className="font-mono-md text-mono-md text-on-surface mt-0.5">
                {shortDate(loan.start)}
              </div>
            </div>
            <div>
              <div className="font-label-sm text-label-sm text-on-surface-variant">
                Hạn trả
              </div>
              <div className="font-mono-md text-mono-md text-on-surface mt-0.5">
                {shortDate(loan.due)}
              </div>
            </div>
          </div>
          <button
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface font-label-md text-label-md hover:bg-surface-container-low transition-colors duration-150 shrink-0"
            type="button"
            onClick={guide}
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-on-surface-variant"
            >
              support_agent
            </span>
            Liên hệ quầy để gia hạn
          </button>
        </div>
      </div>
    </article>
  );
}

function LoanCardDesktop({
  db,
  loan,
  guide,
}: LoanProps & { guide: () => void }) {
  const status = loanStatus(loan);
  if (status === "Quá hạn") return <LateDesktop db={db} loan={loan} />;
  if (status === "Sắp đến hạn" || status === "Đến hạn hôm nay")
    return <SoonDesktop db={db} loan={loan} />;
  return <OpenDesktop db={db} loan={loan} guide={guide} />;
}

export function LoansDesktop({ db, items, overdue, guide }: LoansProps) {
  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-8 py-8">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-outline-variant">
        <div className="space-y-2">
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            Sách đang mượn
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Theo dõi thời hạn trả sách và tình trạng gia hạn theo thứ tự ưu tiên
            xử lý.
          </p>
        </div>
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl px-5 py-4 flex items-center gap-5 shrink-0">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-secondary-container text-primary">
            <span aria-hidden="true" className="material-symbols-outlined">
              menu_book
            </span>
          </div>
          <div>
            <div className="font-label-sm text-label-sm text-on-surface-variant">
              Hạn mức thẻ độc giả
            </div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="font-title-lg text-title-lg text-on-surface">
                {"Đang giữ " + items.length + "/3 cuốn"}
              </span>
              <span className="font-label-sm text-label-sm px-2 py-0.5 rounded-lg bg-error-container text-on-error-container">
                {overdue + " quá hạn"}
              </span>
            </div>
          </div>
        </div>
      </section>
      <section aria-label="Danh sách phiếu mượn" className="mt-8 space-y-4">
        {items.length === 0 && (
          <p
            role="status"
            className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
          >
            Bạn không có phiếu mượn đang mở.
          </p>
        )}
        {items.map((loan) => (
          <LoanCardDesktop key={loan.id} db={db} loan={loan} guide={guide} />
        ))}
      </section>
      <section className="mt-8 bg-surface-container-low border border-outline-variant rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-primary shrink-0"
          >
            info
          </span>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Mọi yêu cầu gia hạn hoặc trả sách quá hạn đều được tiếp nhận trực
            tiếp tại quầy lưu thông.
          </p>
        </div>
      </section>
    </main>
  );
}

export function HistoryRowDesktop({ db, loan }: LoanProps) {
  const book = findBook(db, loan);
  return (
    <tr className="hover:bg-surface-container-low/60 transition-colors duration-150">
      <td className="py-4 px-5">
        <div className="flex items-center gap-4">
          <BookCover
            book={book}
            className="w-10 aspect-[2/3] rounded object-cover border border-outline-variant shrink-0 bg-surface-container-low"
          />
          <div>
            <p className="font-title-md text-title-md text-on-surface">
              {titleOf(db, loan.copy)}
            </p>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {book?.author}
            </p>
          </div>
        </div>
      </td>
      <td className="py-4 px-4 font-mono-sm text-mono-sm text-on-surface">
        {loan.copy}
      </td>
      <td className="py-4 px-4 font-mono-sm text-mono-sm text-on-surface-variant">
        {shortDate(loan.start)}
      </td>
      <td className="py-4 px-4 font-mono-sm text-mono-sm text-on-surface-variant">
        {shortDate(loan.due)}
      </td>
      <td className="py-4 px-4 font-mono-sm text-mono-sm text-on-surface">
        {loan.returned ? shortDate(loan.returned) : "—"}<span className="block text-xs break-words">{returnInfo(loan)}</span>
      </td>
      <td className="py-4 px-5 text-right">
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg font-label-sm text-label-sm bg-secondary-container text-primary">
          Đã trả
        </span>
      </td>
    </tr>
  );
}

export function HistoryBookDesktop({ db, book, reason }: BookProps & { reason?: string }) {
  const free = stock(db, book);
  return (
    <a
      className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col justify-between hover:border-primary/40 transition-colors duration-150"
      href={bookLink(book) + "?from=/lich-su"}
    >
      <div>
        <div className="aspect-[2/3] w-full rounded-lg overflow-hidden border border-outline-variant bg-surface-container-low mb-4">
          <BookCover book={book} className="w-full h-full object-cover" />
        </div>
        <h3 className="font-title-md text-title-md text-on-surface line-clamp-1">
          {book.title}
        </h3>
        <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
          {book.author}
        </p>
        {reason && <p className="mt-2 text-sm text-primary">{reason}</p>}
      </div>
      <div className="mt-4 pt-3 border-t border-outline-variant flex items-center justify-between gap-2">
        <span className="font-mono-sm text-mono-sm text-on-surface-variant">
          {free[0]?.shelf ?? "—"}
        </span>
        <span
          className={
            "inline-flex items-center px-2.5 py-1 rounded-lg font-label-sm text-label-sm bg-secondary-container text-primary" +
            (free.length
              ? ""
              : " !bg-surface-container !text-on-surface-variant")
          }
        >
          {stockLabel(free.length)}
        </span>
      </div>
    </a>
  );
}

export function HistoryDesktop({
  db,
  items,
  books,
  heading,
  reasons,
  note,
  personalized,
  busy,
  toggle,
  error,
}: HistoryProps) {
  return (
    <main className="max-w-7xl mx-auto px-8 py-8 space-y-10">
      <section className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-headline-lg text-headline-lg text-on-surface">
            Lịch sử mượn sách
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            Theo dõi toàn bộ tài liệu bạn đã mượn, thời hạn hoàn trả và mã bản
            sao lưu trữ tại thư viện.
          </p>
        </div>
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 lg:w-96 shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-primary text-[20px]"
              >
                auto_awesome
              </span>
              <span className="font-title-md text-title-md text-on-surface">
                Cá nhân hóa gợi ý
              </span>
            </div>
            <button
              aria-checked={personalized}
              aria-label="Cá nhân hóa gợi ý"
              className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border border-outline-variant bg-surface-container aria-checked:!bg-primary-container transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary-container focus:ring-offset-2 group"
              id="personalization-toggle"
              role="switch"
              type="button"
              disabled={busy}
              onClick={toggle}
            >
              <span
                className="pointer-events-none inline-block h-5 w-5 translate-x-0 rounded-full bg-surface-container-lowest border border-outline-variant transition-transform duration-200 group-aria-checked:!translate-x-5"
                id="toggle-knob"
              ></span>
            </button>
          </div>
          <p
            className="font-body-sm text-body-sm text-on-surface-variant mt-2"
            id="personalization-desc"
          >
            {personalized
              ? "Đang bật gợi ý dựa trên lịch sử mượn sách của bạn."
              : "Đang tắt. Bật để sử dụng lịch sử mượn cho gợi ý theo thể loại."}
          </p>
        </div>
      </section>
      {error}
      {note && <p className="text-body-sm text-on-surface-variant" role="status">{note}</p>}
      <section aria-labelledby="history-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2
            className="font-headline-sm text-headline-sm text-on-surface"
            id="history-heading"
          >
            Tài liệu đã hoàn trả
          </h2>
          <span className="font-label-sm text-label-sm text-on-surface-variant">
            {items.length + " giao dịch"}
          </span>
        </div>
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container-low">
                  <th
                    className="py-3.5 px-5 font-label-sm text-label-sm text-on-surface-variant"
                    scope="col"
                  >
                    Tài liệu
                  </th>
                  <th
                    className="py-3.5 px-4 font-label-sm text-label-sm text-on-surface-variant"
                    scope="col"
                  >
                    Mã bản sao
                  </th>
                  <th
                    className="py-3.5 px-4 font-label-sm text-label-sm text-on-surface-variant"
                    scope="col"
                  >
                    Ngày mượn
                  </th>
                  <th
                    className="py-3.5 px-4 font-label-sm text-label-sm text-on-surface-variant"
                    scope="col"
                  >
                    Hạn trả áp dụng
                  </th>
                  <th
                    className="py-3.5 px-4 font-label-sm text-label-sm text-on-surface-variant"
                    scope="col"
                  >
                    Ngày trả thực tế
                  </th>
                  <th
                    className="py-3.5 px-5 font-label-sm text-label-sm text-on-surface-variant text-right"
                    scope="col"
                  >
                    Trạng thái
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-5">
                      <p role="status">Bạn chưa hoàn trả sách nào.</p>
                    </td>
                  </tr>
                )}
                {items.map((loan) => (
                  <HistoryRowDesktop key={loan.id} db={db} loan={loan} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      <section
        aria-labelledby="popular-heading"
        className="space-y-4"
        id="popular-books-section"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2
              className="font-headline-sm text-headline-sm text-on-surface"
              id="popular-heading"
            >
              {heading}
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {books.length === 0 && <p role="status">Chưa có gợi ý phù hợp.</p>}
          {books.map((book) => (
            <HistoryBookDesktop key={book.id} db={db} book={book} reason={reasons[book.id]} />
          ))}
        </div>
      </section>
    </main>
  );
}

export function CatalogRowMobile({ db, book }: BookProps) {
  const free = stock(db, book);
  return (
    <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3.5 flex gap-3.5 items-start">
      <div className="w-16 sm:w-14 shrink-0 aspect-[2/3] rounded-lg overflow-hidden border border-outline-variant bg-surface-container-low">
        <BookCover book={book} className="w-full h-full object-cover" />
      </div>
      <div className="flex-1 min-w-0 break-words flex flex-col gap-1.5">
        <h3 className="font-title-md text-title-md break-words text-on-surface leading-snug">
          {book.title}
        </h3>
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          {book.author}
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="font-label-sm text-label-sm text-[#71430e] bg-[#f9edcf] px-2 py-0.5 rounded-md">
            {book.genre}
          </span>
          <span className="font-mono-sm text-mono-sm text-on-surface-variant">
            {book.availableCount === 0 ? "—" : (free[0]?.shelf ?? "—")}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-1 pt-1.5">
          <span
            className={
              "inline-flex items-center px-2.5 py-1 rounded-lg bg-secondary-container text-primary font-label-sm text-label-sm" +
              ((book.availableCount ?? free.length)
                ? ""
                : " !bg-surface-container !text-on-surface-variant")
            }
          >
            {stockLabel((book.availableCount ?? free.length))}
          </span>
          <a
            className="min-h-[44px] inline-flex items-center gap-1 font-label-md text-label-md text-primary hover:underline"
            href={bookLink(book)}
          >
            <span>Xem chi tiết</span>
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[16px]"
            >
              arrow_forward
            </span>
          </a>
        </div>
      </div>
    </article>
  );
}

export function CatalogMobile({
  mode,
  setMode,
  query,
  setQuery,
  submit,
  genre,
  setGenre,
  genres,
  availability,
  setAvailability,
  reset,
  aiNote,
  pending,
  db,
  books, total, pager,
}: CatalogProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (filtersOpen && !filterRef.current?.open) filterRef.current?.showModal();
  }, [filtersOpen]);
  const closeFilters = () => filterRef.current?.close();

  return (
    <>
      <main className="reader-catalog flex-1 w-full max-w-3xl mx-auto px-4 sm:px-8 pt-5 pb-24 flex flex-col gap-5">
        <section className="flex flex-col gap-3">
          <h1 className="font-headline-lg-mobile text-headline-lg-mobile text-on-surface text-balance">
            Tìm sách cho buổi đọc tiếp theo
          </h1>
          <div className="w-full h-20 sm:hidden rounded-xl overflow-hidden border border-outline-variant bg-surface-container-lowest">
            <img
              alt="Ảnh sách nhỏ"
              className="w-full h-full object-cover"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuBYowazrWU3igRhCG8pAxcSmzxrx_U6f6N_Kc2Q3Hd_plLbUfDmbldlX39EjSgVHCAd8Xrt7JB_XrFCzu_iNZ2dS2oLenCP92RzUV0kFrSG7yoZzgGeSX-_TY6ZV-Ww_yMSz4QBSuvf716jQBOOXUrOAkyM2_NxTSFq5vwGUC808KSlf3rl1lN0Vo53LGSO5dM9NG4E31Eq1R-8x773oQCUmdXVgwA0E0uxQO9NOHv5"
            />
          </div>
        </section>
        <form
          className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3 flex flex-col gap-3"
          onSubmit={submit}
        >
          <div className="grid grid-cols-2 gap-1.5 bg-surface-container-low p-1 rounded-lg">
            <button
              id="mode-keyword"
              type="button"
              className={
                mode === "keyword"
                  ? "min-h-[44px] rounded-md font-label-md text-label-md bg-surface-container-lowest text-primary font-semibold border border-outline-variant transition-colors duration-150"
                  : "min-h-[44px] rounded-md font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-150"
              }
              onClick={() => setMode("keyword")}
              aria-pressed={mode === "keyword"}
            >
              Từ khóa
            </button>
            <button
              id="mode-desc"
              type="button"
              className={
                mode === "description"
                  ? "min-h-[44px] rounded-md font-label-md text-label-md bg-surface-container-lowest text-primary font-semibold border border-outline-variant transition-colors duration-150"
                  : "min-h-[44px] rounded-md font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors duration-150"
              }
              onClick={() => setMode("description")}
              aria-pressed={mode === "description"}
            >
              Theo mô tả
            </button>
          </div>
          <div className="relative">
            <label className="sr-only" htmlFor="search-input">
              Nội dung tìm kiếm
            </label>
            <textarea
              className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2.5 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary-container focus:ring-1 focus:ring-primary-container resize-none"
              id="search-input"
              maxLength={mode === "description" ? 300 : undefined}
              placeholder={
                mode === "keyword"
                  ? "Tên sách, tác giả hoặc ISBN"
                  : "Nhập mô tả cuốn sách bạn muốn tìm…"
              }
              rows={2}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Nội dung tìm kiếm"
            ></textarea>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              className="flex-1 min-h-[44px] bg-primary-container hover:bg-primary text-on-primary rounded-lg px-4 font-label-md text-label-md flex items-center justify-center gap-2 transition-colors duration-150 active:scale-95"
              type="submit"
            >
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[20px]"
              >
                search
              </span>
              <span>Tìm sách</span>
            </button>
            <button
              className="min-h-[44px] min-w-[44px] bg-surface-container-lowest hover:bg-surface-container-low text-on-surface border border-outline-variant rounded-lg px-3.5 font-label-md text-label-md flex items-center justify-center gap-1.5 transition-colors duration-150 active:scale-95"
              type="button"
              onClick={() => setFiltersOpen(true)}
            >
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[20px]"
              >
                tune
              </span>
              <span>Bộ lọc</span>
            </button>
          </div>
          {mode === "description" && (
            <p
              role="status"
              className="mt-3 text-body-sm text-on-surface-variant"
            >
              {aiNote}
            </p>
          )}
        </form>
        <div className="flex items-center justify-between pt-1">
          <h2 className="font-title-md text-title-md text-on-surface">
            Kết quả tìm kiếm
          </h2>
          <span className="font-mono-sm text-mono-sm text-on-surface-variant">
            {total + " đầu sách"}
          </span>
        </div>
        {(genre || availability) && <div className="flex flex-wrap gap-2" aria-label="Bộ lọc đang áp dụng">
          {genre && <button className="filter-chip" aria-label={"Bỏ lọc " + genre} onClick={() => setGenre("")}>{genre} ×</button>}
          {availability && <button className="filter-chip" aria-label="Bỏ lọc tình trạng" onClick={() => setAvailability("")}>
            {availability === "available" ? "Còn bản tại kệ" : "Hết bản"} ×
          </button>}
        </div>}
        <section className="grid gap-3 sm:grid-cols-2">
          {!pending && books.length === 0 && (
            <div className="p-5">
              <p role="status">Không tìm thấy sách phù hợp.</p>
              <button className="mt-2 text-primary underline" onClick={reset}>
                Xóa bộ lọc
              </button>
            </div>
          )}
          {books.map((book) => (
            <CatalogRowMobile key={book.id} db={db} book={book} />
          ))}
        </section>
        {pager}
      </main>
      <dialog
        className="fixed inset-x-0 bottom-0 top-auto mb-0 mt-auto max-h-[85vh] w-full overflow-auto backdrop:bg-black/40 bg-surface-container-lowest rounded-t-xl border-t border-outline-variant p-5 open:flex flex-col gap-4 max-w-[390px] mx-auto"
        id="filter-sheet"
        ref={filterRef}
        onClose={() => setFiltersOpen(false)}
        aria-label="Bộ lọc tìm kiếm"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-title-lg text-title-lg text-on-surface">
            Bộ lọc tìm kiếm
          </h2>
          <button
            aria-label="Đóng bộ lọc"
            className="w-11 h-11 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low"
            type="button"
            onClick={closeFilters}
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              close
            </span>
          </button>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-label-md text-label-md text-on-surface">
            Trạng thái sách
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm aria-pressed:bg-secondary-container aria-pressed:text-on-secondary-container"
              type="button"
              onClick={() => setAvailability("")}
              aria-pressed={availability === ""}
            >
              Tất cả
            </button>
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm aria-pressed:bg-secondary-container aria-pressed:text-on-secondary-container"
              type="button"
              onClick={() => setAvailability("available")}
              aria-pressed={availability === "available"}
            >
              Còn bản tại kệ
            </button>
            <button
              className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm aria-pressed:bg-secondary-container aria-pressed:text-on-secondary-container"
              type="button"
              onClick={() => setAvailability("empty")}
              aria-pressed={availability === "empty"}
            >
              Hết bản
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-label-md text-label-md text-on-surface">
            Thể loại
          </span>
          <div className="flex flex-wrap gap-2">
            {["", ...genres].map((item) => (
              <button
                key={item}
                aria-pressed={genre === item}
                className="rounded-lg border border-outline-variant px-3 py-2 font-label-sm text-label-sm aria-pressed:bg-secondary-container aria-pressed:text-on-secondary-container"
                onClick={() => setGenre(item)}
              >
                {item || "Tất cả"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-3 pt-2">
          <button
            className="flex-1 min-h-[44px] rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface font-label-md text-label-md"
            type="button"
            onClick={reset}
          >
            Đặt lại
          </button>
          <button
            className="flex-1 min-h-[44px] rounded-lg bg-primary-container text-on-primary font-label-md text-label-md"
            type="button"
            onClick={closeFilters}
          >
            Áp dụng
          </button>
        </div>
      </dialog>
    </>
  );
}

export function LateMobile({ db, loan }: LoanProps) {
  return (
    <article className="bg-surface-container-lowest border border-error rounded-xl p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-error-container text-error font-label-sm text-label-sm">
          {loanStatus(loan)}
        </span>
        <span className="font-mono-sm text-mono-sm text-on-surface-variant">
          {loan.copy}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="font-title-md text-title-md text-on-surface">
          {titleOf(db, loan.copy)}
        </h2>
        <div className="flex items-center gap-1.5 text-error">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[16px]"
            data-icon="event_busy"
          >
            event_busy
          </span>
          <span className="font-mono-sm text-mono-sm">
            {"Hạn trả: " + shortDate(loan.due)}
          </span>
        </div>
      </div>
      <div className="bg-error-container/50 rounded-lg px-3 py-2.5 flex items-start gap-2">
        <span
          aria-hidden="true"
          className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5"
          data-icon="warning"
        >
          warning
        </span>
        <p className="font-body-sm text-body-sm text-on-error-container">
          Vui lòng mang sách đến quầy để trả.
        </p>
      </div>
    </article>
  );
}

export function SoonMobile({ db, loan }: LoanProps) {
  return (
    <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-tertiary-fixed text-on-tertiary-fixed-variant font-label-sm text-label-sm">
          {loanStatus(loan)}
        </span>
        <span className="font-mono-sm text-mono-sm text-on-surface-variant">
          {loan.copy}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="font-title-md text-title-md text-on-surface">
          {titleOf(db, loan.copy)}
        </h2>
        <div className="flex items-center gap-1.5 text-tertiary">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[16px]"
            data-icon="schedule"
          >
            schedule
          </span>
          <span className="font-mono-sm text-mono-sm">
            {"Hạn trả: " + shortDate(loan.due)}
          </span>
        </div>
      </div>
      <div className="bg-surface-container-low rounded-lg px-3 py-2.5 flex items-start gap-2">
        <span
          aria-hidden="true"
          className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0 mt-0.5"
          data-icon="info"
        >
          info
        </span>
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          Liên hệ thủ thư để kiểm tra điều kiện gia hạn 7 ngày.
        </p>
      </div>
    </article>
  );
}

export function OpenMobile({
  db,
  loan,
  guide,
}: LoanProps & { guide: () => void }) {
  return (
    <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-secondary-container text-on-secondary-container font-label-sm text-label-sm">
          {loanStatus(loan)}
        </span>
        <span className="font-mono-sm text-mono-sm text-on-surface-variant">
          {loan.copy}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="font-title-md text-title-md text-on-surface">
          {titleOf(db, loan.copy)}
        </h2>
        <div className="flex items-center gap-1.5 text-on-surface-variant">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[16px]"
            data-icon="calendar_today"
          >
            calendar_today
          </span>
          <span className="font-mono-sm text-mono-sm">
            {"Hạn trả: " + shortDate(loan.due)}
          </span>
        </div>
      </div>
      <button
        className="w-full h-10 rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface font-label-md text-label-md hover:bg-surface-container-low transition-colors duration-150 active:scale-95"
        type="button"
        onClick={guide}
      >
        Liên hệ quầy để gia hạn
      </button>
    </article>
  );
}

function LoanCardMobile({
  db,
  loan,
  guide,
}: LoanProps & { guide: () => void }) {
  const status = loanStatus(loan);
  if (status === "Quá hạn") return <LateMobile db={db} loan={loan} />;
  if (status === "Sắp đến hạn" || status === "Đến hạn hôm nay")
    return <SoonMobile db={db} loan={loan} />;
  return <OpenMobile db={db} loan={loan} guide={guide} />;
}

export function LoansMobile({ db, items, overdue, guide }: LoansProps) {
  return (
    <main className="mx-auto w-full max-w-[390px] !pb-24 flex-1 px-4 pt-5 pb-6 flex flex-col gap-4">
      <section className="flex flex-col gap-1">
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile text-on-background">
          Sách đang mượn
        </h1>
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          Theo dõi hạn trả và trạng thái phiếu mượn hiện tại
        </p>
      </section>
      <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-secondary-container flex items-center justify-center text-primary">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[22px]"
              data-icon="auto_stories"
            >
              auto_stories
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              Hạn mức mượn
            </span>
            <span className="font-title-md text-title-md text-on-surface">
              {"Đang giữ " + items.length + "/3 cuốn"}
            </span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-error-container text-error font-label-sm text-label-sm">
          {overdue + " quá hạn"}
        </span>
      </section>
      <section
        aria-label="Danh sách phiếu mượn"
        className="flex flex-col gap-3"
      >
        {items.length === 0 && (
          <p
            role="status"
            className="rounded-xl border border-outline-variant bg-surface-container-lowest p-5"
          >
            Bạn không có phiếu mượn đang mở.
          </p>
        )}
        {items.map((loan) => (
          <LoanCardMobile key={loan.id} db={db} loan={loan} guide={guide} />
        ))}
      </section>
    </main>
  );
}

export function HistoryRowMobile({ db, loan }: LoanProps) {
  const book = findBook(db, loan);
  return (
    <article className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="font-title-md text-title-md text-on-surface">
            {titleOf(db, loan.copy)}
          </h3>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {book?.author}
          </p>
        </div>
        <span className="shrink-0 bg-secondary-container text-on-secondary-fixed-variant font-label-sm text-label-sm px-2.5 py-1 rounded-lg">
          Đã trả
        </span>
      </div>
      <div className="pt-2.5 border-t border-outline-variant/40 grid grid-cols-2 gap-y-2 gap-x-3">
        <div className="flex flex-col">
          <span className="font-label-sm text-label-sm text-on-surface-variant">
            Mã bản sao
          </span>
          <span className="font-mono-sm text-mono-sm text-on-surface">
            {loan.copy}
          </span>
        </div>
        <div className="flex flex-col">
          <span className="font-label-sm text-label-sm text-on-surface-variant">
            Ngày mượn
          </span>
          <span className="font-mono-sm text-mono-sm text-on-surface">
            {shortDate(loan.start)}
          </span>
        </div>
        <div className="flex flex-col">
          <span className="font-label-sm text-label-sm text-on-surface-variant">
            Hạn trả áp dụng
          </span>
          <span className="font-mono-sm text-mono-sm text-on-surface">
            {shortDate(loan.due)}
          </span>
        </div>
        <div className="flex flex-col">
          <span className="font-label-sm text-label-sm text-on-surface-variant">
            Ngày trả thực tế
          </span>
          <span className="font-mono-sm text-mono-sm text-primary">
            {loan.returned ? shortDate(loan.returned) : "—"}<span className="block text-xs break-words">{returnInfo(loan)}</span>
          </span>
        </div>
      </div>
    </article>
  );
}

export function HistoryBookMobile({ db, book, reason }: BookProps & { reason?: string }) {
  const free = stock(db, book);
  return (
    <a
      className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-3 flex items-center gap-3.5"
      href={bookLink(book) + "?from=/lich-su"}
    >
      <BookCover
        book={book}
        className="w-14 aspect-[2/3] rounded-lg object-cover shrink-0 border border-outline-variant/50"
      />
      <div className="flex flex-col gap-1 flex-1 min-w-0">
        <h3 className="font-title-md text-title-md text-on-surface truncate">
          {book.title}
        </h3>
        <p className="font-body-sm text-body-sm text-on-surface-variant truncate">
          {book.author}
        </p>
        {reason && <p className="mt-2 text-sm text-primary">{reason}</p>}
        <div className="flex items-center justify-between gap-2 mt-1">
          <span className="font-mono-sm text-mono-sm text-on-surface-variant">
            {free[0]?.shelf ?? "—"}
          </span>
          <span
            className={
              "bg-primary-fixed text-on-primary-fixed-variant font-label-sm text-label-sm px-2 py-0.5 rounded-lg" +
              (free.length
                ? ""
                : " !bg-surface-container !text-on-surface-variant")
            }
          >
            {stockLabel(free.length)}
          </span>
        </div>
      </div>
    </a>
  );
}

export function HistoryMobile({
  db,
  items,
  books,
  heading,
  reasons,
  note,
  personalized,
  busy,
  toggle,
  error,
}: HistoryProps) {
  return (
    <main className="w-full max-w-[390px] mx-auto px-4 pt-5 pb-24 flex-1 flex flex-col gap-6">
      <section>
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile text-on-background">
          Lịch sử mượn sách
        </h1>
      </section>
      <section className="bg-surface-container-lowest border border-outline-variant/60 rounded-xl p-4 flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1 flex-1">
          <span className="font-title-md text-title-md text-on-surface">
            Cá nhân hóa gợi ý
          </span>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            Sử dụng lịch sử mượn sách của bạn để đề xuất tài liệu phù hợp với
            chủ đề quan tâm.
          </p>
        </div>
        <button
          aria-checked={personalized}
          aria-label="Cá nhân hóa gợi ý"
          className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent bg-surface-container-highest aria-checked:!bg-primary-container transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-container focus:ring-offset-2 mt-0.5 group"
          id="personalization-toggle"
          role="switch"
          type="button"
          disabled={busy}
          onClick={toggle}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-surface-container-lowest shadow-sm transition duration-200 ease-in-out translate-x-0 group-aria-checked:!translate-x-5"
            id="personalization-knob"
          ></span>
        </button>
      </section>
      {error}
      {note && <p className="text-body-sm text-on-surface-variant" role="status">{note}</p>}
      <section className="flex flex-col gap-3">
        <h2 className="font-headline-sm text-headline-sm text-on-background">
          Tài liệu đã hoàn trả
        </h2>
        <div className="flex flex-col gap-3">
          {items.length === 0 && (
            <p role="status" className="p-4">
              Bạn chưa hoàn trả sách nào.
            </p>
          )}
          {items.map((loan) => (
            <HistoryRowMobile key={loan.id} db={db} loan={loan} />
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-headline-sm text-headline-sm text-on-background">
          {heading}
        </h2>
        <div className="flex flex-col gap-3">
          {books.length === 0 && <p role="status">Chưa có gợi ý phù hợp.</p>}
          {books.map((book) => (
            <HistoryBookMobile key={book.id} db={db} book={book} reason={reasons[book.id]} />
          ))}
        </div>
      </section>
    </main>
  );
}
