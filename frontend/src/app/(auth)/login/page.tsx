"use client";

import { useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { AuthForm } from "@/components/AuthForm";

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const LINKS = [
  {
    href: "https://jajudy.khu.ac.kr/club/42254",
    label: "동아리 페이지",
    icon: (
      <svg {...iconProps}>
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </svg>
    ),
  },
  {
    href: "https://www.instagram.com/khu_bbangsil_x2/",
    label: "인스타그램",
    icon: (
      <svg {...iconProps}>
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" />
      </svg>
    ),
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { isLoggedIn, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && isLoggedIn) {
      router.replace("/");
    }
  }, [isLoading, isLoggedIn, router]);

  // 로그인 여부를 확인하는 동안 폼을 보여줬다가 자동 로그인으로 화면이
  // 갑자기 전환되면 입력 중이던 학번이 날아간 것처럼 느껴진다. 확인이
  // 끝나고 로그인 상태가 아님이 확실해진 뒤에만 폼을 그린다.
  if (isLoading || isLoggedIn) {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-12 text-sm text-ink-soft">
        불러오는 중...
      </main>
    );
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Image
          src="/brand/bbangsil_logo.png"
          alt="빵실 로고"
          width={112}
          height={112}
          priority
          className="mx-auto mb-4"
        />
        <h1 className="mb-8 text-center text-3xl text-ink">빵실빵실</h1>
        <AuthForm />
        <nav aria-label="동아리 링크" className="mt-8 flex justify-center gap-4">
          {LINKS.map(({ href, label, icon }) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              title={label}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-accent/30 bg-paper text-accent transition-colors hover:bg-accent hover:text-paper"
            >
              {icon}
            </a>
          ))}
        </nav>
      </div>
    </main>
  );
}
