package com.bbangsil.clubsignup.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app.session")
@Getter
@Setter
public class SessionProperties {

    private String cookieName = "csid";
    private int ttlDays = 90;
    private int slideThresholdHours = 24;
    // 프론트가 Next.js rewrites로 백엔드를 서버사이드 프록시하기 때문에 브라우저
    // 입장에선 쿠키가 항상 1st-party라 SameSite=Lax로 충분하다(과거엔 Vercel↔Railway
    // 직접 호출 + SameSite=None이었는데, iOS Safari 등의 third-party 쿠키 차단에
    // 걸려 모바일 로그인이 풀리는 문제가 있었다). 이 플래그는 이제 Secure 속성만
    // 켜고 끈다 — 로컬 http 개발 환경에서는 Secure 쿠키를 브라우저가 버리므로 false.
    private boolean secureCookie = false;
}
