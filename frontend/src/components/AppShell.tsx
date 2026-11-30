"use client";

import { useState } from "react";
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
      <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3">
        <Link href="/" className="font-semibold text-zinc-900">
          동아리 투표
        </Link>
        <div className="flex items-center gap-3 text-sm text-zinc-600">
          {user?.role === "ADMIN" && (
            <Link href="/admin" className="rounded-md border border-indigo-200 px-3 py-1 text-xs text-indigo-700 hover:bg-indigo-50">
              관리자
            </Link>
          )}
          {user && <span>{user.name}</span>}
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="rounded-md border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-100 disabled:opacity-50"
          >
            로그아웃
          </button>
        </div>
      </header>
      <main className="flex-1 bg-zinc-50">{children}</main>
    </div>
  );
}
