package com.bbangsil.clubsignup.dto;

import java.util.List;

public record MemberImportPreviewResult(int totalRows, List<MemberImportPreviewRow> rows) {
}
