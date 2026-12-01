"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

export interface TutorialStep {
  /**
   * 강조할 요소의 data-tour 값. 같은 값을 여러 요소에 붙이면 그 요소들을 모두 감싸는 영역을 강조한다.
   * null이면 화면 가운데에 말풍선만 띄운다.
   */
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
const BUBBLE_GAP = 14;
const DIM = "rgb(46 27 18 / 0.55)";

function sameRect(a: Rect | null, b: Rect | null) {
  return (
    a === b ||
    (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height)
  );
}

/** 가로 스크롤 영역(표 등) 안에 있는 대상이 화면 밖이면 가로로 가운데까지 스크롤한다. */
function revealHorizontally(el: HTMLElement, stopAt: HTMLElement) {
  let parent = el.parentElement;
  while (parent && parent !== stopAt) {
    const overflowX = getComputedStyle(parent).overflowX;
    if ((overflowX === "auto" || overflowX === "scroll") && parent.scrollWidth > parent.clientWidth) {
      const p = parent.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const delta = r.left + r.width / 2 - (p.left + p.width / 2);
      parent.scrollBy({ left: delta, behavior: "smooth" });
    }
    parent = parent.parentElement;
  }
}

/**
 * 게임 튜토리얼식 오버레이.
 *
 * 강조 구멍·말풍선·클릭 차단막을 화면 고정(fixed) 좌표가 아니라 연습 화면 "콘텐츠 안" 좌표에 그린다.
 * 그래서 콘텐츠와 함께 스크롤되고, iOS/카톡 인앱 브라우저처럼 화면 고정 좌표와
 * getBoundingClientRect가 어긋나는 환경에서도 구멍이 엉뚱한 곳에 생기지 않는다.
 * (예전에는 구멍이 어긋나서 실제 버튼을 눌러도 막힌 곳으로 판정돼 말풍선이 계속 흔들렸다.)
 */
export function TutorialOverlay({
  scrollRef,
  contentRef,
  steps,
  index,
  onNext,
  onExit,
}: {
  /** 스크롤되는 연습 모드 컨테이너 */
  scrollRef: RefObject<HTMLElement | null>;
  /** 오버레이가 그려지는 콘텐츠 영역(position: relative). 이 컴포넌트는 이 요소 안에 렌더링되어야 한다. */
  contentRef: RefObject<HTMLElement | null>;
  steps: TutorialStep[];
  index: number;
  onNext: () => void;
  onExit: () => void;
}) {
  const step = steps[index];
  const [hole, setHole] = useState<Rect | null>(null);
  const [contentWidth, setContentWidth] = useState(0);
  const [nudge, setNudge] = useState({ index, count: 0 });
  const holeRef = useRef<Rect | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const scrolledFor = useRef<number | null>(null);

  // 대상 위치를 매 프레임 콘텐츠 기준 좌표로 잰다(내용이 늘거나 가로 스크롤돼도 따라가도록)
  useEffect(() => {
    let frame = 0;
    scrolledFor.current = null;

    function measure(content: HTMLElement): Rect | null {
      if (!step.target) return null;
      const els = content.querySelectorAll<HTMLElement>(`[data-tour="${step.target}"]`);
      const base = content.getBoundingClientRect();
      let top = Infinity;
      let left = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      els.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return;
        top = Math.min(top, r.top);
        left = Math.min(left, r.left);
        right = Math.max(right, r.right);
        bottom = Math.max(bottom, r.bottom);
      });
      if (top === Infinity) return null;
      const l = Math.max(0, Math.round(left - base.left - PAD));
      const r = Math.min(content.clientWidth, Math.round(right - base.left + PAD));
      const t = Math.round(top - base.top - PAD);
      return { top: t, left: l, width: Math.max(0, r - l), height: Math.round(bottom - top + PAD * 2) };
    }

    function scrollToStep(content: HTMLElement, rect: Rect | null) {
      const scroller = scrollRef.current;
      const bubble = bubbleRef.current;
      if (!scroller || !rect || !bubble) return;
      // 화면 크기에 따라 숨겨진(표/카드 중 하나) 요소는 건너뛴다
      const first = Array.from(content.querySelectorAll<HTMLElement>(`[data-tour="${step.target}"]`)).find(
        (el) => el.getClientRects().length > 0,
      );
      if (first) revealHorizontally(first, content);

      const header = scroller.querySelector<HTMLElement>("[data-tour-header]");
      const headerH = header?.offsetHeight ?? 0;
      const contentTop = content.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      const unionTop = contentTop + rect.top - 12;
      const unionBottom = contentTop + rect.top + rect.height + BUBBLE_GAP + bubble.offsetHeight + 12;
      const viewH = scroller.clientHeight - headerH;
      const unionH = unionBottom - unionTop;
      const target = unionH <= viewH ? unionTop - headerH - (viewH - unionH) / 2 : unionTop - headerH;
      scroller.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
    }

    function tick() {
      const content = contentRef.current;
      if (content) {
        const next = measure(content);
        if (!sameRect(next, holeRef.current)) {
          holeRef.current = next;
          setHole(next);
        }
        setContentWidth((w) => (w === content.clientWidth ? w : content.clientWidth));
        // 말풍선까지 그려진 첫 프레임에 한 번만, 대상+말풍선이 함께 보이도록 스크롤
        if (scrolledFor.current !== index && next && bubbleRef.current) {
          scrolledFor.current = index;
          scrollToStep(content, next);
        }
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [contentRef, scrollRef, step.target, index]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onExit();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExit]);

  // 키보드 사용자를 위해 "다음" 버튼에 포커스. 모바일에서 화면이 튀지 않게 스크롤은 막는다.
  useEffect(() => {
    if (!step.waitFor) nextButtonRef.current?.focus({ preventScroll: true });
  }, [index, step.waitFor]);

  // 막힌 곳을 누르면 말풍선을 살짝 흔들어서 "여기를 눌러야 해요"를 알려준다.
  // 단계가 바뀌면 흔들림 상태는 초기화된다.
  const shakeCount = nudge.index === index ? nudge.count : 0;
  function blockedClick() {
    setNudge((prev) => ({ index, count: prev.index === index ? prev.count + 1 : 1 }));
  }

  const showHole = step.target !== null && hole !== null;
  const bubbleWidth = Math.min(BUBBLE_WIDTH, Math.max(0, (contentWidth || BUBBLE_WIDTH + 32) - 16));
  let bubbleStyle: React.CSSProperties;
  let bubblePosition: string;
  if (showHole && hole) {
    const left = Math.max(8, Math.min(hole.left + hole.width / 2 - bubbleWidth / 2, contentWidth - bubbleWidth - 8));
    bubbleStyle = { top: hole.top + hole.height + BUBBLE_GAP, left, width: bubbleWidth };
    bubblePosition = "absolute";
  } else {
    bubbleStyle = { top: "50%", left: "50%", width: Math.min(BUBBLE_WIDTH, 340), transform: "translate(-50%, -50%)" };
    bubblePosition = "fixed";
  }

  const bubble = (
    <div
      ref={bubbleRef}
      key={`${index}-${shakeCount}`}
      role="dialog"
      aria-live="polite"
      className={`${bubblePosition} z-[70] max-w-[calc(100vw-2rem)] rounded-2xl border border-accent/30 bg-paper p-4 shadow-2xl ${
        shakeCount > 0 ? "tutorial-shake" : "tutorial-pop"
      }`}
      style={bubbleStyle}
    >
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-semibold text-accent">
          {index + 1} / {steps.length}
        </span>
        <button type="button" onClick={onExit} className="-m-2 p-2 text-xs text-ink-soft hover:text-ink">
          건너뛰기
        </button>
      </div>
      <p className="mb-1 font-display text-lg text-ink">{step.title}</p>
      <p className="text-sm leading-relaxed text-ink">{step.text}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex gap-1">
          {steps.map((s, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full ${i === index ? "w-4 bg-accent" : i < index ? "w-1.5 bg-accent/50" : "w-1.5 bg-line"}`}
            />
          ))}
        </div>
        {step.waitFor ? (
          <span className="animate-bounce whitespace-nowrap text-sm font-semibold text-accent">👆 직접 눌러보세요</span>
        ) : (
          <button
            ref={nextButtonRef}
            type="button"
            onClick={onNext}
            className="rounded-md bg-accent px-4 py-1.5 text-sm font-semibold text-paper hover:bg-accent-dark"
          >
            {index === steps.length - 1 ? "완료" : "다음"}
          </button>
        )}
      </div>
    </div>
  );

  if (!showHole || !hole) {
    return (
      <>
        <div className="fixed inset-0 z-[60]" style={{ background: DIM }} onClick={blockedClick} />
        {bubble}
      </>
    );
  }

  const bottom = hole.top + hole.height;
  const right = hole.left + hole.width;
  // 투명한 차단막 4장: 구멍 바깥을 누르면 막고 말풍선을 흔든다. 구멍 안은 실제 화면이 그대로 눌린다.
  const blocker = "absolute z-[60]";

  return (
    <>
      <div className={blocker} style={{ top: 0, left: 0, right: 0, height: Math.max(0, hole.top) }} onClick={blockedClick} />
      <div className={blocker} style={{ top: bottom, left: 0, right: 0, bottom: 0 }} onClick={blockedClick} />
      <div className={blocker} style={{ top: hole.top, left: 0, width: hole.left, height: hole.height }} onClick={blockedClick} />
      <div className={blocker} style={{ top: hole.top, left: right, right: 0, height: hole.height }} onClick={blockedClick} />

      {/* 구멍: 아주 큰 그림자로 바깥을 어둡게 칠한다. 클릭은 통과시킨다. */}
      <div
        className="pointer-events-none absolute z-[60] rounded-xl transition-[top,left,width,height] duration-200 ease-out"
        style={{
          top: hole.top,
          left: hole.left,
          width: hole.width,
          height: hole.height,
          boxShadow: `0 0 0 4px rgb(138 58 40 / 0.85), 0 0 0 200vmax ${DIM}`,
        }}
      >
        <div className="tutorial-pulse absolute inset-0 rounded-xl" />
      </div>

      {bubble}
    </>
  );
}
