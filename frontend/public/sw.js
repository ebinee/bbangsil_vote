// 오프라인 캐싱 없이, PWA 설치 가능성 조건(서비스워커 등록)만 충족시키는 no-op 서비스워커.
// 이 앱은 투표가 실시간 서버 상태를 요구해서 오프라인 지원이 의미가 없다.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // 가로채지 않음 — 그냥 네트워크로 통과
});
