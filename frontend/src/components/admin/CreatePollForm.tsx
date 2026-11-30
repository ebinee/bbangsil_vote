"use client";

import { useState, type FormEvent } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { CreatePollRequest, PollItemRequest, PollResponse } from "@/lib/types";

interface ItemDraft {
  label: string;
  itemDate: string;
}

export function CreatePollForm() {
  const [title, setTitle] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [multiSelect, setMultiSelect] = useState(true);
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [items, setItems] = useState<ItemDraft[]>([{ label: "", itemDate: "" }]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateItem(index: number, patch: Partial<ItemDraft>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function addItemRow() {
    setItems((prev) => [...prev, { label: "", itemDate: "" }]);
  }

  function removeItemRow(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const cleanItems: PollItemRequest[] = items
      .filter((item) => item.label.trim().length > 0)
      .map((item) => ({ label: item.label.trim(), itemDate: item.itemDate || null }));

    if (title.trim().length === 0 || cleanItems.length === 0 || !opensAt || !closesAt) {
      setError("제목, 발행/마감 시각, 항목을 1개 이상 입력하세요");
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
      setTitle("");
      setAnonymous(false);
      setMultiSelect(true);
      setOpensAt("");
      setClosesAt("");
      setItems([{ label: "", itemDate: "" }]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "투표 생성에 실패했습니다");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <h2 className="text-lg font-semibold text-zinc-900">새 투표 만들기</h2>

      <div>
        <label className="mb-1 block text-sm font-medium text-zinc-700">제목</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div className="flex gap-4 text-sm text-zinc-700">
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
          <label className="mb-1 block text-sm font-medium text-zinc-700">발행 시각</label>
          <input
            type="datetime-local"
            value={opensAt}
            onChange={(e) => setOpensAt(e.target.value)}
            className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">마감 시각</label>
          <input
            type="datetime-local"
            value={closesAt}
            onChange={(e) => setClosesAt(e.target.value)}
            className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-zinc-700">항목</label>
        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={index} className="flex gap-2">
              <input
                type="text"
                placeholder="항목 이름"
                value={item.label}
                onChange={(e) => updateItem(index, { label: e.target.value })}
                className="flex-1 rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="date"
                value={item.itemDate}
                onChange={(e) => updateItem(index, { itemDate: e.target.value })}
                className="rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => removeItemRow(index)}
                disabled={items.length <= 1}
                className="rounded-md border border-zinc-300 px-2 text-xs text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
              >
                삭제
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addItemRow}
          className="mt-2 text-xs font-medium text-indigo-600 hover:underline"
        >
          + 항목 추가
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {submitting ? "만드는 중..." : "투표 만들기"}
      </button>
    </form>
  );
}
