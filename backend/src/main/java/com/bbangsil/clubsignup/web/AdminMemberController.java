package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.dto.AdminMemberResponse;
import com.bbangsil.clubsignup.dto.BulkMemberImportRequest;
import com.bbangsil.clubsignup.dto.MemberImportResult;
import com.bbangsil.clubsignup.dto.UpdateMemberRequest;
import com.bbangsil.clubsignup.service.MemberService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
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
    public AdminMemberResponse updateMember(@PathVariable Long id, @RequestBody UpdateMemberRequest request) {
        return memberService.updateMember(id, request);
    }

    @PostMapping("/{id}/reset-pin")
    public ResponseEntity<Void> resetPin(@PathVariable Long id) {
        memberService.resetPin(id);
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }

    @PostMapping("/bulk-import")
    public MemberImportResult bulkImport(@Valid @RequestBody BulkMemberImportRequest request) {
        return memberService.bulkImport(request);
    }
}
