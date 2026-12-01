"use client";

import { useState, type FormEvent } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { CreateTermRequest, TermResponse } from "@/lib/types";
import { formatPlainDate } from "@/lib/format";

type TermState = "current" | "upcoming" | "ended";

function todayString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function termState(term: TermResponse, today: string): TermState {
  if (today < term.startDate) return "upcoming";
  if (today > term.endDate) return "ended";
  return "current";
}

const STATE_LABEL: Record<TermState, { text: string; className: string }> = {
  current: { text: "진행 중", className: "bg-emerald-50 text-emerald-700" },
  upcoming: { text: "예정", className: "bg-amber-50 text-amber-700" },
  ended: { text: "종료", className: "bg-cream text-ink-soft" },
};

/** 학기 기간 문자열. 회원 목록 필터 등 다른 곳에서도 쓴다. */
export function formatTermPeriod(term: TermResponse) {
  return `${formatPlainDate(term.startDate)} ~ ${formatPlainDate(term.endDate)}`;
}

/** 9.1~12.20 (연도는 그룹 머리에 있으니 뺀다) */
function shortPeriod(term: TermResponse) {
  const md = (d: string) => {
    const [, m, day] = d.split("-").map(Number);
    return `${m}.${day}`;
  };
  return `${md(term.startDate)}~${md(term.endDate)}`;
}

function TermRow({
  term,
  today,
  count,
}: {
  term: TermResponse;
  today: string;
  count: number;
}) {
  const state = STATE_LABEL[termState(term, today)];
  return (
    <li className="flex items-center gap-2 px-3 py-2 text-sm">
      <span className="shrink-0 font-medium text-ink">{term.name}</span>
      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${state.className}`}
      >
        {state.text}
      </span>
      <span className="min-w-0 truncate tabular-nums text-xs text-ink-soft">
        {formatTermPeriod(term)}
      </span>
      <span className="ml-auto shrink-0 text-xs text-ink-soft">{count}명</span>
    </li>
  );
}

/**
 * 학기 관리 카드. 평소에는 한 줄(진행 중인 학기 요약)로 접혀 있고,
 * 펼치면 전체 학기 목록(일정 높이 안에서 스크롤)과 새 학기 만들기가 나온다.
 */
export function CreateTermForm({
  terms = [],
  memberCounts = new Map(),
}: {
  terms?: TermResponse[];
  memberCounts?: Map<number, number>;
}) {
  const [open, setOpen] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = todayString();
  const sorted = [...terms].sort((a, b) =>
    b.startDate.localeCompare(a.startDate),
  );
  const current = sorted.filter((t) => termState(t, today) === "current");
  // 예정 → 진행 중 순(시작일 내림차순)으로 위에서부터
  const nowTerms = sorted.filter((t) => termState(t, today) !== "ended");
  const past = sorted.filter((t) => termState(t, today) === "ended");
  const pastCount = past.length;
  // 지난 학기는 시작 연도별로 묶는다: [["2025", [2025-2, 2025-1]], ["2024", ...]]
  const pastByYear: [string, TermResponse[]][] = [];
  for (const term of past) {
    const year = term.startDate.slice(0, 4);
    const last = pastByYear[pastByYear.length - 1];
    if (last && last[0] === year) last[1].push(term);
    else pastByYear.push([year, [term]]);
  }
  const summary =
    terms.length === 0
      ? "아직 만든 학기가 없어요"
      : current.length > 0
        ? `진행 중: ${current.map((t) => t.name).join(", ")} (${formatTermPeriod(current[0])})`
        : "진행 중인 학기가 없어요";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim() || !startDate || !endDate) {
      setError("학기 이름, 시작일, 종료일을 입력하세요");
      return;
    }

    setSubmitting(true);
    try {
      const request: CreateTermRequest = {
        name: name.trim(),
        startDate,
        endDate,
      };
      await apiFetch<TermResponse>("/admin/terms", {
        method: "POST",
        body: JSON.stringify(request),
      });
      await mutate("/admin/terms");
      setName("");
      setStartDate("");
      setEndDate("");
      setShowForm(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "학기 생성에 실패했습니다",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const input =
    "min-w-0 rounded-md border border-line px-3 py-2 text-sm focus:border-accent focus:outline-none";

  return (
    <section className="rounded-xl border border-line bg-paper shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <h3 className="shrink-0 text-lg text-ink">학기</h3>
        <span className="min-w-0 flex-1 truncate text-xs text-ink-soft">
          {summary}
        </span>
        <span className="shrink-0 text-xs text-ink-soft">
          {open ? "접기" : `펼치기 (${terms.length})`}
          <span
            aria-hidden
            className={`ml-1 inline-block transition-transform ${open ? "rotate-180" : ""}`}
          >
            ▾
          </span>
        </span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-line px-4 pb-4 pt-3">
          {/* 지금 학기(진행 중 + 예정): 실제로 신경 쓸 학기만 크게 */}
          {nowTerms.length > 0 ? (
            <ul className="divide-y divide-line rounded-lg border border-line bg-cream/40">
              {nowTerms.map((term) => (
                <TermRow
                  key={term.id}
                  term={term}
                  today={today}
                  count={memberCounts.get(term.id) ?? 0}
                />
              ))}
            </ul>
          ) : (
            <p className="text-xs text-ink-soft">
              진행 중이거나 예정된 학기가 없어요.
            </p>
          )}

          {/* 지난 학기: 기본 접힘. 펼치면 연도별 한 줄씩 작게 */}
          {pastByYear.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowPast((v) => !v)}
                aria-expanded={showPast}
                className="text-xs text-ink-soft hover:text-ink"
              >
                지난 학기 {pastCount}개 {showPast ? "숨기기 ▴" : "보기 ▾"}
              </button>
              {showPast && (
                <dl className="mt-2 max-h-48 space-y-1.5 overflow-y-auto text-xs">
                  {pastByYear.map(([year, list]) => (
                    <div key={year} className="flex gap-3">
                      <dt className="w-10 shrink-0 pt-0.5 font-medium tabular-nums text-ink-soft">
                        {year}
                      </dt>
                      <dd className="flex min-w-0 flex-wrap gap-1.5">
                        {list.map((term) => (
                          <span
                            key={term.id}
                            title={`${formatTermPeriod(term)} · ${memberCounts.get(term.id) ?? 0}명`}
                            className="rounded-md border border-line bg-cream/40 px-2 py-0.5 text-ink-soft"
                          >
                            <span className="text-ink">{term.name}</span>{" "}
                            <span className="tabular-nums">
                              {shortPeriod(term)}
                            </span>
                          </span>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          )}

          {!showForm ? (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="w-full rounded-md border border-dashed border-accent/40 px-3 py-2 text-sm text-accent hover:bg-accent/5"
            >
              + 새 학기
            </button>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-2 rounded-lg border border-line p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-ink-soft">새 학기 만들기</p>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-xs text-ink-soft hover:text-ink"
              >
                취소
              </button>
            </div>
            <input
              type="text"
              placeholder="학기 이름 (예: 2026-2)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`${input} w-full`}
            />
            <div className="flex items-center gap-2">
              <input
                type="date"
                aria-label="시작일"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`${input} flex-1`}
              />
              <span className="text-ink-soft">~</span>
              <input
                type="date"
                aria-label="종료일"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={`${input} flex-1`}
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-md bg-accent px-4 py-2 text-sm font-medium text-paper hover:bg-accent-dark disabled:opacity-50 sm:w-auto"
            >
              학기 만들기
            </button>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </form>
          )}
        </div>
      )}
    </section>
  );
}
