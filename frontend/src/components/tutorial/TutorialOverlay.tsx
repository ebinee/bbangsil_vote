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
  // 실제로 스크롤을 따라가는 중(매 프레임 측정)엔 CSS 전환을 끄고(목표가 계속
  // 움직이는데 전환까지 겹치면 쫓아가다 덜컹거린다), 스크롤 없이 단계만 바뀐
  // 경우엔 켜서 이전 위치에서 새 위치로 부드럽게 슬라이드하게 한다.
  const [tracking, setTracking] = useState(false);

  // 단계가 바뀌면 대상 요소가 보이게 스크롤한다. "center"로 매번 화면 한가운데로
  // 크게 끌어오면 모바일에서 스크롤 폭이 쓸데없이 커서 더 어색하게 느껴지므로,
  // 이미 보이면 가만히 두고 안 보일 때만 가장 가까운 쪽으로 살짝 당긴다.
  useLayoutEffect(() => {
    if (!step.target) return;
    const el = containerRef.current?.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [containerRef, step.target]);

  // 구멍/말풍선이 스크롤을 따라가도록 위치를 확인한다. 타겟이 이미 화면 안에
  // 있어서 scrollIntoView가 실제로는 아무것도 움직이지 않는 단계도 많은데,
  // 예전엔 그런 경우에도 무조건 0.5초 동안 매 프레임 getBoundingClientRect(강제
  // 레이아웃 계산)를 돌려서 단계 전환마다 불필요하게 버벅였다. 이제는 실제로
  // 스크롤 이벤트가 들어올 때만 프레임 단위 추적을 켠다 — 안 움직이면 최초
  // 1회 측정 이후 추가 작업이 전혀 없다.
  useEffect(() => {
    const container = containerRef.current;

    function measure() {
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
      // 모바일 주소창이 접히고 펴지면서 실제 보이는 영역 크기가 바뀌는 걸 반영하려고
      // visualViewport가 있으면 그걸 쓴다(layout viewport 기준인 innerWidth/Height는
      // 주소창이 접혀도 안 바뀌어서 화면과 어긋난다).
      const vv = window.visualViewport;
      const w = vv?.width ?? window.innerWidth;
      const h = vv?.height ?? window.innerHeight;
      setViewport((v) => (v.w === w && v.h === h ? v : { w, h }));
    }

    measure();

    let frame = 0;
    let trackUntil = 0; // 이 시각까지는 스크롤/뷰포트 변화가 "진행 중"이라고 보고 매 프레임 측정한다
    const SETTLE_MS = 150; // 마지막 이벤트 이후 이만큼은 더 따라간다(관성/보정 스크롤, 주소창 접힘 애니메이션 대비)

    function tick(now: number) {
      if (now >= trackUntil) {
        frame = 0;
        setTracking(false);
        return;
      }
      measure();
      frame = requestAnimationFrame(tick);
    }

    // 스크롤뿐 아니라 뷰포트 크기 변화(모바일 주소창 접힘/펴짐)도 같은 방식으로
    // 추적한다 — 그냥 resize로 한 번 측정만 하면 전환 애니메이션이 걸린 채로
    // 갑자기 튀어서(포커스가 화면과 어긋나는 것처럼 보임) tracking 모드로 처리한다.
    function onViewportChange() {
      setTracking(true);
      trackUntil = performance.now() + SETTLE_MS;
      if (!frame) frame = requestAnimationFrame(tick);
    }

    const visualViewport = window.visualViewport;
    container?.addEventListener("scroll", onViewportChange, { passive: true });
    window.addEventListener("resize", onViewportChange);
    visualViewport?.addEventListener("resize", onViewportChange);
    visualViewport?.addEventListener("scroll", onViewportChange);
    return () => {
      cancelAnimationFrame(frame);
      container?.removeEventListener("scroll", onViewportChange);
      window.removeEventListener("resize", onViewportChange);
      visualViewport?.removeEventListener("resize", onViewportChange);
      visualViewport?.removeEventListener("scroll", onViewportChange);
      setTracking(false); // 다음 단계는 항상 "전환 켜짐"으로 시작한다
    };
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

  // 클릭을 막는 투명한 영역(구멍 바깥 4조각)과 실제로 눈에 보이는 어둡게 처리는
  // 분리한다. 예전엔 어두운 배경 자체를 4조각으로 나눠 그렸는데, 조각 경계가
  // 서브픽셀 반올림으로 살짝 어긋나면 화면에 가느다란 선이 보이는 문제가 있었다.
  // 보이는 어둠은 구멍 요소 하나에 거대한 box-shadow를 둘러서(spotlight 기법)
  // 이음새 없이 한 번에 그린다.
  const catchClick = "fixed z-[60]";
  const moveClass = tracking ? "" : "transition-all duration-150 ease-out";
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
          <div className={catchClick} style={{ top: 0, left: 0, right: 0, height: Math.max(0, hole.top) }} onClick={blockedClick} />
          <div className={catchClick} style={{ top: hole.top + hole.height, left: 0, right: 0, bottom: 0 }} onClick={blockedClick} />
          <div className={catchClick} style={{ top: hole.top, left: 0, width: Math.max(0, hole.left), height: hole.height }} onClick={blockedClick} />
          <div className={catchClick} style={{ top: hole.top, left: hole.left + hole.width, right: 0, height: hole.height }} onClick={blockedClick} />
          <div
            className={`pointer-events-none fixed z-[59] rounded-xl ${moveClass}`}
            style={{
              top: hole.top,
              left: hole.left,
              width: hole.width,
              height: hole.height,
              boxShadow: "0 0 0 9999px rgb(46 27 18 / 0.55)",
            }}
          />
          <div
            className={`pointer-events-none fixed z-[61] rounded-xl ring-4 ring-accent/80 tutorial-pulse ${moveClass}`}
            style={{ top: hole.top, left: hole.left, width: hole.width, height: hole.height }}
          />
        </>
      ) : (
        <div className="fixed inset-0 z-[60] bg-ink/55 tutorial-pop" onClick={blockedClick} />
      )}

      <div
        key={`${index}-${nudge}`}
        role="dialog"
        aria-live="polite"
        className={`fixed z-[70] rounded-2xl border border-accent/30 bg-paper p-4 shadow-2xl ${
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
