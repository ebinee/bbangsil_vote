package com.bbangsil.clubsignup.service;

import org.springframework.stereotype.Component;

/**
 * 초기 PIN 규칙: 학번의 숫자만 뽑아 뒤 4자리. 회원 일괄 등록과 관리자 PIN 초기화가 이 값을 쓴다.
 * 학번은 사실상 공개 정보라 이 PIN은 "아는 사람은 다 아는" 값이다 — 그래서 이 PIN으로 로그인하면
 * PIN 변경을 강제하고(AuthService), 새 PIN으로도 쓸 수 없게 막는다(AccountService).
 */
@Component
public class DefaultPinPolicy {

    public static final int PIN_LENGTH = 4;

    public String defaultPinFor(String studentId) {
        String digits = studentId.replaceAll("\\D", "");
        if (digits.length() < PIN_LENGTH) {
            throw new IllegalArgumentException("PIN을 만들 숫자(학번)가 부족합니다: " + studentId);
        }
        return digits.substring(digits.length() - PIN_LENGTH);
    }

    public boolean isDefaultPin(String studentId, String rawPin) {
        String digits = studentId.replaceAll("\\D", "");
        return digits.length() >= PIN_LENGTH && digits.substring(digits.length() - PIN_LENGTH).equals(rawPin);
    }
}
