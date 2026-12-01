package com.bbangsil.clubsignup.web;

import jakarta.servlet.http.HttpServletRequest;

/**
 * 프록시(Railway 엣지) 뒤에서 실제 클라이언트 IP를 구한다.
 *
 * <p>X-Forwarded-For의 <b>마지막</b> 값을 쓴다. 앞쪽 값은 클라이언트가 헤더를 직접 넣어 위조할 수
 * 있지만, 마지막 값은 우리 앞단 프록시가 자기가 본 접속 IP로 붙인 것이라 위조할 수 없다.
 * 앞단 프록시가 하나 더 늘어나면(예: Vercel rewrites로 중계) 이 규칙도 같이 바꿔야 한다.
 */
public final class ClientIpResolver {

    private ClientIpResolver() {
    }

    public static String resolve(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String[] parts = forwarded.split(",");
            String last = parts[parts.length - 1].trim();
            if (!last.isEmpty()) {
                return last;
            }
        }
        return request.getRemoteAddr();
    }
}
