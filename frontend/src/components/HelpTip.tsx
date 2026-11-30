"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 작은 "?" 아이콘. 마우스를 올리거나(PC) 탭하면(모바일) 설명 말풍선이 뜬다.
 * title 속성은 모바일에서 안 보여서 직접 만든다.
 */
export function HelpTip({ text, align = "center" }: { text: string; align?: "left" | "center" | "right" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function close(event: MouseEvent | TouchEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, [open]);

  const position =
    align === "left" ? "left-0" : align === "right" ? "right-0" : "left-1/2 -translate-x-1/2";

  return (
    <span
      ref={ref}
      className="relative inline-flex align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label="도움말"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="ml-1 flex h-4 w-4 items-center justify-center rounded-full border border-ink-soft/40 text-[10px] font-bold normal-case leading-none text-ink-soft hover:border-accent hover:text-accent"
      >
        ?
      </button>
      {open && (
        <span
          role="tooltip"
          className={`absolute top-full z-30 mt-1.5 w-56 whitespace-normal rounded-md bg-ink px-3 py-2 text-left text-xs font-normal normal-case leading-relaxed text-paper shadow-lg ${position}`}
        >
          {text}
        </span>
      )}
    </span>
  );
}
