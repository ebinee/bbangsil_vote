package com.bbangsil.clubsignup.web;

import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 실제 클라이언트 IP를 구한다(IP별 로그인 실패 제한에 쓴다).
 *
 * <p>요청 경로: 브라우저 → Vercel(Next.js /api 프록시, Route Handler) → Railway 엣지 → 이 서버.
 * 이대로면 X-Forwarded-For의 마지막 값은 Vercel 서버 IP라 모든 회원이 같은 IP로 보이고,
 * 누군가 PIN을 많이 틀리면 전원이 함께 막힌다.
 *
 * <p>그래서 프록시가 공유 비밀값({@code X-Proxy-Secret})과 함께 보낸 {@code X-Client-IP}만 믿는다.
 * 비밀값은 Vercel과 Railway 환경변수(PROXY_SHARED_SECRET)에만 있어서, 백엔드를 직접 호출하는
 * 사람은 이 헤더를 위조할 수 없다. 비밀값이 없거나 틀리면 예전 규칙(X-Forwarded-For의 <b>마지막</b> 값:
 * 바로 앞 프록시가 자기가 본 접속 IP로 붙인 것이라 위조 불가)을 쓴다.
 */
@Component
public class ClientIpResolver {

    static final String SECRET_HEADER = "X-Proxy-Secret";
    static final String CLIENT_IP_HEADER = "X-Client-IP";

    private final byte[] sharedSecret;

    public ClientIpResolver(@Value("${app.proxy.shared-secret:}") String sharedSecret) {
        this.sharedSecret = sharedSecret == null ? new byte[0] : sharedSecret.getBytes(StandardCharsets.UTF_8);
    }

    public String resolve(HttpServletRequest request) {
        String trusted = fromTrustedProxy(request);
        if (trusted != null) {
            return trusted;
        }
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

    private String fromTrustedProxy(HttpServletRequest request) {
        if (sharedSecret.length == 0) {
            return null;
        }
        String given = request.getHeader(SECRET_HEADER);
        if (given == null || !MessageDigest.isEqual(sharedSecret, given.getBytes(StandardCharsets.UTF_8))) {
            return null;
        }
        String ip = request.getHeader(CLIENT_IP_HEADER);
        if (ip == null) {
            return null;
        }
        ip = ip.trim();
        // IPv4/IPv6 문자만 허용(로그·저장소 키 오염 방지)
        return !ip.isEmpty() && ip.length() <= 45 && ip.matches("[0-9a-fA-F:.]+") ? ip : null;
    }
}
