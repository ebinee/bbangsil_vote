"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import type { LoginResponse } from "@/lib/types";

const PIN_PATTERN = /^\d{4}$/;

type Mode = "login" | "register";

export function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function validate(): string | null {
    if (studentId.trim().length === 0) {
      return "학번을 입력하세요";
    }
    if (!PIN_PATTERN.test(pin)) {
      return "PIN은 4자리 숫자여야 합니다";
    }
    if (mode === "register" && name.trim().length === 0) {
      return "이름을 입력하세요";
    }
    return null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        await apiFetch<LoginResponse>("/auth/login", {
          method: "POST",
          body: JSON.stringify({ studentId, pin }),
        });
        await mutate("/auth/me");
        router.push("/");
      } else {
        await apiFetch<void>("/auth/register", {
          method: "POST",
          body: JSON.stringify({ name, studentId, pin }),
        });
        setSuccessMessage("가입 완료! 관리자가 학기를 배정해야 로그인할 수 있습니다. 운영진에게 알려주세요.");
        setMode("login");
        setPin("");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "요청 중 오류가 발생했습니다");
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setSuccessMessage(null);
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="mb-6 flex rounded-lg bg-zinc-100 p-1 text-sm font-medium">
        <button
          type="button"
          onClick={() => switchMode("login")}
          className={`flex-1 rounded-md py-2 transition-colors ${
            mode === "login" ? "bg-white text-indigo-700 shadow-sm" : "text-zinc-500"
          }`}
        >
          로그인
        </button>
        <button
          type="button"
          onClick={() => switchMode("register")}
          className={`flex-1 rounded-md py-2 transition-colors ${
            mode === "register" ? "bg-white text-indigo-700 shadow-sm" : "text-zinc-500"
          }`}
        >
          처음이에요
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "register" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700">이름</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              autoComplete="name"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">학번</label>
          <input
            type="text"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            inputMode="numeric"
            autoComplete="username"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-700">PIN (4자리 숫자)</label>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm tracking-widest focus:border-indigo-500 focus:outline-none"
            inputMode="numeric"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {successMessage && <p className="text-sm text-emerald-600">{successMessage}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-indigo-600 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? "처리 중..." : mode === "login" ? "로그인" : "가입하기"}
        </button>
      </form>
    </div>
  );
}
