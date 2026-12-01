"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { LoginResponse } from "@/lib/types";

const PIN_PATTERN = /^\d{4}$/;

export function AuthForm() {
  const router = useRouter();
  const [studentId, setStudentId] = useState("");
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function validate(): string | null {
    if (studentId.trim().length === 0) {
      return "학번을 입력하세요";
    }
    if (!PIN_PATTERN.test(pin)) {
      return "PIN은 4자리 숫자여야 합니다";
    }
    return null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<LoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ studentId, pin }),
      });
      await mutate("/auth/me");
      router.push(res.mustChangePin ? "/settings" : "/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "요청 중 오류가 발생했습니다");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-xl border border-line bg-paper p-6 shadow-sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-ink-soft">학번</label>
          <input
            type="text"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            className="w-full rounded-md border border-line px-3 py-2 focus:border-accent focus:outline-none"
            inputMode="numeric"
            autoComplete="username"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-ink-soft">PIN (4자리 숫자)</label>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            className="w-full rounded-md border border-line px-3 py-2 tracking-widest focus:border-accent focus:outline-none"
            inputMode="numeric"
            autoComplete="current-password"
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-accent py-2 text-sm font-semibold text-paper transition-colors hover:bg-accent-dark disabled:opacity-50"
        >
          {submitting ? "처리 중..." : "로그인"}
        </button>
      </form>
    </div>
  );
}
