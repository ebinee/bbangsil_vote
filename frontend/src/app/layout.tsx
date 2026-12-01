import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import { SWRProvider } from "@/components/SWRProvider";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { InstallPrompt } from "@/components/InstallPrompt";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// 제목용 손글씨 폰트. 원본(3.5MB)에서 한글 상용 2,350자(KS X 1001)+영문·숫자·기호만 남긴 서브셋(약 640KB).
// 목록에 없는 드문 글자는 시스템 폰트로 보인다. next/font가 preload와 해시 파일명(장기 캐시)을 처리한다.
const omyuPretty = localFont({
  src: "./fonts/omyu-pretty-ks.woff2",
  variable: "--font-omyu",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: "빵실빵실",
  description: "빵실빵실 투표 시스템",
  // 카톡 등 링크 미리보기용. 이미지는 app/opengraph-image.png가 자동으로 붙는다.
  openGraph: {
    title: "빵실빵실",
    description: "빵실빵실 투표 시스템",
    siteName: "빵실빵실",
    type: "website",
    locale: "ko_KR",
  },
  appleWebApp: {
    capable: true,
    title: "빵실빵실",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // 화면을 노치/상태바 아래까지 깔고, 그 영역은 헤더가 env(safe-area-inset-top)만큼 패딩으로 채운다.
  // → 상태바 영역이 헤더와 같은 색으로 이어져 보인다.
  viewportFit: "cover",
  // 브라우저 상단 바 색도 헤더(paper)와 맞춘다
  themeColor: "#fbf5e8",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} ${omyuPretty.variable} h-full bg-paper antialiased`}
    >
      <body className="min-h-full flex flex-col bg-cream text-ink">
        <SWRProvider>
          <ServiceWorkerRegister />
          {children}
          <InstallPrompt />
        </SWRProvider>
      </body>
    </html>
  );
}
