"use client";

import useSWR from "swr";
import type { PollResponse } from "@/lib/types";
import { useAuth } from "@/hooks/useAuth";
import { PollCard } from "@/components/PollCard";

export default function PollListPage() {
  const { user } = useAuth();
  const { data: polls, error, isLoading } = useSWR<PollResponse[]>("/polls", {
    refreshInterval: 3000,
  });

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      {isLoading && <p className="text-sm text-ink-soft">불러오는 중...</p>}
      {error && <p className="text-sm text-red-600">투표 목록을 불러오지 못했습니다</p>}
      {polls && polls.length === 0 && <p className="text-sm text-ink-soft">아직 열린 투표가 없어요</p>}
      {polls?.map((poll) => (
        <PollCard key={poll.id} poll={poll} myMemberId={user?.id} />
      ))}
    </div>
  );
}
