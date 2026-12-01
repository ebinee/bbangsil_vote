package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.dto.LoginBlockResponse;
import com.bbangsil.clubsignup.service.LoginThrottleService;
import com.bbangsil.clubsignup.service.SessionService.SessionPrincipal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/admin/login-blocks")
public class AdminLoginBlockController {

    private final LoginThrottleService loginThrottleService;

    @GetMapping
    public List<LoginBlockResponse> list() {
        return loginThrottleService.list();
    }

    // IPv6에는 ':'가 들어가서 경로 변수 대신 쿼리 파라미터로 받는다.
    @DeleteMapping
    public ResponseEntity<Void> unblock(
            @RequestAttribute(SessionInterceptor.PRINCIPAL_ATTRIBUTE) SessionPrincipal principal,
            @RequestParam String ip) {
        return loginThrottleService.unblock(ip, principal.memberId())
                ? ResponseEntity.noContent().build()
                : ResponseEntity.notFound().build();
    }
}
