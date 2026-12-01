"use client";

import { useState, type FormEvent } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  BulkMemberImportRequest,
  MemberImportPreviewRequest,
  MemberImportPreviewResult,
  MemberImportPreviewRow,
  MemberImportResult,
  TermResponse,
} from "@/lib/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export function BulkImportForm({ terms }: { terms: TermResponse[] }) {
  const [csv, setCsv] = useState("");
  const [hasHeader, setHasHeader] = useState(false);
  const [termId, setTermId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MemberImportResult | null>(null);
  const [overlaps, setOverlaps] = useState<MemberImportPreviewRow[] | null>(
    null,
  );

  async function runImport(reassignExisting: boolean) {
    setOverlaps(null);
    setSubmitting(true);
    setError(null);
    try {
      const request: BulkMemberImportRequest = {
        csv,
        hasHeader,
        termId: Number(termId),
        reassignExisting,
      };
      const response = await apiFetch<MemberImportResult>(
        "/admin/members/bulk-import",
        {
          method: "POST",
          body: JSON.stringify(request),
        },
      );
      setResult(response);
      await mutate("/admin/members");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "일괄 등록에 실패했습니다",
      );
    } finally {
      setSubmitting(false);
    }
  }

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
      const previewRequest: MemberImportPreviewRequest = { csv, hasHeader };
      const preview = await apiFetch<MemberImportPreviewResult>(
        "/admin/members/bulk-import/preview",
        {
          method: "POST",
          body: JSON.stringify(previewRequest),
        },
      );
      const existingRows = preview.rows.filter((row) => row.existing);
      if (existingRows.length > 0) {
        setOverlaps(existingRows);
        setSubmitting(false);
        return;
      }
      await runImport(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "일괄 등록에 실패했습니다",
      );
      setSubmitting(false);
    }
  }

  const selectedTermName = terms.find((t) => String(t.id) === termId)?.name;

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-line bg-paper p-4 shadow-sm"
    >
      <h3 className="text-lg text-ink">회원 일괄 등록 (CSV)</h3>

      <div>
        <label className="mb-1 block text-sm font-medium text-ink-soft">
          배정할 학기
        </label>
        <select
          value={termId}
          onChange={(e) => setTermId(e.target.value)}
          className="w-full rounded-md border border-line px-3 py-2 text-sm sm:w-auto sm:min-w-48"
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
        placeholder={
          "이름,학번\n홍길동,20231234\n\n(엑셀 범위를 그대로 복사해 붙여넣어도 돼요 — 학번,이름 순서나 탭 구분도 자동 인식)"
        }
        rows={5}
        className="w-full rounded-md border border-line px-3 py-2 font-mono text-xs leading-relaxed placeholder:font-sans placeholder:text-xs placeholder:text-ink-soft/70 focus:border-accent focus:outline-none"
      />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={hasHeader}
            onChange={(e) => setHasHeader(e.target.checked)}
          />
          첫 줄은 헤더
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-paper hover:bg-accent-dark disabled:opacity-50"
        >
          {submitting ? "확인 중..." : "일괄 등록"}
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {result && (
        <div className="rounded-md bg-cream p-3 text-xs">
          <p className="mb-1 font-medium text-ink-soft">
            총 {result.totalRows}건 중 {result.created}건 등록,{" "}
            {result.reassigned}건 학기 재배정, {result.skipped}건 건너뜀
          </p>
          <ul className="space-y-0.5">
            {result.rows.map((row) => (
              <li
                key={row.rowNumber}
                className={row.success ? "text-emerald-700" : "text-red-600"}
              >
                {row.rowNumber}행{row.studentId ? ` (${row.studentId})` : ""}:{" "}
                {row.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={overlaps !== null}
        title="이미 등록된 회원이 있어요"
        confirmLabel={`"${selectedTermName ?? ""}" 학기로 배정`}
        cancelLabel="겹치는 줄은 건너뛰기"
        busy={submitting}
        onConfirm={() => runImport(true)}
        onCancel={() => runImport(false)}
      >
        <p className="mb-2">
          CSV에 있는 다음 {overlaps?.length ?? 0}명은 이미 등록된 학번이에요.
        </p>
        <ul className="mb-2 max-h-40 space-y-0.5 overflow-y-auto rounded bg-cream p-2 text-xs">
          {overlaps?.map((row) => (
            <li key={row.rowNumber}>
              {row.rowNumber}행 {row.existingName}({row.studentId}) — 현재 학기:{" "}
              {row.existingTermName ?? "미배정"}
            </li>
          ))}
        </ul>
        <p>
          이 회원들을 선택한 학기로 재배정할까요? 건너뛰면 이름/학번은 그대로
          두고 새 회원만 등록해요.
        </p>
      </ConfirmDialog>
    </form>
  );
}
