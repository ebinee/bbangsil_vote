"use client";

import { useState, type FormEvent } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { BulkMemberImportRequest, MemberImportResult, TermResponse } from "@/lib/types";

export function BulkImportForm({ terms }: { terms: TermResponse[] }) {
  const [csv, setCsv] = useState("");
  const [hasHeader, setHasHeader] = useState(false);
  const [termId, setTermId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MemberImportResult | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setResult(null);

    if (!csv.trim() || !termId) {
      setError("CSV 내용과 학기를 선택하세요");
      return;
    }

    setSubmitting(true);
    try {
      const request: BulkMemberImportRequest = { csv, hasHeader, termId: Number(termId) };
      const response = await apiFetch<MemberImportResult>("/admin/members/bulk-import", {
        method: "POST",
        body: JSON.stringify(request),
      });
      setResult(response);
      await mutate("/admin/members");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "일괄 등록에 실패했습니다");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-line bg-paper p-4 shadow-sm">
      <h3 className="text-lg text-ink">회원 일괄 등록 (CSV)</h3>

      <div>
        <label className="mb-1 block text-sm font-medium text-ink-soft">배정할 학기</label>
        <select
          value={termId}
          onChange={(e) => setTermId(e.target.value)}
          className="w-full rounded-md border border-line px-3 py-2 text-sm"
        >
          <option value="">학기 선택</option>
          {terms.map((term) => (
            <option key={term.id} value={term.id}>
              {term.name}
            </option>
          ))}
        </select>
      </div>

      <textarea
        value={csv}
        onChange={(e) => setCsv(e.target.value)}
        placeholder={"이름,학번\n홍길동,20231234"}
        rows={5}
        className="w-full rounded-md border border-line px-3 py-2 font-mono text-xs focus:border-accent focus:outline-none"
      />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} />
          첫 줄은 헤더
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-paper hover:bg-accent-dark disabled:opacity-50"
        >
          {submitting ? "등록 중..." : "일괄 등록"}
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {result && (
        <div className="rounded-md bg-cream p-3 text-xs">
          <p className="mb-1 font-medium text-ink-soft">
            총 {result.totalRows}건 중 {result.created}건 등록, {result.skipped}건 건너뜀
          </p>
          <ul className="space-y-0.5">
            {result.rows.map((row) => (
              <li key={row.rowNumber} className={row.success ? "text-emerald-700" : "text-red-600"}>
                {row.rowNumber}행{row.studentId ? ` (${row.studentId})` : ""}: {row.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
