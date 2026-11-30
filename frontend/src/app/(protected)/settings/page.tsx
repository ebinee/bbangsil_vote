"use client";

import { useState, type FormEvent } from "react";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import type { ChangeNameRequest, ChangePinRequest, MeResponse } from "@/lib/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";

const PIN_PATTERN = /^\d{4}$/;

const inputClass =
  "w-full rounded-md border border-line bg-paper px-3 py-2 focus:border-accent focus:outline-none";
const buttonClass =
  "rounded-md bg-accent px-4 py-2 text-sm font-semibold text-paper transition-colors hover:bg-accent-dark disabled:opacity-50";

function onlyDigits(value: string) {
  return value.replace(/\D/g, "").slice(0, 4);
}

function NameForm({ currentName }: { currentName: string }) {
  const [name, setName] = useState(currentName);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const trimmed = name.trim();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (!trimmed) {
      setMessage({ ok: false, text: "이름을 입력하세요" });
      return;
    }
    setConfirming(true);
  }

  async function changeName() {
    setBusy(true);
    try {
      const body: ChangeNameRequest = { name: trimmed };
      const me = await apiFetch<MeResponse>("/account/name", { method: "PATCH", body: JSON.stringify(body) });
      await mutate("/auth/me", me, { revalidate: false });
      setMessage({ ok: true, text: "이름을 바꿨어요" });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof ApiError ? err.message : "변경에 실패했습니다" });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-line bg-paper p-5 shadow-sm">
      <h2 className="text-lg text-ink">이름 변경</h2>
      <p className="text-xs text-ink-soft">투표 참여자 목록에 이 이름으로 표시돼요.</p>
      <input
        type="text"
        value={name}
        maxLength={50}
        onChange={(e) => setName(e.target.value)}
        className={inputClass}
        autoComplete="name"
      />
      {message && <p className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-600"}`}>{message.text}</p>}
      <button type="submit" disabled={busy || trimmed === currentName} className={buttonClass}>
        이름 변경
      </button>
      <ConfirmDialog
        open={confirming}
        title="이름을 바꿀까요?"
        confirmLabel="변경"
        busy={busy}
        onConfirm={changeName}
        onCancel={() => setConfirming(false)}
      >
        <span className="text-ink">{currentName}</span> → <strong className="text-accent-dark">{trimmed}</strong>
        <br />
        투표 참여자 목록에 이 이름으로 표시돼요.
      </ConfirmDialog>
    </form>
  );
}

function PinForm() {
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (!PIN_PATTERN.test(currentPin) || !PIN_PATTERN.test(newPin)) {
      setMessage({ ok: false, text: "PIN은 4자리 숫자여야 합니다" });
      return;
    }
    if (newPin !== confirmPin) {
      setMessage({ ok: false, text: "새 PIN 확인이 일치하지 않습니다" });
      return;
    }
    if (newPin === currentPin) {
      setMessage({ ok: false, text: "새 PIN이 지금 PIN과 같아요" });
      return;
    }
    setConfirming(true);
  }

  async function changePin() {
    setBusy(true);
    try {
      const body: ChangePinRequest = { currentPin, newPin };
      await apiFetch<void>("/account/pin", { method: "PATCH", body: JSON.stringify(body) });
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setMessage({ ok: true, text: "PIN을 바꿨어요. 다른 기기에서는 다시 로그인해야 해요" });
    } catch (err) {
      setMessage({ ok: false, text: err instanceof ApiError ? err.message : "변경에 실패했습니다" });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-line bg-paper p-5 shadow-sm">
      <h2 className="text-lg text-ink">PIN 변경</h2>
      <p className="text-xs text-ink-soft">
        현재 PIN을 5번 틀리면 10분 동안 잠겨요. PIN을 잊었다면 운영진에게 재설정을 요청하세요.
      </p>
      {[
        { label: "현재 PIN", value: currentPin, set: setCurrentPin, auto: "current-password" },
        { label: "새 PIN (4자리 숫자)", value: newPin, set: setNewPin, auto: "new-password" },
        { label: "새 PIN 확인", value: confirmPin, set: setConfirmPin, auto: "new-password" },
      ].map((field) => (
        <label key={field.label} className="block">
          <span className="mb-1 block text-sm font-medium text-ink-soft">{field.label}</span>
          <input
            type="password"
            inputMode="numeric"
            value={field.value}
            onChange={(e) => field.set(onlyDigits(e.target.value))}
            className={`${inputClass} tracking-widest`}
            autoComplete={field.auto}
          />
        </label>
      ))}
      {message && <p className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-600"}`}>{message.text}</p>}
      <button type="submit" disabled={busy} className={buttonClass}>
        PIN 변경
      </button>
      <ConfirmDialog
        open={confirming}
        title="PIN을 바꿀까요?"
        confirmLabel="변경"
        busy={busy}
        onConfirm={changePin}
        onCancel={() => setConfirming(false)}
      >
        다음 로그인부터 새 PIN을 써야 해요.
        <br />
        다른 기기에서 로그인된 상태는 모두 로그아웃돼요.
      </ConfirmDialog>
    </form>
  );
}

export default function SettingsPage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-6">
      <h1 className="text-2xl text-ink">설정</h1>
      {user && (
        <p className="text-sm text-ink-soft">
          학번 {user.studentId} · {user.role === "ADMIN" ? "관리자" : "회원"}
        </p>
      )}
      {user && <NameForm currentName={user.name} />}
      <PinForm />
    </div>
  );
}
