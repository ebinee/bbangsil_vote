import type { PollResponse } from "@/lib/types";
import { PollItemRow } from "@/components/PollItemRow";

export function PollCard({ poll, myMemberId }: { poll: PollResponse; myMemberId?: number }) {
  const isClosed = poll.status !== "ACTIVE" || new Date(poll.closesAt) < new Date();

  const myVotedItemId = poll.multiSelect
    ? null
    : (poll.items.find((item) => item.voters.some((v) => v.memberId !== null && v.memberId === myMemberId))?.id ??
      null);

  return (
    <section className="rounded-xl border border-line bg-paper p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="text-xl text-ink">{poll.title}</h2>
        {poll.anonymous && (
          <span className="rounded-full bg-cream px-2 py-0.5 text-xs text-ink-soft">익명</span>
        )}
        {poll.multiSelect && (
          <span className="rounded-full bg-cream px-2 py-0.5 text-xs text-ink-soft">복수선택</span>
        )}
        {isClosed && <span className="rounded-full bg-cream px-2 py-0.5 text-xs text-ink-soft">마감</span>}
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
