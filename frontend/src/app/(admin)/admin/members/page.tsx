"use client";

import useSWR from "swr";
import type { AdminMemberResponse, TermResponse } from "@/lib/types";
import { MemberTable } from "@/components/admin/MemberTable";
import { BulkImportForm } from "@/components/admin/BulkImportForm";
import { CreateTermForm } from "@/components/admin/CreateTermForm";

export default function AdminMembersPage() {
  const { data: members, isLoading } = useSWR<AdminMemberResponse[]>("/admin/members");
  const { data: terms } = useSWR<TermResponse[]>("/admin/terms");

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
      <CreateTermForm />
      <BulkImportForm terms={terms ?? []} />

      <h2 className="text-lg font-semibold text-zinc-900">회원 목록</h2>
      {isLoading && <p className="text-sm text-zinc-500">불러오는 중...</p>}
      {members && <MemberTable members={members} terms={terms ?? []} />}
    </div>
  );
}
