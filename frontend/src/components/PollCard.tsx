import type { PollResponse } from "@/lib/types";
import { PollCancelButton } from "@/components/PollCancelButton";
import { PollItemRow } from "@/components/PollItemRow";
import { formatDeadline, isPollClosed } from "@/components/PollListItem";

export function PollCard({
  poll,
  myMemberId,
  isAdmin,
}: {
  poll: PollResponse;
  myMemberId?: number;
  isAdmin?: boolean;
}) {
  const isClosed = isPollClosed(poll);

  const myVotedItemId = poll.multiSelect
    ? null
    : (poll.items.find((item) => item.voters.some((v) => v.memberId !== null && v.memberId === myMemberId))?.id ??
      null);

  return (
    <section className="rounded-xl border border-line bg-paper p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl text-ink">{poll.title}</h2>
            {poll.anonymous && (
              <span className="rounded-full bg-cream px-2 py-0.5 text-xs text-ink-soft">익명</span>
            )}
            {poll.multiSelect && (
              <span className="rounded-full bg-cream px-2 py-0.5 text-xs text-ink-soft">복수선택</span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-ink-soft">{isClosed ? "마감됨" : `${formatDeadline(poll.closesAt)} 마감`}</p>
        </div>
        {isAdmin && poll.status === "ACTIVE" && <PollCancelButton poll={poll} />}
      </div>

      <div className="space-y-2">
        {poll.items.map((item) => (
          <PollItemRow
            key={item.id}
            pollId={poll.id}
            item={item}
            myMemberId={myMemberId}
            isClosed={isClosed}
            blockedBySingleSelect={myVotedItemId !== null && myVotedItemId !== item.id}
          />
        ))}
      </div>
    </section>
  );
}
