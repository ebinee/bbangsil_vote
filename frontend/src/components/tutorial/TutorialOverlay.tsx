"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

export interface TutorialStep {
  /** 강조할 요소의 data-tour 값. null이면 화면 가운데에 말풍선만 띄운다. */
  target: string | null;
  title: string;
  text: string;
  /** 이 액션이 일어나야 다음 단계로 넘어간다(직접 눌러보기). 없으면 "다음" 버튼. */
  waitFor?: string;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6;
const BUBBLE_WIDTH = 300;

function sameRect(a: Rect | null, b: Rect | null) {
  return (
    a === b ||
    (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height)
  );
}

/**
 * 게임 튜토리얼식 오버레이. 강조한 요소 주변만 뚫린 어두운 막을 깔아서
 * 그 요소만 실제로 누를 수 있게 하고, 말풍선이 단계마다 그 요소 옆으로 움직인다.
 */
export function TutorialOverlay({
  containerRef,
  steps,
  index,
  onNext,
  onExit,
}: {
  containerRef: RefObject<HTMLElement | null>;
  steps: TutorialStep[];
  index: number;
  onNext: () => void;
  onExit: () => void;
}) {
  const step = steps[index];
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  const [nudge, setNudge] = useState(0);
  const rectRef = useRef<Rect | null>(null);

  // 단계가 바뀌면 대상 요소를 화면 가운데로 스크롤
  useLayoutEffect(() => {
    if (!step.target) return;
    const el = containerRef.current?.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [containerRef, step.target]);

  // 스크롤/애니메이션 중에도 구멍과 말풍선이 따라가도록 매 프레임 위치를 확인한다
  useEffect(() => {
    let frame = 0;
    function tick() {
      const el = step.target
        ? containerRef.current?.querySelector<HTMLElement>(`[data-tour="${step.target}"]`)
        : null;
      let next: Rect | null = null;
      if (el) {
        const r = el.getBoundingClientRect();
        next = {
          top: Math.round(r.top - PAD),
          left: Math.round(r.left - PAD),
          width: Math.round(r.width + PAD * 2),
          height: Math.round(r.height + PAD * 2),
        };
      }
      if (!sameRect(next, rectRef.current)) {
        rectRef.current = next;
        setRect(next);
      }
      setViewport((v) => (v.w === window.innerWidth && v.h === window.innerHeight ? v : { w: window.innerWidth, h: window.innerHeight }));
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [containerRef, step.target]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onExit();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExit]);

  // 막힌 곳을 누르면 말풍선을 살짝 흔들어서 "여기를 눌러야 해요"를 알려준다
  function blockedClick() {
    setNudge((n) => n + 1);
  }

  const dim = "fixed z-[60] bg-ink/55 transition-all duration-300 ease-out";
  const hole = rect;

  const bubbleWidth = Math.min(BUBBLE_WIDTH, viewport.w - 32);
  let bubbleStyle: React.CSSProperties;
  if (!hole) {
    bubbleStyle = { top: viewport.h / 2, left: (viewport.w - bubbleWidth) / 2, transform: "translateY(-50%)" };
  } else {
    const left = Math.max(16, Math.min(hole.left + hole.width / 2 - bubbleWidth / 2, viewport.w - bubbleWidth - 16));
    const below = hole.top + hole.height + 220 < viewport.h || hole.top < 240;
    bubbleStyle = below ? { top: hole.top + hole.height + 12, left } : { top: hole.top - 12, left, transform: "translateY(-100%)" };
  }

  return (
    <>
      {hole ? (
        <>
          <div className={dim} style={{ top: 0, left: 0, right: 0, height: Math.max(0, hole.top) }} onClick={blockedClick} />
          <div className={dim} style={{ top: hole.top + hole.height, left: 0, right: 0, bottom: 0 }} onClick={blockedClick} />
          <div className={dim} style={{ top: hole.top, left: 0, width: Math.max(0, hole.left), height: hole.height }} onClick={blockedClick} />
          <div className={dim} style={{ top: hole.top, left: hole.left + hole.width, right: 0, height: hole.height }} onClick={blockedClick} />
          <div
            className="pointer-events-none fixed z-[61] rounded-xl ring-4 ring-accent/80 transition-all duration-300 ease-out tutorial-pulse"
            style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height }}
          />
        </>
      ) : (
        <div className="fixed inset-0 z-[60] bg-ink/55" onClick={blockedClick} />
      )}

      <div
        key={`${index}-${nudge}`}
        role="dialog"
        aria-live="polite"
        className={`fixed z-[70] rounded-2xl border border-accent/30 bg-paper p-4 shadow-2xl transition-all duration-300 ease-out ${
          nudge > 0 ? "tutorial-shake" : "tutorial-pop"
        }`}
        style={{ ...bubbleStyle, width: bubbleWidth }}
      >
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-accent">
            {index + 1} / {steps.length}
          </span>
          <button type="button" onClick={onExit} className="text-xs text-ink-soft hover:text-ink">
            건너뛰기
          </button>
        </div>
        <p className="mb-1 font-display text-lg text-ink">{step.title}</p>
        <p className="text-sm leading-relaxed text-ink">{step.text}</p>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex gap-1">
            {steps.map((s, i) => (
              <span key={i} className={`h-1.5 rounded-full ${i === index ? "w-4 bg-accent" : i < index ? "w-1.5 bg-accent/50" : "w-1.5 bg-line"}`} />
            ))}
          </div>
          {step.waitFor ? (
            <span className="animate-bounce text-sm font-semibold text-accent">👆 직접 눌러보세요</span>
          ) : (
            <button
              type="button"
              onClick={onNext}
              autoFocus
              className="rounded-md bg-accent px-4 py-1.5 text-sm font-semibold text-paper hover:bg-accent-dark"
            >
              {index === steps.length - 1 ? "완료" : "다음"}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
