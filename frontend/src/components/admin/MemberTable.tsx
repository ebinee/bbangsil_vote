"use client";

import { useState } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { AdminMemberResponse, MemberRole, TermResponse, UpdateMemberRequest } from "@/lib/types";

async function patchMember(id: number, request: UpdateMemberRequest) {
  await apiFetch<AdminMemberResponse>(`/admin/members/${id}`, { method: "PATCH", body: JSON.stringify(request) });
  await mutate("/admin/members");
}

function MemberRow({ member, terms }: { member: AdminMemberResponse; terms: TermResponse[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "처리에 실패했습니다");
    } finally {
      setBusy(false);
    }
  }

  const isLocked = member.lockedUntil !== null && new Date(member.lockedUntil) > new Date();

  return (
    <tr className="border-b border-zinc-100 text-sm">
      <td className="px-3 py-2">{member.name}</td>
      <td className="px-3 py-2 text-zinc-500">{member.studentId}</td>
      <td className="px-3 py-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            const next: MemberRole = member.role === "ADMIN" ? "MEMBER" : "ADMIN";
            if (!window.confirm(`${member.name}님의 역할을 ${next}(으)로 바꿀까요?`)) return;
            run(() => patchMember(member.id, { role: next }));
          }}
          className={`rounded-full px-2 py-0.5 text-xs ${
            member.role === "ADMIN" ? "bg-indigo-100 text-indigo-700" : "bg-zinc-100 text-zinc-600"
          }`}
        >
          {member.role}
        </button>
      </td>
      <td className="px-3 py-2">
        <select
          value={member.termId ?? ""}
          disabled={busy}
          onChange={(e) => {
            const termId = Number(e.target.value);
            if (!termId) return;
            run(() => patchMember(member.id, { termId }));
          }}
          className="rounded border border-zinc-300 px-1 py-0.5 text-xs"
        >
          <option value="">(미배정)</option>
          {terms.map((term) => (
            <option key={term.id} value={term.id}>
              {term.name}
            </option>
          ))}
        </select>
      </td>
      <td className="px-3 py-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => patchMember(member.id, { active: !member.active }))}
          className={`rounded-full px-2 py-0.5 text-xs ${
            member.active ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"
          }`}
        >
          {member.active ? "활성" : "비활성"}
        </button>
      </td>
      <td className="px-3 py-2">
        {isLocked ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => patchMember(member.id, { unlock: true }))}
            className="rounded border border-amber-300 px-2 py-0.5 text-xs text-amber-700 hover:bg-amber-50"
          >
            잠김 - 해제
          </button>
        ) : (
          <span className="text-xs text-zinc-400">-</span>
        )}
      </td>
      <td className="px-3 py-2">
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
          className="rounded border border-zinc-300 px-2 py-0.5 text-xs text-zinc-600 hover:bg-zinc-100"
        >
          PIN 재설정
        </button>
      </td>
      {error && (
        <td className="px-3 py-2 text-xs text-red-600" colSpan={1}>
          {error}
        </td>
      )}
    </tr>
  );
}

export function MemberTable({ members, terms }: { members: AdminMemberResponse[]; terms: TermResponse[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white shadow-sm">
      <table className="w-full text-left">
        <thead className="bg-zinc-50 text-xs uppercase text-zinc-500">
          <tr>
            <th className="px-3 py-2">이름</th>
            <th className="px-3 py-2">학번</th>
            <th className="px-3 py-2">역할</th>
            <th className="px-3 py-2">학기</th>
            <th className="px-3 py-2">활성</th>
            <th className="px-3 py-2">잠금</th>
            <th className="px-3 py-2">PIN</th>
          </tr>
        </thead>
        <tbody>
          {members.map((member) => (
            <MemberRow key={member.id} member={member} terms={terms} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
