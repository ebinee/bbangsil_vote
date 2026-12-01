package com.bbangsil.clubsignup.dto;

import java.util.List;

public record MemberImportResult(
        int totalRows, int created, int skipped, int reassigned, List<MemberImportRowResult> rows) {
}
