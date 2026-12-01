"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// 모니터링 탭으로 합쳐졌다. 예전 주소(북마크)로 들어와도 같은 화면으로 보낸다.
export default function LegacyRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin/monitoring?tab=audit");
  }, [router]);

  return null;
}
