"use client";

import useSWR from "swr";
import type { AuditLogResponse } from "@/lib/types";

export default function AdminAuditLogPage() {
  const { data: logs, isLoading } = useSWR<AuditLogResponse[]>("/admin/audit-logs");

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <h2 className="text-2xl text-ink">감사로그 (최근 200건)</h2>
      {isLoading && <p className="text-sm text-ink-soft">불러오는 중...</p>}
      <div className="overflow-x-auto rounded-xl border border-line bg-paper shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-cream text-xs uppercase text-ink-soft">
            <tr>
              <th className="px-3 py-2">시각</th>
              <th className="px-3 py-2">행위자</th>
              <th className="px-3 py-2">액션</th>
              <th className="px-3 py-2">대상</th>
            </tr>
          </thead>
          <tbody>
            {logs?.map((log) => (
              <tr key={log.id} className="border-b border-line">
                <td className="px-3 py-2 text-xs text-ink-soft">{log.createdAt}</td>
                <td className="px-3 py-2">{log.actorName ?? "-"}</td>
                <td className="px-3 py-2 font-mono text-xs">{log.action}</td>
                <td className="px-3 py-2 text-ink-soft">{log.target}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
