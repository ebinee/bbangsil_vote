package com.bbangsil.clubsignup.dto;

import java.time.LocalDateTime;

/** IP별 로그인 실패 현황. blockedUntil이 null이면 아직 차단 전(최근 실패만 있음). */
public record LoginBlockResponse(String ip, int recentFailures, LocalDateTime blockedUntil) {
}
