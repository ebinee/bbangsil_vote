"use client";

import { useState } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { PollResponse, UpdatePollRequest } from "@/lib/types";
import { HelpTip } from "@/components/HelpTip";

/** 관리자용 "투표 취소"(전체 취소) 버튼. 이미 투표한 사람이 있으면 막는다. */
export function PollCancelButton({ poll }: { poll: PollResponse }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasVotes = poll.items.some((item) => item.voters.length > 0);

  async function handleCancelPoll() {
    if (!window.confirm(`"${poll.title}" 투표를 취소할까요?`)) return;
    setPending(true);
    setError(null);
    try {
      const request: UpdatePollRequest = { status: "CANCELLED" };
      await apiFetch<PollResponse>(`/admin/polls/${poll.id}`, {
        method: "PATCH",
        body: JSON.stringify(request),
      });
      await mutate("/admin/polls");
      await mutate("/polls");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "취소에 실패했습니다");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <span className="flex items-center">
        <button
          type="button"
          onClick={handleCancelPoll}
          disabled={pending || hasVotes}
          className="rounded-md border border-red-200 px-3 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          투표 취소
        </button>
        {hasVotes && (
          <HelpTip
            text="이미 투표한 사람이 있어서 전체 취소할 수 없어요. 개별 투표는 각 항목에서 취소할 수 있어요."
            align="right"
          />
        )}
      </span>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
