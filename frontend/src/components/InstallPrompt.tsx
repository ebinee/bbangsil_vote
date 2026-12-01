"use client";

import { useEffect, useState } from "react";

/**
 * "홈 화면에 추가" 안내 배너.
 *
 * - 카카오톡 인앱 브라우저: 홈 화면 추가가 불가능하다. kakaotalk://web/openExternal 스킴으로
 *   기본 브라우저(iOS 사파리 / 안드로이드 크롬 등)에서 같은 주소를 열어준다.
 * - 그 밖의 인앱 브라우저(인스타·네이버 등): 메뉴에서 "다른 브라우저로 열기"를 안내한다.
 * - 안드로이드 크롬/삼성인터넷: beforeinstallprompt 이벤트를 받아 버튼 한 번으로 설치 창을 띄운다.
 * - iOS 사파리: 설치 API가 없어서 공유 버튼 → "홈 화면에 추가" 순서를 그림으로 안내한다.
 * - 이미 홈 화면 앱(standalone)으로 열었으면 아무것도 띄우지 않는다.
 */

const DISMISS_KEY = "bbangsil.install.dismissedAt";
const DISMISS_DAYS = 7;

type Mode = "kakao" | "inapp" | "android-prompt" | "android-manual" | "ios";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS(ua: string) {
  // iPadOS는 데스크톱 맥처럼 보이므로 터치 지원 여부로 구분
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

function detectMode(): Mode | null {
  const ua = navigator.userAgent;
  if (/KAKAOTALK/i.test(ua)) return "kakao";
  if (/Instagram|FBAN|FBAV|NAVER\(inapp|Line\/|everytimeApp|DaumApps|wv\)/i.test(ua)) return "inapp";
  if (isIOS(ua)) return "ios";
  if (/Android/i.test(ua)) return "android-manual"; // beforeinstallprompt가 오면 android-prompt로 바뀐다
  return null;
}

function recentlyDismissed() {
  try {
    const at = Number(window.localStorage.getItem(DISMISS_KEY));
    return at > 0 && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

function openInExternalBrowser() {
  const url = window.location.href;
  window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
}

function ShareIcon() {
  return (
    <svg className="inline-block align-[-3px]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="공유 버튼">
      <path d="M12 3v12" />
      <path d="m8 7 4-4 4 4" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

function PlusSquareIcon() {
  return (
    <svg className="inline-block align-[-3px]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

export function InstallPrompt() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (isStandalone() || recentlyDismissed()) return;
    // 마운트 직후 한 번 환경을 판별한다(서버 렌더링 결과와 어긋나지 않도록 effect에서)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(detectMode());
    setHidden(false);

    function onBeforeInstall(event: Event) {
      event.preventDefault(); // 브라우저 기본 미니 배너 대신 우리 배너의 버튼으로 띄운다
      setDeferred(event as BeforeInstallPromptEvent);
      setMode("android-prompt");
    }
    function onInstalled() {
      setHidden(true);
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function dismiss() {
    setHidden(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // 무시
    }
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === "accepted") setHidden(true);
    else setMode("android-manual");
  }

  if (hidden || !mode) return null;

  let title: string;
  let body: React.ReactNode;
  let action: React.ReactNode = null;

  switch (mode) {
    case "kakao":
      title = "홈 화면에 빵실빵실 추가하기";
      body = (
        <>
          카톡 안에서는 홈 화면에 추가할 수 없어요. 아래 버튼으로 브라우저에서 연 다음 추가해 주세요.
          <span className="mt-1 block text-[11px] text-ink-soft">브라우저에서는 한 번 더 로그인해야 해요.</span>
        </>
      );
      action = (
        <button type="button" onClick={openInExternalBrowser} className="rounded-md bg-accent px-3 py-2 text-sm font-semibold text-paper hover:bg-accent-dark">
          브라우저로 열기
        </button>
      );
      break;
    case "inapp":
      title = "홈 화면에 빵실빵실 추가하기";
      body = "이 앱 안에서는 홈 화면에 추가할 수 없어요. 오른쪽 위(또는 아래) 메뉴에서 「다른 브라우저로 열기」를 누른 뒤 추가해 주세요.";
      break;
    case "android-prompt":
      title = "빵실빵실을 앱처럼 쓰기";
      body = "홈 화면에 추가하면 앱처럼 바로 열 수 있어요.";
      action = (
        <button type="button" onClick={install} className="rounded-md bg-accent px-3 py-2 text-sm font-semibold text-paper hover:bg-accent-dark">
          홈 화면에 추가
        </button>
      );
      break;
    case "android-manual":
      title = "빵실빵실을 앱처럼 쓰기";
      body = (
        <>
          브라우저 메뉴(<b>⋮</b>)에서 <b>「홈 화면에 추가」</b> 또는 <b>「앱 설치」</b>를 눌러주세요.
        </>
      );
      break;
    case "ios":
      title = "빵실빵실을 앱처럼 쓰기";
      body = expanded ? (
        <ol className="mt-1 list-decimal space-y-1 pl-4">
          <li>
            화면 아래(또는 위)의 공유 버튼 <ShareIcon />을 눌러요.
            <span className="block text-[11px] text-ink-soft">안 보이면 「···」 버튼을 먼저 눌러보세요.</span>
          </li>
          <li>
            목록을 내려 <b>「홈 화면에 추가」</b> <PlusSquareIcon />를 눌러요.
          </li>
          <li>
            오른쪽 위 <b>「추가」</b>를 누르면 끝!
          </li>
        </ol>
      ) : (
        "홈 화면에 추가하면 앱처럼 바로 열 수 있어요."
      );
      if (!expanded) {
        action = (
          <button type="button" onClick={() => setExpanded(true)} className="rounded-md bg-accent px-3 py-2 text-sm font-semibold text-paper hover:bg-accent-dark">
            방법 보기
          </button>
        );
      }
      break;
  }

  return (
    <div
      role="region"
      aria-label="홈 화면에 추가 안내"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="tutorial-pop mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-accent/30 bg-paper p-3 shadow-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" width={40} height={40} className="mt-0.5 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 text-sm text-ink">
          <p className="font-semibold">{title}</p>
          <div className="mt-0.5 leading-relaxed text-ink-soft">{body}</div>
          {action && <div className="mt-2">{action}</div>}
        </div>
        <button type="button" onClick={dismiss} aria-label="닫기" className="-m-1 shrink-0 p-1 text-ink-soft hover:text-ink">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
