"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import type { AdminMemberResponse, TermResponse } from "@/lib/types";
import { MemberTable } from "@/components/admin/MemberTable";
import { BulkImportForm } from "@/components/admin/BulkImportForm";
import { CreateTermForm, formatTermPeriod } from "@/components/admin/CreateTermForm";

const UNASSIGNED = "unassigned";

export default function AdminMembersPage() {
  const { data: members, isLoading } = useSWR<AdminMemberResponse[]>("/admin/members");
  const { data: terms } = useSWR<TermResponse[]>("/admin/terms");
  const [termFilter, setTermFilter] = useState("");
  const [search, setSearch] = useState("");

  const memberCounts = useMemo(() => {
    const counts = new Map<number, number>();
    members?.forEach((m) => {
      if (m.termId !== null) counts.set(m.termId, (counts.get(m.termId) ?? 0) + 1);
    });
    return counts;
  }, [members]);

  const selectedTerm = terms?.find((t) => String(t.id) === termFilter);

  const normalizedSearch = search.trim().toLowerCase();
  const filteredMembers = members?.filter((member) => {
    if (termFilter) {
      if (termFilter === UNASSIGNED ? member.termId !== null : String(member.termId) !== termFilter) return false;
    }
    if (normalizedSearch) {
      const haystack = `${member.name} ${member.studentId}`.toLowerCase();
      if (!haystack.includes(normalizedSearch)) return false;
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
      <CreateTermForm terms={terms ?? []} memberCounts={memberCounts} />
      <BulkImportForm terms={terms ?? []} />

      <div className="space-y-2">
        <h2 className="text-2xl text-ink">회원 목록</h2>
        {/* 모바일에서도 한 줄에 들어가게: 검색창은 남는 폭을 다 쓰고, 학기 필터는 내용만큼 */}
        <div className="flex items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="이름 또는 학번 검색"
            className="min-w-0 flex-1 rounded-md border border-line px-2 py-1 text-sm focus:border-accent focus:outline-none sm:max-w-xs"
          />
          <select
            value={termFilter}
            onChange={(e) => setTermFilter(e.target.value)}
            aria-label="학기 필터"
            className="shrink-0 rounded-md border border-line px-2 py-1 text-sm"
          >
            <option value="">전체 학기</option>
            <option value={UNASSIGNED}>미배정</option>
            {terms?.map((term) => (
              <option key={term.id} value={term.id}>
                {term.name}
              </option>
            ))}
          </select>
        </div>
        {selectedTerm && (
          <p className="text-xs tabular-nums text-ink-soft">
            {selectedTerm.name} 기간: {formatTermPeriod(selectedTerm)}
          </p>
        )}
      </div>
      {isLoading && <p className="text-sm text-ink-soft">불러오는 중...</p>}
      {filteredMembers && filteredMembers.length === 0 && (
        <p className="text-sm text-ink-soft">조건에 맞는 회원이 없어요</p>
      )}
      {filteredMembers && filteredMembers.length > 0 && <MemberTable members={filteredMembers} terms={terms ?? []} />}
    </div>
  );
}
