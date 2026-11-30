import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // 이 앱은 크로스 도메인 쿠키 세션 때문에 인증 필요 화면을 전부 클라이언트
    // 컴포넌트에서 직접 fetch한다(세션 쿠키가 Railway 도메인 전용이라 서버
    // 컴포넌트/미들웨어가 못 봄 — README 3단계 설계 참고). 그래서 사실상 모든
    // 라우트가 "instant navigation" 대상이 될 수 없어, 명시적으로 opt-in한
    // 세그먼트만 검증하도록 기본 동작을 바꾼다.
    instantInsights: {
      validationLevel: "manual-warning",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
