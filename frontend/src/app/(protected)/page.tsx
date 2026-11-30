"use client";

import useSWR from "swr";
import type { PollResponse } from "@/lib/types";
import { useAuth } from "@/hooks/useAuth";
import { PollListItem, isPollClosed } from "@/components/PollListItem";
import { MemberTutorial } from "@/components/tutorial/MemberTutorial";

export default function PollListPage() {
  const { user } = useAuth();
  const { data: polls, error, isLoading } = useSWR<PollResponse[]>("/polls", {
    refreshInterval: 3000,
  });

  const open = polls?.filter((p) => !isPollClosed(p)) ?? [];
  const closed = polls?.filter((p) => isPollClosed(p)) ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl text-ink">투표</h1>
        <MemberTutorial />
      </div>
      {isLoading && <p className="text-sm text-ink-soft">불러오는 중...</p>}
      {error && <p className="text-sm text-red-600">투표 목록을 불러오지 못했습니다</p>}
      {polls && polls.length === 0 && <p className="text-sm text-ink-soft">아직 열린 투표가 없어요</p>}

      {open.length > 0 && (
        <div className="space-y-2">
          {open.map((poll) => (
            <PollListItem key={poll.id} poll={poll} myMemberId={user?.id} />
          ))}
        </div>
      )}

      {closed.length > 0 && (
        <div className="space-y-2 pt-2">
          <h2 className="text-sm text-ink-soft">마감된 투표</h2>
          {closed.map((poll) => (
            <PollListItem key={poll.id} poll={poll} myMemberId={user?.id} />
          ))}
        </div>
      )}
    </div>
  );
}
