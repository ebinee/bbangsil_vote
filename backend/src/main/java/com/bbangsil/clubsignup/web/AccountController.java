package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.dto.ChangeNameRequest;
import com.bbangsil.clubsignup.dto.ChangePinRequest;
import com.bbangsil.clubsignup.dto.MeResponse;
import com.bbangsil.clubsignup.service.AccountService;
import com.bbangsil.clubsignup.service.SessionService.SessionPrincipal;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 로그인한 본인의 계정 설정. memberId는 항상 세션에서 가져온다. */
@RestController
@RequiredArgsConstructor
@RequestMapping("/account")
public class AccountController {

    private final AccountService accountService;

    @PatchMapping("/name")
    public MeResponse changeName(
            @RequestAttribute(SessionInterceptor.PRINCIPAL_ATTRIBUTE) SessionPrincipal principal,
            @Valid @RequestBody ChangeNameRequest request) {
        return accountService.changeName(principal.memberId(), request.name());
    }

    @PatchMapping("/pin")
    public ResponseEntity<Void> changePin(
            @RequestAttribute(SessionInterceptor.PRINCIPAL_ATTRIBUTE) SessionPrincipal principal,
            @CookieValue(name = "${app.session.cookie-name:csid}") String rawToken,
            @Valid @RequestBody ChangePinRequest request) {
        accountService.changePin(principal.memberId(), rawToken, request.currentPin(), request.newPin());
        return ResponseEntity.noContent().build();
    }
}
