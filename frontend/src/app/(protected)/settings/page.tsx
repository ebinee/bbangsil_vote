"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "swr";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import type { ChangeEmojiRequest, ChangePinRequest, MeResponse } from "@/lib/types";
import { ConfirmDialog } from "@/components/ConfirmDialog";

const PIN_PATTERN = /^\d{4}$/;

const inputClass =
  "w-full rounded-md border border-line bg-paper px-3 py-2 focus:border-accent focus:outline-none";
const buttonClass =
  "rounded-md bg-accent px-4 py-2 text-sm font-semibold text-paper transition-colors hover:bg-accent-dark disabled:opacity-50";

function onlyDigits(value: string) {
  return value.replace(/\D/g, "").slice(0, 4);
}

// 이름 변경은 더 이상 본인이 할 수 없다 — 투표 참여자 목록 등에 쓰이는 이름이라
// 관리자(회원 관리 화면)만 바꿀 수 있게 옮겼다. 대신 본인이 꾸밀 수 있는 건
// 이름 옆에 붙는 이모지 정도로 좁혔다.
const EMOJI_CHOICES = [
  "🍞", "🥐", "🥖", "🥯", "🥨", "🧁", "🍪", "🍩", "🍰", "🫓",
  "🐻", "🐥", "🦊", "🐱", "🐶", "🐼", "🌟", "⭐", "✨", "🔥",
];

function EmojiForm({ currentEmoji }: { currentEmoji: string }) {
  const [emoji, setEmoji] = useState(currentEmoji);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function choose(next: string) {
    if (next === emoji || busy) return;
    const prev = emoji;
    setEmoji(next);
    setBusy(true);
    setMessage(null);
    try {
      const body: ChangeEmojiRequest = { emoji: next };
      const me = await apiFetch<MeResponse>("/account/emoji", { method: "PATCH", body: JSON.stringify(body) });
      await mutate("/auth/me", me, { revalidate: false });
      setMessage({ ok: true, text: "이모지를 바꿨어요" });
    } catch (err) {
      setEmoji(prev);
      setMessage({ ok: false, text: err instanceof ApiError ? err.message : "변경에 실패했습니다" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-line bg-paper p-5 shadow-sm">
      <h2 className="text-lg text-ink">이모지</h2>
      <p className="text-xs text-ink-soft">투표 참여자 목록에 이름 옆에 이 이모지가 함께 표시돼요.</p>
      <div className="flex flex-wrap gap-2">
        {EMOJI_CHOICES.map((candidate) => (
          <button
            key={candidate}
            type="button"
            disabled={busy}
            onClick={() => choose(candidate)}
            aria-pressed={candidate === emoji}
            className={`flex h-10 w-10 items-center justify-center rounded-lg border text-xl transition-colors disabled:opacity-50 ${
              candidate === emoji ? "border-accent bg-accent/10" : "border-line hover:bg-cream"
            }`}
          >
            {candidate}
          </button>
        ))}
      </div>
      {message && <p className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-600"}`}>{message.text}</p>}
    </div>
  );
}

// 서버의 DefaultPinPolicy와 같은 규칙: 학번 숫자의 뒤 4자리.
function defaultPinFor(studentId: string) {
  const digits = studentId.replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : null;
}

function PinForm({ studentId, forced }: { studentId: string; forced: boolean }) {
  const router = useRouter();
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // 바꾸려다 만 PIN이 화면에 남아 있지 않도록, 취소/변경 성공 시 항상 비운다.
  function resetFields() {
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
  }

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
    if (newPin === defaultPinFor(studentId)) {
      setMessage({ ok: false, text: "학번 뒷자리(초기 PIN)는 새 PIN으로 쓸 수 없어요" });
      return;
    }
    setConfirming(true);
  }

  async function changePin() {
    setBusy(true);
    try {
      const body: ChangePinRequest = { currentPin, newPin };
      await apiFetch<void>("/account/pin", { method: "PATCH", body: JSON.stringify(body) });
      resetFields();
      setMessage({ ok: true, text: "PIN을 바꿨어요. 다른 기기에서는 다시 로그인해야 해요" });
      if (forced) {
        // 강제 변경 상태가 풀렸으니 내 정보를 다시 받아 잠금을 해제하고 홈으로 보낸다.
        await mutate("/auth/me");
        router.replace("/");
      }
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
        { label: "현재 PIN", value: currentPin, set: setCurrentPin },
        { label: "새 PIN (4자리 숫자)", value: newPin, set: setNewPin },
        { label: "새 PIN 확인", value: confirmPin, set: setConfirmPin },
      ].map((field) => (
        <label key={field.label} className="block">
          <span className="mb-1 block text-sm font-medium text-ink-soft">{field.label}</span>
          <input
            type="password"
            inputMode="numeric"
            value={field.value}
            onChange={(e) => field.set(onlyDigits(e.target.value))}
            className={`${inputClass} tracking-widest`}
            autoComplete="off"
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
        onCancel={() => {
          setConfirming(false);
          resetFields();
        }}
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
      {user?.mustChangePin && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong className="block">처음 쓰는 PIN을 바꿔주세요</strong>
          지금 PIN은 학번 뒷자리라 누구나 알 수 있어요. 새 PIN으로 바꾸면 투표 등 다른 기능을 쓸 수 있어요.
        </div>
      )}
      {user && !user.mustChangePin && <EmojiForm currentEmoji={user.emoji} />}
      {user && <PinForm studentId={user.studentId} forced={user.mustChangePin} />}
    </div>
  );
}
