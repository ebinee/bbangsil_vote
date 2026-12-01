"use client";

import useSWR from "swr";
import type { PollResponse } from "@/lib/types";
import { useAuth } from "@/hooks/useAuth";
import { PollListItem } from "@/components/PollListItem";
import { MemberTutorial } from "@/components/tutorial/MemberTutorial";

export default function PollListPage() {
  const { user } = useAuth();
  const { data: polls } = useSWR<PollResponse[]>("/polls", {
    refreshInterval: 3000,
  });

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl text-ink">투표</h1>
        <MemberTutorial />
      </div>
      {!polls && <p className="text-sm text-ink-soft">불러오는 중...</p>}
      {polls && polls.length === 0 && <p className="text-sm text-ink-soft">아직 열린 투표가 없어요</p>}

      {polls && polls.length > 0 && (
        <div className="space-y-2">
          {polls.map((poll) => (
            <PollListItem key={poll.id} poll={poll} myMemberId={user?.id} />
          ))}
        </div>
      )}
    </div>
  );
}
