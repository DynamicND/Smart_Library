import { useState } from "react";
import {
  cardStatus,
  day,
  opened,
  shortDate,
  titleOf,
  type Library,
  type Loan,
} from "../library";
import { emptyRow, pillClass } from "./shared";

// Dashboard KPI grid, chart and recent transactions from smart_library_dashboard/code.html.
export function Activity({
  db,
  loan,
  date,
  type,
}: {
  db: Library;
  loan: Loan;
  date: string;
  type: string;
}) {
  return (
    <tr className="hover:bg-dashboard-background transition-colors">
      <td className="px-6 py-4 font-dashboard-label-lg text-dashboard-label-lg text-dashboard-on-surface tabular-nums">
        {loan.id}
      </td>
      <td className="px-6 py-4 font-dashboard-body-md text-dashboard-body-md text-dashboard-on-surface">
        {db.readers.find(({ id }) => id === loan.reader)?.name ?? loan.reader}
      </td>
      <td className="px-6 py-4 font-dashboard-body-md text-dashboard-body-md text-dashboard-on-surface">
        {titleOf(db, loan.copy)}
      </td>
      <td className="px-6 py-4 font-dashboard-body-sm text-dashboard-body-sm text-dashboard-on-surface-variant tabular-nums">
        {shortDate(date)}
      </td>
      <td className="px-6 py-4">
        <span className={pillClass(type === "Mượn" ? "Đang mượn" : "Đã trả")}>
          {type}
        </span>
      </td>
    </tr>
  );
}
export function Dashboard({ db }: { db: Library }) {
  const [days, setDays] = useState(7);
  const today = day();
  type ActivityEvent = { loan: Loan; date: string; type: "Mượn" | "Trả" };
  const allEvents: ActivityEvent[] = db.loans.flatMap(
    (loan): ActivityEvent[] => {
      const borrow: ActivityEvent = { loan, date: loan.start, type: "Mượn" };
      return loan.returned
        ? [borrow, { loan, date: loan.returned, type: "Trả" }]
        : [borrow];
    },
  );
  const byDate = new Map<string, { borrowed: number; returned: number }>();
  for (const entry of allEvents) {
    const counts = byDate.get(entry.date) ?? { borrowed: 0, returned: 0 };
    if (entry.type === "Mượn") counts.borrowed++;
    else counts.returned++;
    byDate.set(entry.date, counts);
  }
  const events = [...allEvents]
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.loan.id.localeCompare(a.loan.id),
    )
    .slice(0, 8);
  const counts = Array.from({ length: days }, (_, i) => {
    const date = day(i - days + 1, today);
    return { date, ...(byDate.get(date) ?? { borrowed: 0, returned: 0 }) };
  });
  const peak = Math.max(
    1,
    ...counts.flatMap((entry) => [entry.borrowed, entry.returned]),
  );

  return (
    <main className="min-h-screen flex-1 space-y-6 bg-dashboard-background px-4 py-5 font-dashboard-body-md text-dashboard-body-md text-dashboard-on-background md:px-8 md:py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-dashboard-headline-lg text-dashboard-headline-lg text-dashboard-on-surface">
            Tổng quan hệ thống
          </h1>
          <p className="font-dashboard-body-md text-dashboard-body-md text-dashboard-on-surface-variant mt-0.5">
            Theo dõi danh mục, độc giả và hoạt động mượn trả tại quầy.
          </p>
        </div>
      </div>
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 sm:col-span-6 lg:col-span-3 bg-surface-container-lowest border border-dashboard-outline-variant/40 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="font-dashboard-label-md text-dashboard-label-md text-dashboard-on-surface-variant">
              Tổng số đầu sách
            </span>
            <div className="w-8 h-8 rounded-lg bg-dashboard-secondary-fixed/50 text-dashboard-secondary flex items-center justify-center">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px]"
                data-icon="library_books"
              >
                library_books
              </span>
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-dashboard-display-lg text-dashboard-display-lg text-dashboard-on-surface tabular-nums">
              {db.books.filter((book) => book.active).length}
            </span>
          </div>
        </div>
        <div className="col-span-12 sm:col-span-6 lg:col-span-3 bg-surface-container-lowest border border-dashboard-outline-variant/40 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="font-dashboard-label-md text-dashboard-label-md text-dashboard-on-surface-variant">
              Đang được mượn
            </span>
            <div className="w-8 h-8 rounded-lg bg-dashboard-secondary-fixed/50 text-dashboard-secondary flex items-center justify-center">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px]"
                data-icon="sync_alt"
              >
                sync_alt
              </span>
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-dashboard-display-lg text-dashboard-display-lg text-dashboard-on-surface tabular-nums">
              {db.loans.filter(opened).length}
            </span>
          </div>
        </div>
        <div className="col-span-12 sm:col-span-6 lg:col-span-3 bg-surface-container-lowest border border-dashboard-outline-variant/40 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="font-dashboard-label-md text-dashboard-label-md text-dashboard-on-surface-variant">
              Độc giả hoạt động
            </span>
            <div className="w-8 h-8 rounded-lg bg-dashboard-tertiary-fixed/40 text-dashboard-on-tertiary-fixed-variant flex items-center justify-center">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px]"
                data-icon="groups"
              >
                groups
              </span>
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-dashboard-display-lg text-dashboard-display-lg text-dashboard-on-surface tabular-nums">
              {
                db.readers.filter(
                  (reader) => cardStatus(reader) === "Hoạt động",
                ).length
              }
            </span>
          </div>
        </div>
        <div className="col-span-12 sm:col-span-6 lg:col-span-3 bg-surface-container-lowest border border-dashboard-outline-variant/40 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="font-dashboard-label-md text-dashboard-label-md text-dashboard-on-surface-variant">
              Sách quá hạn
            </span>
            <div className="w-8 h-8 rounded-lg bg-error-container/70 text-on-error-container flex items-center justify-center">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px]"
                data-icon="warning"
              >
                warning
              </span>
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-dashboard-display-lg text-dashboard-display-lg text-error tabular-nums">
              {
                db.loans.filter((loan) => opened(loan) && loan.due < today)
                  .length
              }
            </span>
          </div>
        </div>
        <section className="col-span-12 bg-surface-container-lowest border border-dashboard-outline-variant/40 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-dashboard-headline-md text-dashboard-headline-md text-dashboard-on-surface">
                {"Lưu lượng mượn và trả sách " + days + " ngày qua"}
              </h2>
              <div className="flex items-center gap-4 mt-2">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-sm bg-dashboard-secondary"></span>
                  <span className="font-dashboard-body-sm text-dashboard-body-sm text-dashboard-on-surface-variant">
                    Lượt mượn
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-sm bg-dashboard-on-tertiary-container"></span>
                  <span className="font-dashboard-body-sm text-dashboard-body-sm text-dashboard-on-surface-variant">
                    Lượt trả
                  </span>
                </div>
              </div>
            </div>
            <div
              aria-label="Bộ lọc thời gian"
              className="inline-flex p-1 rounded-lg bg-dashboard-surface-container-low border border-dashboard-outline-variant/40"
              role="group"
            >
              <button
                className="rounded px-3 py-1.5 font-dashboard-label-sm text-dashboard-label-sm text-dashboard-on-surface-variant aria-pressed:bg-dashboard-primary-fixed aria-pressed:text-dashboard-on-primary-fixed"
                id="btn-week"
                type="button"
                onClick={() => setDays(7)}
                aria-pressed={days === 7}
              >
                Tuần
              </button>
              <button
                className="rounded px-3 py-1.5 font-dashboard-label-sm text-dashboard-label-sm text-dashboard-on-surface-variant aria-pressed:bg-dashboard-primary-fixed aria-pressed:text-dashboard-on-primary-fixed"
                id="btn-month"
                type="button"
                onClick={() => setDays(30)}
                aria-pressed={days === 30}
              >
                Tháng
              </button>
            </div>
          </div>
          <div
            className="relative h-64 flex items-end justify-between overflow-x-auto gap-1 pt-6 pb-2 border-b border-dashboard-outline-variant/40"
            id="circulation-chart"
            aria-hidden="true"
          >
            <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-8">
              <div className="border-b border-dashed border-dashboard-outline-variant/30 w-full"></div>
              <div className="border-b border-dashed border-dashboard-outline-variant/30 w-full"></div>
              <div className="border-b border-dashed border-dashboard-outline-variant/30 w-full"></div>
              <div className="border-b border-dashed border-dashboard-outline-variant/30 w-full"></div>
            </div>
            {counts.map((entry) => (
              <div
                key={entry.date}
                className="relative z-10 flex h-full min-w-0 flex-1 items-end justify-center gap-0.5"
                title={
                  shortDate(entry.date) +
                  " · Mượn " +
                  entry.borrowed +
                  " · Trả " +
                  entry.returned
                }
              >
                <div
                  className="h-full w-full max-w-7 origin-bottom rounded-t bg-dashboard-secondary"
                  style={{ transform: "scaleY(" + entry.borrowed / peak + ")" }}
                />
                <div
                  className="h-full w-full max-w-7 origin-bottom rounded-t bg-dashboard-on-tertiary-container"
                  style={{ transform: "scaleY(" + entry.returned / peak + ")" }}
                />
              </div>
            ))}
          </div>
          <div
            className="flex justify-between pt-3 text-dashboard-on-surface-variant font-dashboard-label-md text-dashboard-label-md"
            id="chart-labels"
          >
            {counts
              .filter(
                (_, i) => days === 7 || i % 5 === 0 || i === counts.length - 1,
              )
              .map(({ date }) => (
                <span key={date}>{shortDate(date).slice(0, 5)}</span>
              ))}
          </div>
          <div>
            <details className="mt-4">
              <summary className="cursor-pointer text-dashboard-label-sm text-dashboard-primary">
                Xem số liệu theo ngày
              </summary>
              <ul className="mt-3 grid gap-2 text-dashboard-body-sm sm:grid-cols-2 lg:grid-cols-3">
                {counts.map((entry) => (
                  <li key={entry.date}>
                    {shortDate(entry.date)} · Mượn {entry.borrowed} · Trả{" "}
                    {entry.returned}
                  </li>
                ))}
              </ul>
            </details>
          </div>
        </section>
        <section className="col-span-12 bg-surface-container-lowest border border-dashboard-outline-variant/40 rounded-xl shadow-sm overflow-hidden">
          <div className="p-6 flex items-center justify-between border-b border-dashboard-outline-variant/40">
            <div>
              <h2 className="font-dashboard-headline-md text-dashboard-headline-md text-dashboard-on-surface">
                Hoạt động mượn / trả gần đây
              </h2>
              <p className="font-dashboard-body-sm text-dashboard-body-sm text-dashboard-on-surface-variant mt-0.5">
                Lượt mượn và trả ghi nhận tại quầy thủ thư.
              </p>
            </div>
            <a
              className="font-dashboard-label-lg text-dashboard-label-lg text-dashboard-secondary hover:underline"
              href="#/thu-thu/luu-thong"
            >
              Xem tất cả
            </a>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-dashboard-surface-container-low border-b border-dashboard-outline-variant/40">
                  <th className="px-6 py-3.5 font-dashboard-label-sm text-dashboard-label-sm text-dashboard-on-surface uppercase tracking-wider">
                    Mã giao dịch
                  </th>
                  <th className="px-6 py-3.5 font-dashboard-label-sm text-dashboard-label-sm text-dashboard-on-surface uppercase tracking-wider">
                    Độc giả
                  </th>
                  <th className="px-6 py-3.5 font-dashboard-label-sm text-dashboard-label-sm text-dashboard-on-surface uppercase tracking-wider">
                    Tên sách
                  </th>
                  <th className="px-6 py-3.5 font-dashboard-label-sm text-dashboard-label-sm text-dashboard-on-surface uppercase tracking-wider">
                    Ngày giao dịch
                  </th>
                  <th className="px-6 py-3.5 font-dashboard-label-sm text-dashboard-label-sm text-dashboard-on-surface uppercase tracking-wider">
                    Giao dịch
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40">
                {events.length === 0 &&
                  emptyRow(5, "Chưa có giao dịch mượn hoặc trả.")}
                {events.map(({ loan, date, type }) => (
                  <Activity
                    key={loan.id + type}
                    db={db}
                    loan={loan}
                    date={date}
                    type={type}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
