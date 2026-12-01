"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await apiFetch<void>("/auth/logout", { method: "POST" });
    } finally {
      await mutate("/auth/me", undefined, { revalidate: false });
      router.replace("/login");
      setLoggingOut(false);
    }
  }

  return (
    <div className="flex min-h-full flex-1 flex-col">
      {/* 상태바(노치) 영역까지 헤더 색으로 채우고(pt-safe-area), 헤더 자체도 넉넉한 높이(h-16)로 둬서
          iOS 상단 블러에 내용이 가려지지 않게 한다. 스크롤해도 위에 붙어 있다. */}
      <header className="sticky top-0 z-40 border-b border-line bg-paper pt-[env(safe-area-inset-top)]">
        <div className="flex h-16 items-center justify-between pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
        <Link
          href="/"
          className="flex items-center gap-2 font-display text-lg text-ink"
        >
          <Image
            src="/brand/bbangsil_logo.png"
            alt="빵실 로고"
            width={40}
            height={40}
            priority
          />
        </Link>
        {/* 세 버튼 모두 같은 높이(h-9)·글자 크기로 맞춰 세로 가운데가 어긋나지 않게 한다 */}
        <div className="flex items-center gap-2 text-sm text-ink-soft">
          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className="inline-flex h-9 items-center rounded-md border border-accent/30 px-3 leading-none text-accent hover:bg-accent/10"
            >
              관리자
            </Link>
          )}
          {user && (
            <Link
              href="/settings"
              title="설정 (이름·PIN 변경)"
              aria-label={`${user.name} 설정`}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line px-3 text-ink hover:bg-cream"
            >
              <span className="max-w-[6rem] truncate leading-normal">
                {user.emoji} {user.name}
              </span>
              <svg className="shrink-0 text-ink-soft" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex h-9 items-center rounded-md border border-line px-3 leading-none hover:bg-cream disabled:opacity-50"
          >
            로그아웃
          </button>
        </div>
        </div>
      </header>
      <main className="flex-1 bg-cream pb-[env(safe-area-inset-bottom)]">{children}</main>
    </div>
  );
}
