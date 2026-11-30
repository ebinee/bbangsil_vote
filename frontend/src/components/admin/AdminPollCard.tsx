"use client";

import { useState } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { AdminMemberResponse, PollResponse, UpdatePollRequest } from "@/lib/types";
import { AdminPollItemRow } from "@/components/admin/AdminPollItemRow";

export function AdminPollCard({ poll, members }: { poll: PollResponse; members: AdminMemberResponse[] }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCancelPoll() {
    if (!window.confirm(`"${poll.title}" 투표 전체를 취소할까요?`)) return;
    setPending(true);
    setError(null);
    try {
      const request: UpdatePollRequest = { status: "CANCELLED" };
      await apiFetch<PollResponse>(`/admin/polls/${poll.id}`, { method: "PATCH", body: JSON.stringify(request) });
      await mutate("/admin/polls");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "취소에 실패했습니다");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-semibold text-zinc-900">{poll.title}</h3>
        <span
          className={`rounded-full px-2 py-0.5 text-xs ${
            poll.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-500"
          }`}
        >
          {poll.status === "ACTIVE" ? "진행중" : "취소됨"}
        </span>
        {poll.anonymous && <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">익명</span>}
        {poll.multiSelect && (
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">복수선택</span>
        )}
        <span className="text-xs text-zinc-400">
          {poll.opensAt} ~ {poll.closesAt}
        </span>
        {poll.status === "ACTIVE" && (
          <button
            type="button"
            onClick={handleCancelPoll}
            disabled={pending}
            className="ml-auto rounded-md border border-red-200 px-3 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            투표 취소
          </button>
        )}
      </div>

      <div className="space-y-2">
        {poll.items.map((item) => (
          <AdminPollItemRow key={item.id} pollId={poll.id} item={item} members={members} />
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </section>
  );
}
