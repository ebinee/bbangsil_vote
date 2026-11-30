import type { PollResponse } from "@/lib/types";
import { PollItemRow } from "@/components/PollItemRow";

export function PollCard({ poll, myMemberId }: { poll: PollResponse; myMemberId?: number }) {
  const isClosed = poll.status !== "ACTIVE" || new Date(poll.closesAt) < new Date();

  const myVotedItemId = poll.multiSelect
    ? null
    : (poll.items.find((item) => item.voters.some((v) => v.memberId !== null && v.memberId === myMemberId))?.id ??
      null);

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-zinc-900">{poll.title}</h2>
        {poll.anonymous && (
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">익명</span>
        )}
        {poll.multiSelect && (
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">복수선택</span>
        )}
        {isClosed && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-600">마감</span>}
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
