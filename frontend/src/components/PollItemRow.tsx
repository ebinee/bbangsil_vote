"use client";

import { useState } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { PollItemResponse, VoteResult } from "@/lib/types";
import { VoterList } from "@/components/VoterList";

function formatDate(itemDate: string | null): string | null {
  if (!itemDate) return null;
  const date = new Date(`${itemDate}T00:00:00`);
  return date.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" });
}

export function PollItemRow({
  pollId,
  item,
  myMemberId,
  isClosed,
  blockedBySingleSelect,
}: {
  pollId: number;
  item: PollItemResponse;
  myMemberId?: number;
  isClosed: boolean;
  blockedBySingleSelect: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const myVote = item.voters.find((v) => v.memberId !== null && v.memberId === myMemberId);
  const dateLabel = formatDate(item.itemDate);

  async function handleVote() {
    setPending(true);
    setError(null);
    try {
      await apiFetch<VoteResult>(`/polls/${pollId}/items/${item.id}/vote`, { method: "POST" });
      await mutate("/polls");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "투표에 실패했습니다");
    } finally {
      setPending(false);
    }
  }

  async function handleCancel() {
    setPending(true);
    setError(null);
    try {
      await apiFetch<void>(`/polls/${pollId}/items/${item.id}/vote`, { method: "DELETE" });
      await mutate("/polls");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "취소에 실패했습니다");
    } finally {
      setPending(false);
    }
  }

  const voteDisabled = isClosed || blockedBySingleSelect || pending;

  return (
    <div className="rounded-lg border border-zinc-200 p-3">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <p className="font-medium text-zinc-800">{item.label}</p>
          {dateLabel && <p className="text-xs text-zinc-500">{dateLabel}</p>}
        </div>
        {myVote ? (
          <button
            type="button"
            onClick={handleCancel}
            disabled={pending}
            className="rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 disabled:opacity-50"
          >
            {pending ? "처리 중" : "투표 취소"}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleVote}
            disabled={voteDisabled}
            title={blockedBySingleSelect ? "이미 이 투표의 다른 항목에 투표했어요" : undefined}
            className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            {pending ? "처리 중" : isClosed ? "마감" : "투표"}
          </button>
        )}
      </div>
      <VoterList voters={item.voters} myMemberId={myMemberId} />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
