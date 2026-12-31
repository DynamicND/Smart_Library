export type Role = "reader" | "staff";
export type Book = { id: string; title: string; author: string; isbn: string; genre: string; description: string; active: boolean; availableCount?: number };
export type Copy = { barcode: string; bookId: string; shelf: string; condition: "Tốt" | "Hỏng" | "Mất"; borrowed: boolean; retired: boolean };
export type Reader = { id: string; name: string; expiry: string; locked: boolean; personalized: boolean };
export type Loan = { id: string; copy: string; reader: string; start: string; due: string; originalDue: string; returned: string | null; renewed: boolean; returnCondition: string | null; reason: string | null; late: boolean | null; returnedAt: string | null };
export type Library = { books: Book[]; copies: Copy[]; readers: Reader[]; loans: Loan[] };

export function day(offset = 0, from?: string) {
  const base = from ?? new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short" }).format(new Date());
  const date = new Date(base + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
export const shortDate = (value: string) => value.split("-").reverse().join("/");
export const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/đ/g, "d").trim().replace(/\s+/g, " ");
export const opened = (loan: Loan) => !loan.returned;
function activeTitle(db: Library, copy: Copy) {
  return !copy.retired && db.books.some(book => book.id === copy.bookId && book.active);
}

export function copyStatus(db: Library, copy: Copy) {
  if (copy.borrowed) return "Đang mượn";
  if (!activeTitle(db, copy)) return "Ngừng lưu hành";
  return copy.condition === "Tốt" ? "Sẵn sàng cho mượn" : copy.condition;
}
export const available = (db: Library, copy: Copy) => !copy.borrowed && copy.condition === "Tốt" && activeTitle(db, copy);
export const copiesOf = (db: Library, id: string) => db.copies.filter((copy) => copy.bookId === id);
export const titleOf = (db: Library, barcode: string) => db.books.find((book) => book.id === db.copies.find((copy) => copy.barcode === barcode)?.bookId)?.title ?? barcode;
export const cardStatus = (reader: Reader) => reader.locked ? "Đã khóa" : reader.expiry < day() ? "Hết hạn" : "Hoạt động";
export const loanStatus = (loan: Loan) => loan.returned ? "Đã trả" : loan.due < day() ? "Quá hạn" : loan.due === day() ? "Đến hạn hôm nay" : loan.due <= day(2) ? "Sắp đến hạn" : "Đang mượn";

export function borrowError(db: Library, card: string, barcode: string) {
  const reader = db.readers.find(({ id }) => id === card);
  if (!reader) return "Không tìm thấy mã thẻ.";
  if (reader.locked) return "Thẻ đã khóa. Bạn vẫn có thể nhận trả sách.";
  if (reader.expiry < day()) return "Thẻ đã hết hạn. Bạn vẫn có thể nhận trả sách.";
  const copy = db.copies.find((item) => item.barcode === barcode);
  if (!copy) return "Không tìm thấy mã vạch.";
  const loans = db.loans.filter((loan) => opened(loan) && loan.reader === card);
  if (loans.some((loan) => loan.due < day())) return "Độc giả có phiếu quá hạn.";
  if (loans.length >= 3) return "Độc giả đã đạt giới hạn 3 phiếu đang mở.";
  if (copy.borrowed || db.loans.some((loan) => opened(loan) && loan.copy === barcode)) return "Bản sách này đang được mượn.";
  if (!available(db, copy)) return "Bản sách hiện không thể cho mượn.";
  if (loans.some((loan) => db.copies.find((item) => item.barcode === loan.copy)?.bookId === copy.bookId)) return "Độc giả đang giữ một bản của đầu sách này.";
  if (reader.expiry < day(14)) return "Hạn thẻ ngắn hơn thời hạn mượn 14 ngày.";
}

export function renewError(db: Library, loan: Loan) {
  const reader = db.readers.find(({ id }) => id === loan.reader);
  if (!opened(loan)) return "Phiếu đã đóng.";
  if (loan.renewed) return "Phiếu đã được gia hạn một lần.";
  if (!reader || cardStatus(reader) !== "Hoạt động") return "Thẻ không còn hiệu lực.";
  if (db.loans.some((item) => item.reader === loan.reader && opened(item) && item.due < day())) return "Độc giả còn phiếu quá hạn.";
  if (day(7, loan.due) > reader.expiry) return "Hạn mới vượt quá hạn thẻ.";
}

export const PAGE_SIZE = 12;
export function pageSlice<T>(rows: T[], page: number) {
  return rows.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE);
}
export function returnInfo(loan: Loan) {
  return [loan.returnCondition || "Chưa ghi nhận", loan.reason, loan.late ? "Trả trễ" : null].filter(Boolean).join(" · ");
}
export function matchesLoanFilter(loan: Loan, filter: string) {
  return filter === "Tất cả" || (filter === "Đang mượn" ? opened(loan) : loanStatus(loan) === filter);
}
