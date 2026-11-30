"use client";

import { useState } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { AdminMemberResponse, PollItemResponse, VoteRequest, VoteResult } from "@/lib/types";

export function AdminPollItemRow({
  pollId,
  item,
  members,
}: {
  pollId: number;
  item: PollItemResponse;
  members: AdminMemberResponse[];
}) {
  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleManualAdd() {
    if (!selectedMemberId) return;
    setPending(true);
    setError(null);
    try {
      const request: VoteRequest = { memberId: Number(selectedMemberId) };
      await apiFetch<VoteResult>(`/admin/polls/${pollId}/items/${item.id}/votes`, {
        method: "POST",
        body: JSON.stringify(request),
      });
      await mutate("/admin/polls");
      setSelectedMemberId("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "추가에 실패했습니다");
    } finally {
      setPending(false);
    }
  }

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
    <div className="rounded-lg border border-zinc-200 p-3">
      <p className="mb-2 font-medium text-zinc-800">
        {item.label}
        {item.itemDate && <span className="ml-2 text-xs text-zinc-500">{item.itemDate}</span>}
      </p>

      <ol className="mb-2 space-y-1 text-sm">
        {item.voters.length === 0 && <li className="text-xs text-zinc-400">투표한 사람이 없어요</li>}
        {item.voters.map((voter) => (
          <li key={voter.position} className="flex items-center justify-between text-zinc-600">
            <span>
              {voter.position}. {voter.displayName}
            </span>
            {voter.voteId !== null && (
              <button
                type="button"
                onClick={() => handleCancelVote(voter.voteId as number)}
                disabled={pending}
                className="rounded border border-zinc-300 px-2 py-0.5 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-50"
              >
                취소
              </button>
            )}
          </li>
        ))}
      </ol>

      <div className="flex gap-2">
        <select
          value={selectedMemberId}
          onChange={(e) => setSelectedMemberId(e.target.value)}
          className="flex-1 rounded-md border border-zinc-300 px-2 py-1 text-xs focus:border-indigo-500 focus:outline-none"
        >
          <option value="">회원 선택 후 수동 추가...</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name} ({member.studentId})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleManualAdd}
          disabled={pending || !selectedMemberId}
          className="rounded-md bg-zinc-700 px-3 py-1 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
        >
          추가
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
