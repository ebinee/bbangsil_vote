import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SWRProvider } from "@/components/SWRProvider";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
  themeColor: "#8a3a28",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-cream text-ink">
        <SWRProvider>
          <ServiceWorkerRegister />
          {children}
        </SWRProvider>
      </body>
    </html>
  );
}
