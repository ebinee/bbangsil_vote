package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.dto.AdminMemberResponse;
import com.bbangsil.clubsignup.dto.BulkActionResult;
import com.bbangsil.clubsignup.dto.BulkMemberIdsRequest;
import com.bbangsil.clubsignup.dto.BulkMemberImportRequest;
import com.bbangsil.clubsignup.dto.BulkMemberUpdateRequest;
import com.bbangsil.clubsignup.dto.MemberImportPreviewRequest;
import com.bbangsil.clubsignup.dto.MemberImportPreviewResult;
import com.bbangsil.clubsignup.dto.MemberImportResult;
import com.bbangsil.clubsignup.dto.UpdateMemberRequest;
import com.bbangsil.clubsignup.service.MemberService;
import com.bbangsil.clubsignup.service.SessionService.SessionPrincipal;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/admin/members")
public class AdminMemberController {

    private final MemberService memberService;

    @GetMapping
    public List<AdminMemberResponse> listMembers() {
        return memberService.listMembers();
    }

    @PatchMapping("/{id}")
    public AdminMemberResponse updateMember(
            @RequestAttribute(SessionInterceptor.PRINCIPAL_ATTRIBUTE) SessionPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpdateMemberRequest request) {
        return memberService.updateMember(principal.memberId(), id, request);
    }

    @PostMapping("/{id}/reset-pin")
    public ResponseEntity<Void> resetPin(@PathVariable Long id) {
        memberService.resetPin(id);
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }

    @PostMapping("/bulk-update")
    public BulkActionResult bulkUpdate(
            @RequestAttribute(SessionInterceptor.PRINCIPAL_ATTRIBUTE) SessionPrincipal principal,
            @Valid @RequestBody BulkMemberUpdateRequest request) {
        return memberService.bulkUpdate(principal.memberId(), request);
    }

    @PostMapping("/bulk-reset-pin")
    public BulkActionResult bulkResetPin(@Valid @RequestBody BulkMemberIdsRequest request) {
        return memberService.bulkResetPin(request.memberIds());
    }

    @PostMapping("/bulk-delete")
    public BulkActionResult bulkDelete(
            @RequestAttribute(SessionInterceptor.PRINCIPAL_ATTRIBUTE) SessionPrincipal principal,
            @Valid @RequestBody BulkMemberIdsRequest request) {
        return memberService.bulkDelete(principal.memberId(), request.memberIds());
    }

    @PostMapping("/bulk-import")
    public MemberImportResult bulkImport(@Valid @RequestBody BulkMemberImportRequest request) {
        return memberService.bulkImport(request);
    }

    @PostMapping("/bulk-import/preview")
    public MemberImportPreviewResult previewBulkImport(@Valid @RequestBody MemberImportPreviewRequest request) {
        return memberService.previewImport(request.csv(), request.hasHeader());
    }
}
