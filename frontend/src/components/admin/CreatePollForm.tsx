"use client";

import { useState, type FormEvent } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { CreatePollRequest, PollItemRequest, PollResponse } from "@/lib/types";

type ItemMode = "text" | "date";

interface ItemDraft {
  label: string;
  itemDate: string;
}

function toDateTimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function addHours(dateTimeLocal: string, hours: number): string {
  const date = new Date(dateTimeLocal);
  date.setHours(date.getHours() + hours);
  return toDateTimeLocal(date);
}

function formatDateLabel(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00`);
  return date.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" });
}

function defaultOpensAt(): string {
  return toDateTimeLocal(new Date());
}

function defaultClosesAt(opensAt: string): string {
  return addHours(opensAt, 3);
}

export function CreatePollForm() {
  const [title, setTitle] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [multiSelect, setMultiSelect] = useState(true);
  const [opensAt, setOpensAt] = useState(defaultOpensAt);
  const [closesAt, setClosesAt] = useState(() => defaultClosesAt(defaultOpensAt()));
  const [closesAtTouched, setClosesAtTouched] = useState(false);
  const [itemMode, setItemMode] = useState<ItemMode>("text");
  const [items, setItems] = useState<ItemDraft[]>([
    { label: "", itemDate: "" },
    { label: "", itemDate: "" },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpensAtChange(value: string) {
    setOpensAt(value);
    if (!closesAtTouched) {
      setClosesAt(addHours(value, 3));
    }
  }

  function handleClosesAtChange(value: string) {
    setClosesAtTouched(true);
    setClosesAt(value);
  }

  function handleItemModeChange(mode: ItemMode) {
    setItemMode(mode);
    setItems([
      { label: "", itemDate: "" },
      { label: "", itemDate: "" },
    ]);
  }

  function updateItemLabel(index: number, label: string) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, label } : item)));
  }

  function updateItemDate(index: number, itemDate: string) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { itemDate, label: itemDate ? formatDateLabel(itemDate) : "" } : item)),
    );
  }

  function addItemRow() {
    setItems((prev) => [...prev, { label: "", itemDate: "" }]);
  }

  function removeItemRow(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function resetForm() {
    setTitle("");
    setAnonymous(false);
    setMultiSelect(true);
    const nextOpensAt = defaultOpensAt();
    setOpensAt(nextOpensAt);
    setClosesAt(defaultClosesAt(nextOpensAt));
    setClosesAtTouched(false);
    setItemMode("text");
    setItems([
      { label: "", itemDate: "" },
      { label: "", itemDate: "" },
    ]);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const cleanItems: PollItemRequest[] =
      itemMode === "text"
        ? items.filter((item) => item.label.trim().length > 0).map((item) => ({ label: item.label.trim(), itemDate: null }))
        : items
            .filter((item) => item.itemDate.length > 0)
            .map((item) => ({ label: item.label, itemDate: item.itemDate }));

    if (title.trim().length === 0 || cleanItems.length < 2 || !opensAt || !closesAt) {
      setError("제목, 발행/마감 시각을 입력하고 항목을 2개 이상 입력하세요");
      return;
    }

    const request: CreatePollRequest = {
      title: title.trim(),
      anonymous,
      multiSelect,
      items: cleanItems,
      opensAt,
      closesAt,
    };

    setSubmitting(true);
    try {
      await apiFetch<PollResponse>("/admin/polls", { method: "POST", body: JSON.stringify(request) });
      await mutate("/admin/polls");
      resetForm();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "투표 생성에 실패했습니다");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-line bg-paper p-4 shadow-sm">
      <h2 className="text-xl text-ink">새 투표 만들기</h2>

      <div>
        <label className="mb-1 block text-sm font-medium text-ink-soft">제목</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-md border border-line px-3 py-2 focus:border-accent focus:outline-none"
        />
      </div>

      <div className="flex gap-4 text-sm text-ink-soft">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
          익명
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={multiSelect} onChange={(e) => setMultiSelect(e.target.checked)} />
          복수선택
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-sm font-medium text-ink-soft">발행 시각</label>
          <input
            type="datetime-local"
            value={opensAt}
            onChange={(e) => handleOpensAtChange(e.target.value)}
            onClick={(e) => e.currentTarget.showPicker?.()}
            className="w-full rounded-md border border-line px-3 py-2 focus:border-accent focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-ink-soft">마감 시각</label>
          <input
            type="datetime-local"
            value={closesAt}
            onChange={(e) => handleClosesAtChange(e.target.value)}
            onClick={(e) => e.currentTarget.showPicker?.()}
            className="w-full rounded-md border border-line px-3 py-2 focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="block text-sm font-medium text-ink-soft">항목</label>
          <div className="flex rounded-md bg-cream p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => handleItemModeChange("text")}
              className={`rounded px-2 py-1 ${itemMode === "text" ? "bg-paper text-accent shadow-sm" : "text-ink-soft"}`}
            >
              텍스트
            </button>
            <button
              type="button"
              onClick={() => handleItemModeChange("date")}
              className={`rounded px-2 py-1 ${itemMode === "date" ? "bg-paper text-accent shadow-sm" : "text-ink-soft"}`}
            >
              날짜
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={index} className="flex gap-2">
              {itemMode === "text" ? (
                <input
                  type="text"
                  placeholder="항목 이름"
                  value={item.label}
                  onChange={(e) => updateItemLabel(index, e.target.value)}
                  className="flex-1 rounded-md border border-line px-3 py-2 focus:border-accent focus:outline-none"
                />
              ) : (
                <input
                  type="date"
                  value={item.itemDate}
                  onChange={(e) => updateItemDate(index, e.target.value)}
                  className="flex-1 rounded-md border border-line px-3 py-2 focus:border-accent focus:outline-none"
                />
              )}
              <button
                type="button"
                onClick={() => removeItemRow(index)}
                disabled={items.length <= 2}
                className="rounded-md border border-line px-2 text-xs text-ink-soft hover:bg-cream disabled:opacity-30"
              >
                삭제
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addItemRow}
          className="mt-2 text-xs font-medium text-accent hover:underline"
        >
          + 항목 추가
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-paper hover:bg-accent-dark disabled:opacity-50"
      >
        {submitting ? "만드는 중..." : "투표 만들기"}
      </button>
    </form>
  );
}
