"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { TutorialOverlay, type TutorialStep } from "@/components/tutorial/TutorialOverlay";

export type Emit = (action: string) => void;

function readSeen(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return true; // 저장소를 못 쓰는 환경이면 자동으로 띄우지 않는다(버튼으로는 언제든 가능)
  }
}

function markSeen(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // 무시
  }
}

/**
 * "사용법" 버튼 + 연습 모드. 연습 모드는 가짜 데이터로 된 화면(sandbox) 위에서
 * 튜토리얼 말풍선이 단계별로 움직이고, 사용자가 직접 눌러야 다음으로 넘어간다.
 * 처음 방문하면 바로 연습 모드를 띄우지 않고, 먼저 들을지/건너뛸지 물어본다.
 * 실제 서버에는 아무 요청도 보내지 않는다.
 */
export function TutorialLauncher({
  storageKey,
  title,
  steps,
  renderSandbox,
}: {
  storageKey: string;
  title: string;
  steps: TutorialStep[];
  renderSandbox: (emit: Emit) => ReactNode;
}) {
  // 로그인 확인 후 클라이언트에서만 그려지는 화면이라 첫 렌더에서 바로 저장소를 읽어도 된다.
  const [offerOpen, setOfferOpen] = useState(() => typeof window !== "undefined" && !readSeen(storageKey));
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [lastAction, setLastAction] = useState<{ action: string; seq: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // 연습 화면이 떠 있는 동안 뒤 페이지가 같이 스크롤되지 않게 막는다
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const emit = useCallback<Emit>((action) => {
    setLastAction((prev) => ({ action, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  // 지금 단계가 기다리던 동작이면 다음으로 넘어간다. 예전엔 결과를 보여주려고
  // 0.65초를 일부러 묵혔는데, 그동안 연습 화면은 이미 바뀌어 있어서 포커스만
  // 뒤늦게 쫓아가는 것처럼 보였다. 지연을 거의 없애서 포커스가 바로 따라가게 한다.
  useEffect(() => {
    if (!lastAction || steps[index]?.waitFor !== lastAction.action) return;
    const timer = window.setTimeout(() => setIndex(index + 1), 50);
    return () => window.clearTimeout(timer);
  }, [lastAction, index, steps]);

  const exit = useCallback(() => {
    markSeen(storageKey);
    setOpen(false);
  }, [storageKey]);

  function next() {
    if (index >= steps.length - 1) exit();
    else setIndex(index + 1);
  }

  function start() {
    setIndex(0);
    setLastAction(null);
    setRun((r) => r + 1); // 연습 화면을 처음 상태로 되돌린다
    setOpen(true);
  }

  function acceptOffer() {
    setOfferOpen(false);
    start();
  }

  function declineOffer() {
    markSeen(storageKey);
    setOfferOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={start}
        className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-paper px-3 py-1 text-xs text-accent hover:bg-accent/10"
      >
        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-paper">
          ?
        </span>
        사용법
      </button>

      <ConfirmDialog
        open={offerOpen}
        title="사용법을 먼저 볼까요?"
        confirmLabel="시작하기"
        cancelLabel="건너뛰기"
        onConfirm={acceptOffer}
        onCancel={declineOffer}
      >
        {title}을 해볼 수 있어요. 실제 데이터는 영향이 없어요.
      </ConfirmDialog>

      {open && (
        <div ref={scrollRef} className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-cream">
          <div
            data-tour-header
            className="sticky top-0 z-10 border-b border-line bg-paper pt-[env(safe-area-inset-top)]"
          >
            <div className="flex min-h-12 items-center justify-between gap-2 px-4 py-2">
              <span className="text-sm text-ink">
                <span className="mr-2 rounded bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-paper">연습 모드</span>
                {title}
              </span>
              <span className="text-right text-[11px] text-ink-soft">실제 데이터에는 영향이 없어요</span>
            </div>
          </div>
          <div ref={contentRef} className="relative mx-auto max-w-2xl px-4 pb-80 pt-6">
            <div key={run}>{renderSandbox(emit)}</div>
            <TutorialOverlay
              scrollRef={scrollRef}
              contentRef={contentRef}
              steps={steps}
              index={index}
              onNext={next}
              onExit={exit}
            />
          </div>
        </div>
      )}
    </>
  );
}
