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

  const filteredMembers = members?.filter((member) => {
    if (!termFilter) return true;
    if (termFilter === UNASSIGNED) return member.termId === null;
    return String(member.termId) === termFilter;
  });

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
      <CreateTermForm />
      <BulkImportForm terms={terms ?? []} />

      <div className="flex items-center justify-between">
        <h2 className="text-2xl text-ink">회원 목록</h2>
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
      {isLoading && <p className="text-sm text-ink-soft">불러오는 중...</p>}
      {filteredMembers && <MemberTable members={filteredMembers} terms={terms ?? []} />}
    </div>
  );
}
