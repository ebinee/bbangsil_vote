"use client";

import { useState } from "react";
import { TutorialLauncher, type Emit } from "@/components/tutorial/TutorialLauncher";
import type { TutorialStep } from "@/components/tutorial/TutorialOverlay";

const STORAGE_KEY = "bbangsil.tutorial.admin.v1";

type Role = "MEMBER" | "ADMIN";

interface FakeMember {
  id: string;
  name: string;
  studentId: string;
  role: Role;
  term: string;
  active: boolean;
  locked: boolean;
}

const INITIAL: FakeMember[] = [
  { id: "kim", name: "김빵실", studentId: "2023101234", role: "MEMBER", term: "2026-2", active: true, locked: false },
  { id: "lee", name: "이식빵", studentId: "2024105678", role: "MEMBER", term: "2026-2", active: true, locked: true },
  { id: "choi", name: "최크림", studentId: "2025109012", role: "MEMBER", term: "", active: true, locked: false },
  { id: "park", name: "박바게트", studentId: "2022103456", role: "MEMBER", term: "2026-2", active: true, locked: false },
];

const STEPS: TutorialStep[] = [
  {
    target: null,
    title: "관리자 연습 모드",
    text: "가짜 회원 4명으로 회원 관리를 연습해 봐요. 실제 회원에게는 아무 일도 일어나지 않아요.",
  },
  {
    target: "term-choi",
    title: "학기 배정",
    text: "최크림님은 학기가 없어서 로그인이 막혀 있어요. 학기를 「2026-2」로 골라주세요.",
    waitFor: "term-choi",
  },
  {
    target: "unlock-lee",
    title: "잠금 풀기",
    text: "이식빵님이 PIN을 5번 틀려서 10분간 잠겼어요. 「해제」를 누르면 바로 풀려요.",
    waitFor: "unlock-lee",
  },
  {
    target: "checks",
    title: "여러 명 고르기",
    text: "왼쪽 체크박스로 김빵실·박바게트 두 명을 골라보세요. 맨 위 칸은 전체 선택이에요.",
    waitFor: "checked-2",
  },
  {
    target: "bulk-pin",
    title: "한 번에 처리하기",
    text: "고른 사람 모두에게 한 번에 적용돼요. 「PIN 재설정」을 눌러보세요. 각자 학번 뒷 4자리로 바뀌어요.",
    waitFor: "bulk-pin",
  },
  {
    target: "role-park",
    title: "운영진 지정",
    text: "박바게트님을 「관리자」로 바꿔보세요. 관리자는 투표를 만들고 회원을 관리할 수 있어요.",
    waitFor: "role-park",
  },
  {
    target: "active-kim",
    title: "쉬는 회원은 비활성",
    text: "김빵실님이 휴학했어요. 삭제 대신 「활성」을 눌러 비활성으로 바꾸세요. 기록은 남고 로그인만 막혀요.",
    waitFor: "active-kim",
  },
  {
    target: null,
    title: "투표 만들기는 이렇게 🍞",
    text: "「투표 관리」 탭에서 제목과 항목을 넣고, 발행 시각을 미래로 정하면 그 시각에 자동 공개돼요. 모든 기록은 「감사로그」에 남아요.",
  },
];

function PracticeMembers({ emit }: { emit: Emit }) {
  const [members, setMembers] = useState(INITIAL);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);

  function update(id: string, patch: Partial<FakeMember>) {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
    if (next.size >= 2) emit("checked-2");
  }

  function toggleAll() {
    const next = selected.size === members.length ? new Set<string>() : new Set(members.map((m) => m.id));
    setSelected(next);
    if (next.size >= 2) emit("checked-2");
  }

  const allSelected = selected.size === members.length;
  const th = "whitespace-nowrap px-3 py-2";
  const btn = "whitespace-nowrap rounded-md border border-line bg-paper px-2.5 py-1 text-xs text-ink hover:bg-cream";

  return (
    <div className="space-y-3">
      <h2 className="text-2xl text-ink">회원 목록</h2>

      {selected.size > 0 && (
        <div className="space-y-2 rounded-xl border border-accent/30 bg-paper p-3 shadow-md">
          <span className="text-sm font-semibold text-accent">{selected.size}명 선택됨</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn}>학기 배정</button>
            <button type="button" className={btn}>관리자로</button>
            <button type="button" className={btn}>비활성화</button>
            <button
              type="button"
              data-tour="bulk-pin"
              onClick={() => {
                setToast(`${selected.size}명 PIN 재설정 완료 — 각자 학번 뒷 4자리예요`);
                emit("bulk-pin");
              }}
              className={btn}
            >
              PIN 재설정
            </button>
            <button type="button" className="whitespace-nowrap rounded-md border border-red-200 bg-paper px-2.5 py-1 text-xs text-red-600">
              삭제
            </button>
          </div>
          {toast && <p className="text-xs text-emerald-700">{toast}</p>}
        </div>
      )}

      <div className="relative overflow-x-auto rounded-xl border border-line bg-paper shadow-sm">
        {/* 체크박스 열 전체를 강조하기 위한 투명 영역 */}
        <div data-tour="checks" className="pointer-events-none absolute inset-y-0 left-0 w-10" />
        <table className="w-full text-left">
          <thead className="bg-cream text-xs text-ink-soft">
            <tr>
              <th className={th}>
                <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="전체 선택" className="h-4 w-4 accent-accent" />
              </th>
              <th className={th}>이름</th>
              <th className={th}>역할</th>
              <th className={th}>학기</th>
              <th className={th}>활성</th>
              <th className={th}>잠금</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id} className={`border-b border-line text-sm ${selected.has(m.id) ? "bg-accent/5" : ""}`}>
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    checked={selected.has(m.id)}
                    onChange={() => toggle(m.id)}
                    aria-label={`${m.name} 선택`}
                    className="h-4 w-4 accent-accent"
                  />
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  {m.name}
                  <span className="ml-1 text-xs text-ink-soft">{m.studentId}</span>
                </td>
                <td className="px-3 py-2">
                  <select
                    data-tour={`role-${m.id}`}
                    value={m.role}
                    onChange={(e) => {
                      update(m.id, { role: e.target.value as Role });
                      if (e.target.value === "ADMIN") emit(`role-${m.id}`);
                    }}
                    className={`rounded border px-1 py-0.5 text-xs ${m.role === "ADMIN" ? "border-accent/40 text-accent-dark" : "border-line text-ink-soft"}`}
                  >
                    <option value="MEMBER">회원</option>
                    <option value="ADMIN">관리자</option>
                  </select>
                </td>
                <td className="px-3 py-2">
                  <select
                    data-tour={`term-${m.id}`}
                    value={m.term}
                    onChange={(e) => {
                      update(m.id, { term: e.target.value });
                      if (e.target.value) emit(`term-${m.id}`);
                    }}
                    className={`rounded border px-1 py-0.5 text-xs ${m.term ? "border-line" : "border-red-300 text-red-600"}`}
                  >
                    <option value="">(미배정)</option>
                    <option value="2026-2">2026-2</option>
                  </select>
                </td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    data-tour={`active-${m.id}`}
                    onClick={() => {
                      update(m.id, { active: !m.active });
                      if (m.active) emit(`active-${m.id}`);
                    }}
                    className={`rounded-full px-2 py-0.5 text-xs ${m.active ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}
                  >
                    {m.active ? "활성" : "비활성"}
                  </button>
                </td>
                <td className="px-3 py-2">
                  {m.locked ? (
                    <button
                      type="button"
                      data-tour={`unlock-${m.id}`}
                      onClick={() => {
                        update(m.id, { locked: false });
                        emit(`unlock-${m.id}`);
                      }}
                      className="whitespace-nowrap rounded border border-amber-300 px-2 py-0.5 text-xs text-amber-700 hover:bg-amber-50"
                    >
                      잠김 · 해제
                    </button>
                  ) : (
                    <span className="text-xs text-ink-soft">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminTutorial() {
  return (
    <TutorialLauncher
      storageKey={STORAGE_KEY}
      title="회원 관리 해보기"
      steps={STEPS}
      renderSandbox={(emit) => <PracticeMembers emit={emit} />}
    />
  );
}
