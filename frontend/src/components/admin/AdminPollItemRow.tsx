"use client";

import { useState } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { PollItemResponse } from "@/lib/types";
import { DEFAULT_EMOJI } from "@/lib/emoji";

export function AdminPollItemRow({ item }: { item: PollItemResponse }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCancelVote(voteId: number) {
    if (!window.confirm("이 투표를 취소할까요?")) return;
    setPending(true);
    setError(null);
    try {
      await apiFetch<void>(`/admin/votes/${voteId}`, { method: "DELETE" });
      await mutate("/admin/polls");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "취소에 실패했습니다");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="rounded-lg border border-line p-3">
      <p className="mb-2 font-medium text-ink">
        {item.label}
        {item.itemDate && <span className="ml-2 text-xs text-ink-soft">{item.itemDate}</span>}
      </p>

      <ol className="space-y-1 text-sm">
        {item.voters.length === 0 && <li className="text-xs text-ink-soft">투표한 사람이 없어요</li>}
        {item.voters.map((voter) => (
          <li key={voter.position} className="flex items-center justify-between text-ink-soft">
            <span>
              {voter.position}. {voter.emoji ?? DEFAULT_EMOJI} {voter.displayName}
            </span>
            {voter.voteId !== null && (
              <button
                type="button"
                onClick={() => handleCancelVote(voter.voteId as number)}
                disabled={pending}
                className="rounded border border-line px-2 py-0.5 text-xs text-ink-soft hover:bg-cream disabled:opacity-50"
              >
                취소
              </button>
            )}
          </li>
        ))}
      </ol>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
