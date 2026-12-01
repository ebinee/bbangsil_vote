"use client";

import { useState } from "react";
import useSWR from "swr";
import type { AdminMemberResponse, TermResponse } from "@/lib/types";
import { MemberTable } from "@/components/admin/MemberTable";
import { BulkImportForm } from "@/components/admin/BulkImportForm";
import { CreateTermForm } from "@/components/admin/CreateTermForm";

const UNASSIGNED = "unassigned";

export default function AdminMembersPage() {
  const { data: members, isLoading } = useSWR<AdminMemberResponse[]>("/admin/members");
  const { data: terms } = useSWR<TermResponse[]>("/admin/terms");
  const [termFilter, setTermFilter] = useState("");
  const [search, setSearch] = useState("");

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
      <CreateTermForm />
      <BulkImportForm terms={terms ?? []} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl text-ink">회원 목록</h2>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="이름 또는 학번 검색"
            className="w-44 rounded-md border border-line px-2 py-1 text-sm focus:border-accent focus:outline-none"
          />
          <select
            value={termFilter}
            onChange={(e) => setTermFilter(e.target.value)}
            className="rounded-md border border-line px-2 py-1 text-sm"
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
      </div>
      {isLoading && <p className="text-sm text-ink-soft">불러오는 중...</p>}
      {filteredMembers && filteredMembers.length === 0 && (
        <p className="text-sm text-ink-soft">조건에 맞는 회원이 없어요</p>
      )}
      {filteredMembers && filteredMembers.length > 0 && <MemberTable members={filteredMembers} terms={terms ?? []} />}
    </div>
  );
}
