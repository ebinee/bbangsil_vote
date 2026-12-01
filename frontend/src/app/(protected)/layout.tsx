"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { preload } from "swr";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { AppShell } from "@/components/AppShell";

const PIN_CHANGE_PATH = "/settings";

function Loading() {
  return (
    <div className="flex min-h-full flex-1 items-center justify-center text-sm text-ink-soft">
      불러오는 중...
    </div>
  );
}

function ProtectedGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  // 투표 화면은 /auth/me 응답을 기다린 뒤에야 렌더링되어 /polls 요청이 그 뒤로 밀린다.
  // 두 요청을 동시에 출발시켜 순차 대기 한 번(약 0.2초+)을 없앤다. preload는 같은 키를 중복 요청하지 않는다.
  if (pathname === "/" || pathname?.startsWith("/polls/")) {
    preload("/polls", apiFetch);
  }
  const { user, isLoggedIn, isLoading } = useAuth();
  // 초기 PIN 상태면 서버가 설정 화면의 PIN 변경 말고는 전부 403으로 막으므로, 화면도 그쪽으로 보낸다.
  const mustRedirectToPinChange = !!user?.mustChangePin && pathname !== PIN_CHANGE_PATH;

  useEffect(() => {
    if (!isLoading && !isLoggedIn) {
      router.replace("/login");
    } else if (mustRedirectToPinChange) {
      router.replace(PIN_CHANGE_PATH);
    }
  }, [isLoading, isLoggedIn, mustRedirectToPinChange, router]);

  if (isLoading || !isLoggedIn || mustRedirectToPinChange) {
    return <Loading />;
  }

  return <AppShell>{children}</AppShell>;
}

// usePathname은 동적 라우트(/polls/[id])에서 프리렌더를 막으므로 Suspense 안에서 읽는다(cacheComponents).
export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <ProtectedGate>{children}</ProtectedGate>
    </Suspense>
  );
}
