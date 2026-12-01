"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { AppShell } from "@/components/AppShell";
import { AdminTutorial } from "@/components/tutorial/AdminTutorial";

const NAV_ITEMS = [
  { href: "/admin/polls", label: "투표 관리" },
  { href: "/admin/members", label: "회원 관리" },
  // 로그인 차단 + 감사로그를 합친 탭
  { href: "/admin/monitoring", label: "모니터링" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading, isLoggedIn } = useAuth();

  useEffect(() => {
    if (!isLoading && (!isLoggedIn || user?.role !== "ADMIN")) {
      router.replace("/");
    } else if (user?.mustChangePin) {
      // 관리자도 초기 PIN이면 먼저 바꿔야 한다(서버가 관리자 API도 막음).
      router.replace("/settings");
    }
  }, [isLoading, isLoggedIn, user, router]);

  if (isLoading || !isLoggedIn || user?.role !== "ADMIN" || user.mustChangePin) {
    return (
      <div className="flex min-h-full flex-1 items-center justify-center text-sm text-ink-soft">
        불러오는 중...
      </div>
    );
  }

  return (
    <AppShell>
      {/* 좁은 화면에서도 넘치지 않게: 탭 줄만 필요하면 가로로 밀리고, 사용법 버튼은 오른쪽에 고정 */}
      <nav className="flex items-center gap-2 border-b border-line bg-paper pl-2 pr-4 sm:pl-4">
        <div className="flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 whitespace-nowrap border-b-2 px-2.5 py-2 text-sm font-medium sm:px-3 ${
                pathname?.startsWith(item.href)
                  ? "border-accent text-accent"
                  : "border-transparent text-ink-soft hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </div>
        <div className="shrink-0 py-1">
          <AdminTutorial />
        </div>
      </nav>
      {children}
    </AppShell>
  );
}
