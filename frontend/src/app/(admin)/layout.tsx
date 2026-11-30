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
  { href: "/admin/audit-log", label: "감사로그" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading, isLoggedIn } = useAuth();

  useEffect(() => {
    if (!isLoading && (!isLoggedIn || user?.role !== "ADMIN")) {
      router.replace("/");
    }
  }, [isLoading, isLoggedIn, user, router]);

  if (isLoading || !isLoggedIn || user?.role !== "ADMIN") {
    return (
      <div className="flex min-h-full flex-1 items-center justify-center text-sm text-ink-soft">
        불러오는 중...
      </div>
    );
  }

  return (
    <AppShell>
      <nav className="flex items-center gap-1 border-b border-line bg-paper px-4">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`border-b-2 px-3 py-2 text-sm font-medium ${
              pathname?.startsWith(item.href)
                ? "border-accent text-accent"
                : "border-transparent text-ink-soft hover:text-ink"
            }`}
          >
            {item.label}
          </Link>
        ))}
        <div className="ml-auto py-1">
          <AdminTutorial />
        </div>
      </nav>
      {children}
    </AppShell>
  );
}
