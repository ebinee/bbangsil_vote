"use client";

import { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import useSWR from "swr";
import type { LoginBlockResponse } from "@/lib/types";
import { LOGIN_BLOCKS_KEY, LoginBlocksPanel } from "@/components/admin/LoginBlocksPanel";
import { AuditLogPanel } from "@/components/admin/AuditLogPanel";

type Tab = "blocks" | "audit";

/**
 * 모니터링 = 로그인 차단 + 감사로그. 둘 다 "평소엔 볼 일 없고, 문제 생기면 확인하는" 화면이라
 * 상단 탭 하나로 합쳤다. 어느 쪽을 보는지는 ?tab= 으로 주소에 남겨서 새로고침·공유해도 유지된다.
 */
function MonitoringTabs() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab: Tab = params.get("tab") === "audit" ? "audit" : "blocks";

  // 패널과 같은 SWR 키라 요청이 중복되지 않는다. 지금 막혀 있는 IP 수를 탭에 표시한다.
  const { data: blocks } = useSWR<LoginBlockResponse[]>(LOGIN_BLOCKS_KEY, { refreshInterval: 30_000 });
  const blockedCount = blocks?.filter((b) => b.blockedUntil !== null).length ?? 0;

  function select(next: Tab) {
    router.replace(next === "blocks" ? pathname : `${pathname}?tab=${next}`, { scroll: false });
  }

  const tabClass = (active: boolean) =>
    `flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
      active ? "bg-paper text-accent shadow-sm" : "text-ink-soft hover:text-ink"
    }`;

  return (
    <>
      <div role="tablist" className="flex rounded-lg bg-line/60 p-1">
        <button type="button" role="tab" aria-selected={tab === "blocks"} onClick={() => select("blocks")} className={tabClass(tab === "blocks")}>
          로그인 차단
          {blockedCount > 0 && (
            <span className="rounded-full bg-red-500 px-1.5 text-[11px] font-semibold leading-4 text-white">{blockedCount}</span>
          )}
        </button>
        <button type="button" role="tab" aria-selected={tab === "audit"} onClick={() => select("audit")} className={tabClass(tab === "audit")}>
          감사로그
        </button>
      </div>
      {tab === "blocks" ? <LoginBlocksPanel /> : <AuditLogPanel />}
    </>
  );
}

export default function AdminMonitoringPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <h2 className="text-2xl text-ink">모니터링</h2>
      <Suspense fallback={<p className="text-sm text-ink-soft">불러오는 중...</p>}>
        <MonitoringTabs />
      </Suspense>
    </div>
  );
}
