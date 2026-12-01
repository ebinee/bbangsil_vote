export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// 백엔드를 직접 호출하지 않고 같은 origin의 /api/*를 호출한다. next.config.ts의
// rewrites가 서버사이드로 백엔드에 중계해서, 브라우저 입장에선 쿠키가 1st-party가
// 된다(크로스 도메인 쿠키가 iOS Safari 등에서 차단되는 문제를 피하기 위함).
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body != null ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get("content-type");
  const body = contentType?.includes("application/json") ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    const serverMessage =
      body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string"
        ? (body as { message: string }).message
        : null;
    if (!serverMessage) {
      console.error(`apiFetch ${path} failed with status ${res.status}`);
    }
    throw new ApiError(res.status, serverMessage ?? "잠시 후 다시 시도해주세요");
  }

  return body as T;
}
