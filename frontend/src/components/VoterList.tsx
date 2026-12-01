import type { VoterSummary } from "@/lib/types";
import { DEFAULT_EMOJI } from "@/lib/emoji";

function formatTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * 참여자 목록. 사람이 많아도 세로로 길어지지 않게 여러 열로 나눈다.
 * 열은 위→아래로 채워져서(1,2,3 다음 열에 4,5,6) 순서대로 읽힌다.
 */
export function VoterList({ voters, myMemberId }: { voters: VoterSummary[]; myMemberId?: number }) {
  if (voters.length === 0) {
    return <p className="text-xs text-ink-soft">아직 투표한 사람이 없어요</p>;
  }

  const columns =
    voters.length <= 4 ? "" : voters.length <= 10 ? "columns-2" : "columns-2 sm:columns-3 lg:columns-4";

  return (
    <div>
      <p className="mb-1 text-[11px] text-ink-soft">{voters.length}명</p>
      <ol className={`gap-x-3 text-sm ${columns}`}>
        {voters.map((voter) => {
          const isMe = voter.memberId !== null && voter.memberId === myMemberId;
          return (
            <li
              key={voter.position}
              className={`mb-1 flex break-inside-avoid items-center justify-between gap-2 rounded px-2 py-1 ${
                isMe ? "bg-accent/10 font-medium text-accent-dark" : "text-ink-soft"
              }`}
            >
              <span className="truncate">
                <span className="mr-1 tabular-nums text-ink-soft/70">{voter.position}.</span>
                <span className="mr-1">{voter.emoji ?? DEFAULT_EMOJI}</span>
                {voter.displayName}
                {isMe ? " (나)" : ""}
              </span>
              <span className="shrink-0 text-[11px] tabular-nums text-ink-soft/70">{formatTime(voter.createdAt)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
