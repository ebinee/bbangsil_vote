import type { PollResponse } from "@/lib/types";
import { AdminPollItemRow } from "@/components/admin/AdminPollItemRow";
import { PollCancelButton } from "@/components/PollCancelButton";
import { formatDeadline } from "@/components/PollListItem";

export function AdminPollCard({ poll }: { poll: PollResponse }) {
  const isScheduled = poll.status === "ACTIVE" && new Date(poll.opensAt) > new Date();

  return (
    <section className="rounded-xl border border-line bg-paper p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl text-ink">{poll.title}</h3>
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                poll.status === "ACTIVE" ? "bg-accent/10 text-accent-dark" : "bg-cream text-ink-soft"
              }`}
            >
              {poll.status !== "ACTIVE" ? "취소됨" : isScheduled ? "대기중" : "진행중"}
            </span>
            {poll.anonymous && <span className="rounded-full bg-cream px-2 py-0.5 text-xs text-ink-soft">익명</span>}
            {poll.multiSelect && (
              <span className="rounded-full bg-cream px-2 py-0.5 text-xs text-ink-soft">복수선택</span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-ink-soft">
            {formatDeadline(poll.opensAt)} ~ {formatDeadline(poll.closesAt)}
          </p>
        </div>
        {poll.status === "ACTIVE" && <PollCancelButton poll={poll} />}
      </div>

      <div className="space-y-2">
        {poll.items.map((item) => (
          <AdminPollItemRow key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}
