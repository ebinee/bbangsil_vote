"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // 설치 가능성(PWA)에만 쓰는 용도라 등록 실패해도 앱 동작에는 영향 없음
      });
    }
  }, []);

  return null;
}
