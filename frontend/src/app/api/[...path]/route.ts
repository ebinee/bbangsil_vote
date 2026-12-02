import type { NextRequest } from "next/server";

/**
 * 브라우저의 /api/* 요청을 백엔드(Railway)로 중계한다.
 *
 * 예전엔 next.config.ts의 rewrites로 중계했는데, Vercel에서 외부 주소 rewrite는 함수가 아니라
 * 라우팅 단계에서 처리돼서 프로젝트 함수 지역(싱가포르)과 상관없이 파리 쪽을 거쳐 나갔다
 * (요청마다 +0.5초). Route Handler는 Vercel 함수로 실행되므로 함수 지역(sin1)에서 바로
 * Railway 싱가포르로 붙는다. 브라우저 입장에선 여전히 같은 origin이라 쿠키는 1st-party 그대로다.
 *
 * 또 실제 사용자 IP를 X-Client-IP로 넘긴다(공유 비밀값과 함께). 이게 없으면 백엔드는 Vercel 서버
 * IP만 보게 돼서 IP별 로그인 제한이 전원에게 한꺼번에 걸린다(백엔드 ClientIpResolver 참고).
 */

const BACKEND_ORIGIN = process.env.BACKEND_ORIGIN ?? "http://localhost:8080";
const PROXY_SHARED_SECRET = process.env.PROXY_SHARED_SECRET ?? "";

// 백엔드로 그대로 넘길 요청 헤더(나머지는 버린다: host, 연결 관련, 브라우저가 위조할 수 있는 IP 헤더 등)
const FORWARD_REQUEST_HEADERS = ["accept", "accept-language", "content-type", "cookie", "user-agent"];

// 응답에서 버릴 헤더: fetch가 이미 압축을 풀었으므로 길이/인코딩 정보는 맞지 않는다
const DROP_RESPONSE_HEADERS = new Set(["content-encoding", "content-length", "transfer-encoding", "connection", "keep-alive"]);

function clientIp(request: NextRequest): string | null {
  // Vercel은 x-forwarded-for/x-real-ip를 자기가 본 접속 IP로 덮어써서 브라우저가 위조할 수 없다.
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded ? forwarded.split(",")[0].trim() : null;
}

async function proxy(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const target = `${BACKEND_ORIGIN}/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;

  const headers = new Headers();
  for (const name of FORWARD_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const ip = clientIp(request);
  if (ip && PROXY_SHARED_SECRET) {
    headers.set("x-client-ip", ip);
    headers.set("x-proxy-secret", PROXY_SHARED_SECRET);
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  let upstream: Response;
  const fetchStart = Date.now();
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    console.log(`[proxy] ${request.method} ${path.join("/")} -> fetch failed after ${Date.now() - fetchStart}ms`);
    return Response.json({ message: "서버에 연결하지 못했어요. 잠시 후 다시 시도해주세요." }, { status: 502 });
  }
  // 임시 지연 진단용 로그. 원인 파악되면 지운다.
  console.log(`[proxy] ${request.method} ${path.join("/")} -> ${upstream.status} in ${Date.now() - fetchStart}ms`);

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, name) => {
    if (!DROP_RESPONSE_HEADERS.has(name) && name !== "set-cookie") responseHeaders.set(name, value);
  });
  // Set-Cookie는 여러 개일 수 있어서 하나로 합치면 깨진다 — 하나씩 붙인다
  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append("set-cookie", cookie);
  }

  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
