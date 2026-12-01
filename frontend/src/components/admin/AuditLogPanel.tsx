"use client";

import useSWR from "swr";
import type { AuditLogResponse } from "@/lib/types";
import { formatFullDateTime } from "@/lib/format";

/** 최근 감사로그 200건. 모니터링 탭의 한 화면. 모바일에서도 가로 스크롤 없이 두 줄로 보여준다. */
export function AuditLogPanel() {
  const { data: logs, isLoading } = useSWR<AuditLogResponse[]>("/admin/audit-logs");

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">관리 작업과 로그인 관련 기록 최근 200건이에요.</p>
      {isLoading && <p className="text-sm text-ink-soft">불러오는 중...</p>}
      {logs && logs.length === 0 && (
        <p className="rounded-xl border border-line bg-paper p-5 text-sm text-ink-soft">아직 기록이 없어요.</p>
      )}
      {logs && logs.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper shadow-sm">
          {logs.map((log) => (
            <li key={log.id} className="px-3 py-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-ink">{log.action}</span>
                <span className="shrink-0 text-[11px] tabular-nums text-ink-soft">
                  {formatFullDateTime(log.createdAt)}
                </span>
              </div>
              <p className="mt-0.5 break-all text-xs text-ink-soft">
                <span className="text-ink">{log.actorName ?? "시스템"}</span>
                {log.target && <> → {log.target}</>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
