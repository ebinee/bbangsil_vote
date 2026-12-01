package com.bbangsil.clubsignup.dto;

/** existing=true면 이미 등록된 학번. existingName/existingTermName은 existing일 때만 채워진다. */
public record MemberImportPreviewRow(
        int rowNumber, String studentId, String name, boolean existing, String existingName, String existingTermName) {
}
