"use client";

import { useEffect, useRef, useState } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { HelpTip } from "@/components/HelpTip";
import type {
  AdminMemberResponse,
  BulkActionResult,
  BulkMemberIdsRequest,
  BulkMemberUpdateRequest,
  MemberRole,
  TermResponse,
  UpdateMemberRequest,
} from "@/lib/types";

const TIPS = {
  role: "관리자는 투표 만들기·회원 관리 메뉴를 쓸 수 있어요. 회원은 투표만 할 수 있어요. 본인의 관리자 권한은 해제할 수 없어요.",
  term: "배정된 학기 기간에만 로그인할 수 있어요. 미배정이거나 학기 기간이 지나면 로그인이 막혀요.",
  active:
    "비활성으로 바꾸면 그 회원은 즉시 로그인이 막혀요(이미 로그인한 기기도 다음 화면부터). 탈퇴·휴면 회원에게 쓰고, 다시 누르면 활성으로 돌아와요. 기록은 그대로 남아요.",
  lock: "PIN을 5번 연속 틀리면 10분 동안 자동으로 잠겨요. 10분이 지나면 저절로 풀리고, '해제'를 누르면 바로 풀 수 있어요.",
  pin: "PIN을 학번 뒷 4자리로 초기화하고 잠금도 함께 풀어요. PIN을 잊은 회원에게 쓰세요.",
} as const;

async function patchMember(id: number, request: UpdateMemberRequest) {
  await apiFetch<AdminMemberResponse>(`/admin/members/${id}`, { method: "PATCH", body: JSON.stringify(request) });
  await mutate("/admin/members");
}

function isLocked(member: AdminMemberResponse) {
  return member.lockedUntil !== null && new Date(member.lockedUntil) > new Date();
}

function errorText(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

function MemberRow({
  member,
  terms,
  isMe,
  selected,
  onToggle,
  layout,
}: {
  member: AdminMemberResponse;
  terms: TermResponse[];
  isMe: boolean;
  selected: boolean;
  onToggle: () => void;
  /** table: 넓은 화면용 표의 한 행 / card: 모바일용 카드 */
  layout: "table" | "card";
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorText(err, "처리에 실패했습니다"));
    } finally {
      setBusy(false);
    }
  }

  const locked = isLocked(member);

  const checkbox = (
    <input
      type="checkbox"
      checked={selected}
      onChange={onToggle}
      aria-label={`${member.name} 선택`}
      className="h-4 w-4 accent-accent"
    />
  );

  const meBadge = isMe && <span className="ml-1 rounded bg-accent/10 px-1 text-[10px] text-accent">나</span>;

  const renameButton = (
    <button
      type="button"
      disabled={busy}
      title="이름 변경"
      aria-label={`${member.name} 이름 변경`}
      onClick={() => {
        const next = window.prompt(`${member.name}의 새 이름을 입력하세요`, member.name);
        if (next === null) return;
        const trimmed = next.trim();
        if (!trimmed || trimmed === member.name) return;
        run(() => patchMember(member.id, { name: trimmed }));
      }}
      className="ml-1 px-1 text-ink-soft/60 hover:text-accent disabled:opacity-60"
    >
      ✎
    </button>
  );

  const roleSelect = (
    <select
      value={member.role}
      disabled={busy || isMe}
      aria-label={`${member.name} 역할`}
      title={isMe ? "본인의 역할은 바꿀 수 없어요" : undefined}
      onChange={(e) => {
        const next = e.target.value as MemberRole;
        const label = next === "ADMIN" ? "관리자" : "회원";
        if (!window.confirm(`${member.name}님을 ${label}(으)로 바꿀까요?`)) return;
        run(() => patchMember(member.id, { role: next }));
      }}
      className={`rounded border px-1 py-0.5 text-xs disabled:opacity-60 ${
        member.role === "ADMIN" ? "border-accent/40 text-accent-dark" : "border-line text-ink-soft"
      }`}
    >
      <option value="MEMBER">회원</option>
      <option value="ADMIN">관리자</option>
    </select>
  );

  const termSelect = (
    <select
      value={member.termId ?? ""}
      disabled={busy}
      aria-label={`${member.name} 학기`}
      onChange={(e) => {
        const termId = Number(e.target.value);
        if (!termId) return;
        run(() => patchMember(member.id, { termId }));
      }}
      className={`rounded border px-1 py-0.5 text-xs ${member.termId === null ? "border-red-300 text-red-600" : "border-line"}`}
    >
      <option value="">(미배정)</option>
      {terms.map((term) => (
        <option key={term.id} value={term.id}>
          {term.name}
        </option>
      ))}
    </select>
  );

  const activeButton = (
    <button
      type="button"
      disabled={busy || (isMe && member.active)}
      title={member.active ? "눌러서 비활성화" : "눌러서 활성화"}
      onClick={() => run(() => patchMember(member.id, { active: !member.active }))}
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs disabled:opacity-60 ${
        member.active ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"
      }`}
    >
      {member.active ? "활성" : "비활성"}
    </button>
  );

  const unlockButton = locked && (
    <button
      type="button"
      disabled={busy}
      onClick={() => run(() => patchMember(member.id, { unlock: true }))}
      className="whitespace-nowrap rounded border border-amber-300 px-2 py-0.5 text-xs text-amber-700 hover:bg-amber-50"
    >
      잠김 · 해제
    </button>
  );

  const pinButton = (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        if (!window.confirm(`${member.name}님의 PIN을 학번 뒷 4자리로 재설정할까요?`)) return;
        run(async () => {
          await apiFetch<void>(`/admin/members/${member.id}/reset-pin`, { method: "POST" });
          await mutate("/admin/members");
        });
      }}
      className="whitespace-nowrap rounded border border-line px-2 py-0.5 text-xs text-ink-soft hover:bg-cream"
    >
      {layout === "card" ? "PIN 재설정" : "재설정"}
    </button>
  );

  if (layout === "card") {
    // 모바일: 한 회원 = 카드 하나. 가로 스크롤 없이 한 화면에 다 보이게 두 줄로 나눈다.
    return (
      <li className={`px-3 py-2.5 ${selected ? "bg-accent/5" : ""}`}>
        <div className="flex items-center gap-3">
          {checkbox}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-ink">
              <span className="mr-1">{member.emoji}</span>
              {member.name}
              {meBadge}
              {renameButton}
              <span className="ml-1.5 text-xs tabular-nums text-ink-soft">{member.studentId}</span>
            </p>
          </div>
          {activeButton}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 pl-7">
          {roleSelect}
          {termSelect}
          {unlockButton}
          <span className="ml-auto">{pinButton}</span>
        </div>
        {error && <p className="mt-1 pl-7 text-xs text-red-600">{error}</p>}
      </li>
    );
  }

  return (
    <>
      <tr className={`border-b border-line text-sm ${selected ? "bg-accent/5" : ""}`}>
        <td className="px-3 py-2">{checkbox}</td>
        <td className="whitespace-nowrap px-3 py-2">
          <span className="mr-1">{member.emoji}</span>
          {member.name}
          {meBadge}
          {renameButton}
        </td>
        <td className="px-3 py-2 text-ink-soft">{member.studentId}</td>
        <td className="px-3 py-2">{roleSelect}</td>
        <td className="px-3 py-2">{termSelect}</td>
        <td className="px-3 py-2">{activeButton}</td>
        <td className="px-3 py-2">{unlockButton || <span className="text-xs text-ink-soft">-</span>}</td>
        <td className="px-3 py-2">{pinButton}</td>
      </tr>
      {error && (
        <tr>
          <td colSpan={8} className="px-3 pb-2 text-xs text-red-600">
            {member.name}: {error}
          </td>
        </tr>
      )}
    </>
  );
}

function BulkActionBar({
  selected,
  terms,
  myId,
  onDone,
}: {
  selected: AdminMemberResponse[];
  terms: TermResponse[];
  myId?: number;
  onDone: (clearSelection: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [termId, setTermId] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const ids = selected.map((m) => m.id);
  const count = ids.length;
  const includesMe = myId !== undefined && ids.includes(myId);

  async function run(label: string, action: () => Promise<BulkActionResult>, clearSelection = false) {
    setBusy(true);
    setMessage(null);
    try {
      const result = await action();
      await mutate("/admin/members");
      setMessage({ ok: true, text: `${result.affected}명 ${label} 완료` });
      onDone(clearSelection);
    } catch (err) {
      setMessage({ ok: false, text: errorText(err, `${label}에 실패했습니다`) });
    } finally {
      setBusy(false);
    }
  }

  function bulkUpdate(label: string, update: UpdateMemberRequest) {
    const body: BulkMemberUpdateRequest = { memberIds: ids, ...update };
    return run(label, () =>
      apiFetch<BulkActionResult>("/admin/members/bulk-update", { method: "POST", body: JSON.stringify(body) }),
    );
  }

  function bulkPost(path: string, label: string, clearSelection = false) {
    const body: BulkMemberIdsRequest = { memberIds: ids };
    return run(
      label,
      () => apiFetch<BulkActionResult>(path, { method: "POST", body: JSON.stringify(body) }),
      clearSelection,
    );
  }

  const btn =
    "whitespace-nowrap rounded-md border border-line bg-paper px-2.5 py-1 text-xs text-ink hover:bg-cream disabled:opacity-50";

  return (
    <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 space-y-2 rounded-xl border border-accent/30 bg-paper p-3 shadow-md">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-accent">{count}명 선택됨</span>
        {includesMe && <span className="text-xs text-ink-soft">(본인 포함: 관리자 해제·비활성화·삭제는 안 돼요)</span>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <select
            value={termId}
            onChange={(e) => setTermId(e.target.value)}
            className="rounded-md border border-line px-1.5 py-1 text-xs"
          >
            <option value="">학기 선택</option>
            {terms.map((term) => (
              <option key={term.id} value={term.id}>
                {term.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy || !termId}
            onClick={() => bulkUpdate("학기 배정", { termId: Number(termId) })}
            className={btn}
          >
            학기 배정
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!window.confirm(`${count}명을 관리자로 바꿀까요?`)) return;
            bulkUpdate("관리자 지정", { role: "ADMIN" });
          }}
          className={btn}
        >
          관리자로
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!window.confirm(`${count}명을 일반 회원으로 바꿀까요?`)) return;
            bulkUpdate("회원 지정", { role: "MEMBER" });
          }}
          className={btn}
        >
          회원으로
        </button>
        <button type="button" disabled={busy} onClick={() => bulkUpdate("활성화", { active: true })} className={btn}>
          활성화
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!window.confirm(`${count}명을 비활성화할까요? 즉시 로그인이 막혀요.`)) return;
            bulkUpdate("비활성화", { active: false });
          }}
          className={btn}
        >
          비활성화
        </button>
        <button type="button" disabled={busy} onClick={() => bulkUpdate("잠금 해제", { unlock: true })} className={btn}>
          잠금 해제
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!window.confirm(`${count}명의 PIN을 각자 학번 뒷 4자리로 재설정할까요?`)) return;
            bulkPost("/admin/members/bulk-reset-pin", "PIN 재설정");
          }}
          className={btn}
        >
          PIN 재설정
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            const names = selected.slice(0, 5).map((m) => m.name).join(", ");
            const more = count > 5 ? ` 외 ${count - 5}명` : "";
            if (
              !window.confirm(
                `${names}${more}을(를) 삭제할까요?\n\n그 회원의 투표 기록도 함께 지워지고 되돌릴 수 없어요.\n잠시 쉬는 회원이라면 삭제 대신 '비활성화'를 쓰세요.`,
              )
            )
              return;
            bulkPost("/admin/members/bulk-delete", "삭제", true);
          }}
          className="whitespace-nowrap rounded-md border border-red-200 bg-paper px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          삭제
        </button>
      </div>

      {message && <p className={`text-xs ${message.ok ? "text-emerald-700" : "text-red-600"}`}>{message.text}</p>}
    </div>
  );
}

export function MemberTable({ members, terms }: { members: AdminMemberResponse[]; terms: TermResponse[] }) {
  const { user } = useAuth();
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const headerCheckbox = useRef<HTMLInputElement>(null);

  // 필터가 바뀌어 화면에서 사라진 회원은 선택에서도 빠진다(안 보이는 사람에게 일괄 작업이 걸리지 않게).
  const selected = members.filter((m) => selectedIds.has(m.id));
  const allSelected = members.length > 0 && selected.length === members.length;
  const someSelected = selected.length > 0 && !allSelected;

  useEffect(() => {
    if (headerCheckbox.current) headerCheckbox.current.indeterminate = someSelected;
  }, [someSelected]);

  function toggle(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelectedIds(allSelected ? new Set() : new Set(members.map((m) => m.id)));
  }

  const th = "whitespace-nowrap px-3 py-2";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
        <button type="button" onClick={toggleAll} className="rounded-md border border-line bg-paper px-2.5 py-1 hover:bg-cream">
          {allSelected ? "전체 해제" : `전체 선택 (${members.length}명)`}
        </button>
        {selected.length > 0 && !allSelected && (
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="rounded-md border border-line bg-paper px-2.5 py-1 hover:bg-cream"
          >
            선택 해제
          </button>
        )}
        <span>체크박스로 여러 명을 골라 한 번에 처리할 수 있어요.</span>
      </div>

      {selected.length > 0 && (
        <BulkActionBar
          selected={selected}
          terms={terms}
          myId={user?.id}
          onDone={(clear) => {
            if (clear) setSelectedIds(new Set());
          }}
        />
      )}

      <div className="hidden overflow-x-auto rounded-xl border border-line bg-paper shadow-sm md:block">
        <table className="w-full text-left">
          <thead className="bg-cream text-xs text-ink-soft">
            <tr>
              <th className={th}>
                <input
                  ref={headerCheckbox}
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="전체 선택"
                  className="h-4 w-4 accent-accent"
                />
              </th>
              <th className={th}>이름</th>
              <th className={th}>학번</th>
              <th className={th}>
                역할
                <HelpTip text={TIPS.role} />
              </th>
              <th className={th}>
                학기
                <HelpTip text={TIPS.term} />
              </th>
              <th className={th}>
                활성
                <HelpTip text={TIPS.active} />
              </th>
              <th className={th}>
                잠금
                <HelpTip text={TIPS.lock} />
              </th>
              <th className={th}>
                PIN
                <HelpTip text={TIPS.pin} align="right" />
              </th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                terms={terms}
                isMe={member.id === user?.id}
                selected={selectedIds.has(member.id)}
                onToggle={() => toggle(member.id)}
                layout="table"
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* 모바일: 카드 목록(가로 스크롤 없음). 항목 설명은 표 머리글 대신 아래 한 줄로. */}
      <div className="md:hidden">
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper shadow-sm">
          {members.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              terms={terms}
              isMe={member.id === user?.id}
              selected={selectedIds.has(member.id)}
              onToggle={() => toggle(member.id)}
              layout="card"
            />
          ))}
        </ul>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-soft">
          <span>역할<HelpTip text={TIPS.role} align="left" /></span>
          <span>학기<HelpTip text={TIPS.term} align="left" /></span>
          <span>활성<HelpTip text={TIPS.active} /></span>
          <span>잠금<HelpTip text={TIPS.lock} /></span>
          <span>PIN<HelpTip text={TIPS.pin} align="right" /></span>
        </p>
      </div>
    </div>
  );
}
