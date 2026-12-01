import type { PollResponse } from "@/lib/types";
import { AdminPollItemRow } from "@/components/admin/AdminPollItemRow";
import { PollCancelButton } from "@/components/PollCancelButton";
import { formatShortDateTime } from "@/lib/format";

type Phase = "open" | "scheduled" | "closed" | "cancelled";

// 상태마다 색을 확실히 다르게: 진행중=초록(점 깜빡임), 대기중=호박색, 마감=회색, 취소=빨강 계열
const PHASE_BADGE: Record<Phase, { label: string; className: string; dot: string }> = {
  open: { label: "진행중", className: "border-emerald-200 bg-emerald-50 text-emerald-700", dot: "bg-emerald-500 animate-pulse" },
  scheduled: { label: "대기중", className: "border-amber-200 bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  closed: { label: "마감", className: "border-line bg-cream text-ink-soft", dot: "bg-ink-soft/50" },
  cancelled: { label: "취소됨", className: "border-red-200 bg-red-50 text-red-600", dot: "bg-red-400" },
};

export function AdminPollCard({ poll }: { poll: PollResponse }) {
  const now = new Date();
  const phase: Phase =
    poll.status !== "ACTIVE"
      ? "cancelled"
      : new Date(poll.opensAt) > now
        ? "scheduled"
        : new Date(poll.closesAt) < now
          ? "closed"
          : "open";
  const badge = PHASE_BADGE[phase];

  return (
    <section className="rounded-xl border border-line bg-paper p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl text-ink">{poll.title}</h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${badge.className}`}
            >
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
              {badge.label}
            </span>
            {poll.anonymous && <span className="rounded-full bg-cream px-2 py-0.5 text-xs text-ink-soft">익명</span>}
            {poll.multiSelect && (
              <span className="rounded-full bg-cream px-2 py-0.5 text-xs text-ink-soft">복수선택</span>
            )}
          </div>
          {/* 발행/마감을 두 줄로 나눠 좁은 화면에서도 날짜가 중간에 끊기지 않게 한다 */}
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs text-ink-soft">
            <dt>발행</dt>
            <dd className="tabular-nums">{formatShortDateTime(poll.opensAt)}</dd>
            <dt>마감</dt>
            <dd className="tabular-nums">{formatShortDateTime(poll.closesAt)}</dd>
          </dl>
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
