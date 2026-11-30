"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import useSWR from "swr";
import type { PollResponse } from "@/lib/types";
import { useAuth } from "@/hooks/useAuth";
import { PollCard } from "@/components/PollCard";
import { formatDeadline, isPollClosed } from "@/components/PollListItem";

export default function PollDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  // 목록과 같은 키를 써서 목록에서 들어오면 바로 보이고, 3초마다 함께 새로고침된다
  const { data: polls, error, isLoading } = useSWR<PollResponse[]>("/polls", { refreshInterval: 3000 });
  const poll = polls?.find((p) => String(p.id) === id);

  return (
    <div className="mx-auto max-w-4xl space-y-3 px-4 py-6">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m15 18-6-6 6-6" />
        </svg>
        투표 목록
      </Link>

      {isLoading && <p className="text-sm text-ink-soft">불러오는 중...</p>}
      {error && <p className="text-sm text-red-600">투표를 불러오지 못했습니다</p>}
      {polls && !poll && <p className="text-sm text-ink-soft">투표를 찾을 수 없어요. 취소됐거나 아직 열리지 않았을 수 있어요.</p>}
      {poll && (
        <>
          <p className="text-xs text-ink-soft">
            {isPollClosed(poll) ? "마감됨" : `${formatDeadline(poll.closesAt)} 마감`}
          </p>
          <PollCard poll={poll} myMemberId={user?.id} />
        </>
      )}
    </div>
  );
}
