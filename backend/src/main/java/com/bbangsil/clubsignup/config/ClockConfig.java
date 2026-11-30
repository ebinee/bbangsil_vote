package com.bbangsil.clubsignup.config;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ClockConfig {

    // 서버 OS/컨테이너 시간대에 의존하지 않도록 명시적으로 한국 시간대로 고정한다.
    // (Railway 등 배포 환경의 컨테이너는 보통 UTC가 기본값이라, systemDefaultZone()을 쓰면
    // opensAt/closesAt 같은 한국 기준 입력값과 서버의 "지금" 판정이 어긋난다.)
    @Bean
    public Clock clock() {
        return Clock.system(ZoneId.of("Asia/Seoul"));
    }
}
