"use client";

import useSWR from "swr";
import type { AdminMemberResponse, PollResponse } from "@/lib/types";
import { CreatePollForm } from "@/components/admin/CreatePollForm";
import { AdminPollCard } from "@/components/admin/AdminPollCard";

export default function AdminPollsPage() {
  const { data: polls, isLoading } = useSWR<PollResponse[]>("/admin/polls");
  const { data: members } = useSWR<AdminMemberResponse[]>("/admin/members");

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <CreatePollForm />

      <h2 className="text-lg font-semibold text-zinc-900">전체 투표 목록</h2>
      {isLoading && <p className="text-sm text-zinc-500">불러오는 중...</p>}
      {polls?.map((poll) => <AdminPollCard key={poll.id} poll={poll} members={members ?? []} />)}
    </div>
  );
}
