import { useEffect, useRef, type ReactNode } from "react";

export function StitchDialog({
  title,
  dismiss,
  children,
}: {
  title: string;
  dismiss: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      aria-label={title}
      className="stitch-dialog m-auto w-[30rem] max-w-[calc(100%-2rem)] rounded-xl border border-outline-variant bg-surface-container-lowest p-6 text-on-surface backdrop:bg-black/40"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-headline-sm text-headline-sm">{title}</h2>
        <button type="button" className="ghost" onClick={dismiss}>
          Đóng
        </button>
      </div>
      {children}
    </dialog>
  );
}
