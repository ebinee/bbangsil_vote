import Link from "next/link";
import type { PollResponse } from "@/lib/types";

export function isPollClosed(poll: PollResponse) {
  return poll.status !== "ACTIVE" || new Date(poll.closesAt) < new Date();
}

export function formatDeadline(iso: string) {
  return new Date(iso).toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** 홈 화면 목록의 한 줄. 누르면 투표 상세 페이지로 간다. */
export function PollListItem({ poll, myMemberId }: { poll: PollResponse; myMemberId?: number }) {
  const closed = isPollClosed(poll);
  const totalVotes = poll.items.reduce((sum, item) => sum + item.voters.length, 0);
  const myVotes = poll.items.filter((item) =>
    item.voters.some((v) => v.memberId !== null && v.memberId === myMemberId),
  ).length;

  return (
    <Link
      href={`/polls/${poll.id}`}
      className={`flex items-center gap-3 rounded-xl border border-line bg-paper px-4 py-3 shadow-sm transition-colors hover:border-accent/40 hover:bg-accent/5 ${
        closed ? "opacity-60" : ""
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate font-medium text-ink">{poll.title}</p>
          {poll.multiSelect && <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] text-ink-soft">복수선택</span>}
          {poll.anonymous && <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] text-ink-soft">익명</span>}
        </div>
        <p className="mt-0.5 text-xs text-ink-soft">
          {closed ? "마감됨" : `${formatDeadline(poll.closesAt)} 마감`} · 항목 {poll.items.length}개 · 투표 {totalVotes}건
        </p>
      </div>
      {myVotes > 0 ? (
        <span className="shrink-0 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent-dark">
          {myVotes}개 참여
        </span>
      ) : (
        !closed && (
          <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-paper">투표하기</span>
        )
      )}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-ink-soft" aria-hidden>
        <path d="m9 18 6-6-6-6" />
      </svg>
    </Link>
  );
}
