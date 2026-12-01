"use client";

import { useState } from "react";
import useSWR from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { LoginBlockResponse } from "@/lib/types";
import { formatFullDateTime } from "@/lib/format";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export const LOGIN_BLOCKS_KEY = "/admin/login-blocks";

/** IP별 로그인 실패/차단 현황. 모니터링 탭의 한 화면. */
export function LoginBlocksPanel() {
  const { data: blocks, isLoading, mutate } = useSWR<LoginBlockResponse[]>(LOGIN_BLOCKS_KEY, {
    refreshInterval: 30_000,
  });
  const [target, setTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unblock() {
    if (!target) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch<void>(`/admin/login-blocks?ip=${encodeURIComponent(target)}`, { method: "DELETE" });
      await mutate();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "해제에 실패했습니다");
    } finally {
      setBusy(false);
      setTarget(null);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">
        같은 IP에서 학번/PIN을 여러 번 틀리면 그 IP의 로그인이 잠시 막혀요(15분 안에 20번 → 1시간).
        동아리방·학교 와이파이처럼 여러 명이 같은 IP를 쓰다 막혔다면 여기서 바로 풀어주세요.
      </p>
      {isLoading && <p className="text-sm text-ink-soft">불러오는 중...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {blocks && blocks.length === 0 && (
        <p className="rounded-xl border border-line bg-paper p-5 text-sm text-ink-soft">
          차단되거나 최근 실패가 있는 IP가 없어요.
        </p>
      )}
      {blocks && blocks.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper shadow-sm">
          {blocks.map((block) => (
            <li key={block.ip} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-sm">
              <span className="font-mono text-xs text-ink">{block.ip}</span>
              <span className="text-xs text-ink-soft">최근 실패 {block.recentFailures}회</span>
              <span className="basis-full text-xs sm:basis-auto">
                {block.blockedUntil ? (
                  <span className="text-red-600">{formatFullDateTime(block.blockedUntil)}까지 차단</span>
                ) : (
                  <span className="text-ink-soft">관찰 중</span>
                )}
              </span>
              <button
                type="button"
                onClick={() => setTarget(block.ip)}
                className="ml-auto rounded-md border border-line px-3 py-1 text-xs font-medium text-ink hover:border-accent hover:text-accent"
              >
                {block.blockedUntil ? "차단 해제" : "기록 지우기"}
              </button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={target !== null}
        title="이 IP의 로그인 제한을 풀까요?"
        confirmLabel="해제"
        busy={busy}
        onConfirm={unblock}
        onCancel={() => setTarget(null)}
      >
        <span className="font-mono">{target}</span>
        <br />
        실패 기록도 함께 지워져요. 해제 기록은 감사로그에 남아요.
      </ConfirmDialog>
    </div>
  );
}
