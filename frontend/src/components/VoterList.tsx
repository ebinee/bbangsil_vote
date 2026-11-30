import type { VoterSummary } from "@/lib/types";

function formatTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function VoterList({ voters, myMemberId }: { voters: VoterSummary[]; myMemberId?: number }) {
  if (voters.length === 0) {
    return <p className="text-xs text-ink-soft">아직 투표한 사람이 없어요</p>;
  }

  return (
    <ol className="space-y-1 text-sm">
      {voters.map((voter) => (
        <li
          key={voter.position}
          className={`flex items-center justify-between rounded px-2 py-1 ${
            voter.memberId !== null && voter.memberId === myMemberId ? "bg-accent/10 text-accent-dark" : "text-ink-soft"
          }`}
        >
          <span>
            {voter.position}. {voter.displayName}
            {voter.memberId !== null && voter.memberId === myMemberId ? " (나)" : ""}
          </span>
          <span className="text-xs text-ink-soft">{formatTime(voter.createdAt)}</span>
        </li>
      ))}
    </ol>
  );
}
