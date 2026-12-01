import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // 인증 필요 화면은 여전히 클라이언트 컴포넌트에서 useAuth()/SWR로 직접
    // fetch한다(로그인 상태를 SWR 캐시로 공유하는 구조 — README 참고). 그래서
    // 사실상 모든 라우트가 "instant navigation" 대상이 될 수 없어, 명시적으로
    // opt-in한 세그먼트만 검증하도록 기본 동작을 바꾼다.
    instantInsights: {
      validationLevel: "manual-warning",
    },
    // 기본값(동적 페이지 30초)대로 두면 <Link>로 나갔다가 금방 돌아올 때
    // 클라이언트 라우터 캐시가 이전에 렌더링된 걸 그대로 재사용해서, 설정
    // 화면에 타이핑하다 만 값이 남아 있는 것처럼 보인다. 이 앱은 화면마다
    // SWR이 자체적으로 데이터를 다시 받아오니 이 캐시가 필요 없어서 끈다.
    staleTimes: {
      dynamic: 0,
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
  // 브라우저는 백엔드(Railway)를 직접 호출하지 않고 같은 origin의 /api/*를
  // 호출한다. iOS Safari 등은 third-party 쿠키를 기본 차단해서, 프론트/백엔드가
  // 서로 다른 도메인이면 SameSite=None 세션 쿠키가 모바일에서 저장되지 않아
  // 로그인이 계속 풀리는 문제가 있었다(서버 사이드 프록시라 브라우저 입장에선
  // 쿠키가 1st-party가 된다 — README 쿠키 섹션 참고).
  async rewrites() {
    const backendOrigin = process.env.BACKEND_ORIGIN ?? "http://localhost:8080";
    return [
      {
        source: "/api/:path*",
        destination: `${backendOrigin}/:path*`,
      },
    ];
  },
};

export default nextConfig;
