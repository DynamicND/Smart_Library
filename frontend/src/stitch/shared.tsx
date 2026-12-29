import { useState, type ReactNode } from "react";
import { coverImages } from "./coverImages";

export type CoverBook = { id: string; title: string; author: string };

export const bookLink = (book: CoverBook) =>
  "#/sach/" + encodeURIComponent(book.id);

export function BookCover({
  book,
  className,
}: {
  book?: CoverBook;
  className: string;
}) {
  const src = book ? coverImages[book.title + " | " + book.author] : undefined;
  const [failedImage, setFailedImage] = useState<string>();
  if (src && src !== failedImage) {
    return (
      <img
        className={className}
        src={src}
        alt=""
        loading="lazy"
        onError={() => setFailedImage(src)}
      />
    );
  }
  return (
    <div
      className={
        className +
        " cover-fallback flex min-w-0 shrink-0 flex-col items-center justify-center gap-2 overflow-hidden border border-outline-variant bg-secondary-container p-2 text-center text-on-secondary-container"
      }
    >
      <span
        className="material-symbols-outlined text-[22px]"
        aria-hidden="true"
      >
        menu_book
      </span>
      {book && (
        <span
          aria-hidden="true"
          className="cover-title w-full text-label-sm leading-tight"
        >
          {book.title}
        </span>
      )}
    </div>
  );
}

export function pillClass(status: string) {
  const color = ["Quá hạn", "Đã khóa", "Hỏng", "Mất"].includes(status)
    ? "bg-error-container text-on-error-container"
    : ["Sắp đến hạn", "Đến hạn hôm nay"].includes(status)
      ? "bg-tertiary-fixed text-on-tertiary-fixed"
      : ["Đang mượn", "Hoạt động", "Sẵn sàng", "Sẵn sàng cho mượn"].includes(
            status,
          )
        ? "bg-primary-fixed text-on-primary-fixed-variant"
        : "bg-surface-container-high text-on-surface-variant";
  return (
    "inline-flex items-center rounded-lg px-2.5 py-1 font-label-sm text-label-sm " +
    color
  );
}

export function emptyRow(columns: number, text: string): ReactNode {
  return (
    <tr>
      <td
        colSpan={columns}
        className="px-4 py-10 text-center text-on-surface-variant"
      >
        <p role="status">{text}</p>
      </td>
    </tr>
  );
}
