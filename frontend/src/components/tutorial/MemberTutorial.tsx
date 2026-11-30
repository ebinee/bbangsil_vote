"use client";

import { useEffect, useRef, useState } from "react";
import { TutorialLauncher, type Emit } from "@/components/tutorial/TutorialLauncher";
import type { TutorialStep } from "@/components/tutorial/TutorialOverlay";

// 시나리오를 바꾸면 사람들이 다시 보도록 뒤 버전도 올린다.
const STORAGE_KEY = "bbangsil.tutorial.member.v1";
const ME = "나";

type ItemKey = "tue" | "wed" | "thu";

interface Voter {
  name: string;
  time: string;
}

const ITEMS: { key: ItemKey; label: string; date: string }[] = [
  { key: "tue", label: "화요일 저녁 모임", date: "12월 2일 (화)" },
  { key: "wed", label: "수요일 저녁 모임", date: "12월 3일 (수)" },
  { key: "thu", label: "목요일 저녁 모임", date: "12월 4일 (목)" },
];

const INITIAL: Record<ItemKey, Voter[]> = {
  tue: [
    { name: "김빵실", time: "21:00:01" },
    { name: "이식빵", time: "21:00:02" },
  ],
  wed: [
    { name: "김빵실", time: "21:00:01" },
    { name: "최크림", time: "21:00:03" },
    { name: "정단팥", time: "21:00:04" },
    { name: "한소금", time: "21:00:06" },
    { name: "윤모카", time: "21:00:09" },
    { name: "강치즈", time: "21:00:12" },
    { name: "조호밀", time: "21:00:15" },
  ],
  thu: [{ name: "이식빵", time: "21:00:02" }],
};

const STEPS: TutorialStep[] = [
  {
    target: "list-item",
    title: "투표 목록",
    text: "운영진이 연 투표가 이렇게 목록으로 떠요. 연습용이니 마음껏 눌러도 괜찮아요. 투표를 눌러 들어가 보세요.",
    waitFor: "open-poll",
  },
  {
    target: "vote-wed",
    title: "투표해 보기",
    text: "수요일 모임에 가고 싶다면? 「투표」를 눌러보세요.",
    waitFor: "vote-wed",
  },
  {
    target: "voters-wed",
    title: "몇 번째인지 바로 보여요",
    text: "8번째로 줄 섰어요! 순서는 버튼을 누른 순간 서버에 도착한 순서예요. 사람이 많으면 여러 줄로 나눠 보여요.",
  },
  {
    target: "vote-thu",
    title: "여러 개 골라도 돼요",
    text: "「복수선택」 투표라 목요일도 함께 신청할 수 있어요. 눌러보세요.",
    waitFor: "vote-thu",
  },
  {
    target: "cancel-wed",
    title: "하나만 취소하기",
    text: "수요일에 일이 생겼어요. 수요일만 「취소」해 보세요.",
    waitFor: "cancel-wed",
  },
  {
    target: "voters-thu",
    title: "다른 항목은 그대로!",
    text: "수요일을 취소해도 목요일 순서는 그대로예요. 카톡 투표처럼 다른 항목 순서가 밀리지 않아요.",
  },
  {
    target: "vote-wed",
    title: "다시 투표하면?",
    text: "그사이 박바게트님이 수요일에 투표했어요. 마음이 바뀌었다면 다시 투표해 보세요.",
    waitFor: "vote-wed",
  },
  {
    target: "voters-wed",
    title: "맨 뒤에 서요",
    text: "취소했다가 다시 투표하면 그 시점 기준으로 맨 뒤에 서요. 신중하게 취소하세요!",
  },
  {
    target: null,
    title: "준비 끝! 🍞",
    text: "실제 투표도 똑같이 하면 돼요. 이름과 PIN은 오른쪽 위 「내 이름 ⚙」 버튼을 눌러 바꿀 수 있어요.",
  },
];

function now() {
  return new Date().toLocaleTimeString("ko-KR", { hour12: false });
}

function PracticePoll({ emit }: { emit: Emit }) {
  const [voters, setVoters] = useState(INITIAL);
  const [flash, setFlash] = useState<ItemKey | null>(null);
  const [view, setView] = useState<"list" | "detail">("list");
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  function mark(key: ItemKey) {
    setFlash(key);
  }

  function vote(key: ItemKey) {
    setVoters((prev) => ({ ...prev, [key]: [...prev[key], { name: ME, time: now() }] }));
    mark(key);
    emit(`vote-${key}`);
  }

  function cancel(key: ItemKey) {
    setVoters((prev) => ({ ...prev, [key]: prev[key].filter((v) => v.name !== ME) }));
    emit(`cancel-${key}`);
    // 취소한 사이에 다른 사람이 들어오는 상황을 보여준다 → 다시 투표하면 그 뒤에 선다
    if (key === "wed") {
      timer.current = window.setTimeout(() => {
        setVoters((prev) =>
          prev.wed.some((v) => v.name === "박바게트")
            ? prev
            : { ...prev, wed: [...prev.wed, { name: "박바게트", time: now() }] },
        );
        mark("wed");
      }, 900);
    }
  }

  if (view === "list") {
    return (
      <div className="space-y-2">
        <h2 className="text-2xl text-ink">투표</h2>
        <button
          type="button"
          data-tour="list-item"
          onClick={() => {
            setView("detail");
            emit("open-poll");
          }}
          className="flex w-full items-center gap-3 rounded-xl border border-line bg-paper px-4 py-3 text-left shadow-sm hover:bg-accent/5"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="font-medium text-ink">12월 첫째 주 정기 모임 신청</p>
              <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] text-ink-soft">복수선택</span>
            </div>
            <p className="mt-0.5 text-xs text-ink-soft">12. 1. (월) 오후 11:59 마감 · 항목 3개 · 투표 10건</p>
          </div>
          <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-paper">투표하기</span>
        </button>
        <div className="flex items-center gap-3 rounded-xl border border-line bg-paper px-4 py-3 opacity-60">
          <div className="flex-1">
            <p className="font-medium text-ink">11월 MT 참석 조사</p>
            <p className="mt-0.5 text-xs text-ink-soft">마감됨 · 항목 2개 · 투표 18건</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="rounded-xl border border-line bg-paper p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="text-xl text-ink">12월 첫째 주 정기 모임 신청</h2>
        <span className="rounded-full bg-cream px-2 py-0.5 text-xs text-ink-soft">복수선택</span>
      </div>

      <div className="space-y-2">
        {ITEMS.map((item) => {
          const list = voters[item.key];
          const mine = list.some((v) => v.name === ME);
          return (
            <div key={item.key} className="rounded-lg border border-line p-3">
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <p className="font-medium text-ink">{item.label}</p>
                  <p className="text-xs text-ink-soft">{item.date}</p>
                </div>
                {mine ? (
                  <button
                    type="button"
                    data-tour={`cancel-${item.key}`}
                    onClick={() => cancel(item.key)}
                    className="rounded-md border border-line px-3 py-1 text-xs font-medium text-ink-soft hover:bg-cream"
                  >
                    투표 취소
                  </button>
                ) : (
                  <button
                    type="button"
                    data-tour={`vote-${item.key}`}
                    onClick={() => vote(item.key)}
                    className="rounded-md bg-accent px-3 py-1 text-xs font-medium text-paper hover:bg-accent-dark"
                  >
                    투표
                  </button>
                )}
              </div>
              <ol
                data-tour={`voters-${item.key}`}
                className={`gap-x-3 text-sm ${list.length > 4 ? "columns-2 sm:columns-3" : ""}`}
              >
                {list.map((voter, i) => {
                  const isMe = voter.name === ME;
                  const isNew = i === list.length - 1 && flash === item.key;
                  return (
                    <li
                      key={`${voter.name}-${voter.time}`}
                      className={`mb-1 flex break-inside-avoid items-center justify-between gap-2 rounded px-2 py-1 ${
                        isMe ? "bg-accent/10 text-accent-dark" : "text-ink-soft"
                      } ${isNew ? "tutorial-flash" : ""}`}
                    >
                      <span>
                        {i + 1}. {voter.name}
                        {isMe ? " (나)" : ""}
                      </span>
                      <span className="text-xs text-ink-soft">{voter.time}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function MemberTutorial() {
  return (
    <TutorialLauncher
      storageKey={STORAGE_KEY}
      title="투표 해보기"
      steps={STEPS}
      renderSandbox={(emit) => <PracticePoll emit={emit} />}
    />
  );
}
