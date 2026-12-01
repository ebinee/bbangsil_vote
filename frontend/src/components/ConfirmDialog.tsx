"use client";

import { useEffect, type ReactNode } from "react";

/** 앱 테마에 맞춘 확인 팝업. window.confirm 대신 쓴다. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = "확인",
  cancelLabel = "취소",
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center"
      onClick={() => !busy && onCancel()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="tutorial-pop w-full max-w-sm rounded-2xl border border-line bg-paper p-5 shadow-xl"
      >
        <h2 className="mb-2 text-xl text-ink">{title}</h2>
        {children && <div className="mb-5 text-sm leading-relaxed text-ink-soft">{children}</div>}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-md border border-line px-4 py-2 text-sm text-ink-soft hover:bg-cream disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            autoFocus
            className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-paper hover:bg-accent-dark disabled:opacity-50"
          >
            {busy ? "처리 중..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
