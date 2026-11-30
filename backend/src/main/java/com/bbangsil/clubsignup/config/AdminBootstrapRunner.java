package com.bbangsil.clubsignup.config;

import com.bbangsil.clubsignup.service.AdminBootstrapService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * BOOTSTRAP_ADMIN_STUDENT_ID 환경변수가 있을 때만 서버 시작 시 최초 관리자를 만든다.
 * 필요한 환경변수: BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_STUDENT_ID, BOOTSTRAP_ADMIN_PIN
 */
@Component
@RequiredArgsConstructor
public class AdminBootstrapRunner implements ApplicationRunner {

    private final AdminBootstrapService adminBootstrapService;

    @Value("${app.bootstrap-admin.name:관리자}")
    private String name;

    @Value("${app.bootstrap-admin.student-id:}")
    private String studentId;

    @Value("${app.bootstrap-admin.pin:}")
    private String pin;

    @Override
    public void run(ApplicationArguments args) {
        if (studentId == null || studentId.isBlank()) {
            return;
        }
        adminBootstrapService.bootstrap(name, studentId.trim(), pin == null ? null : pin.trim());
    }
}
