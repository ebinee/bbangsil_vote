package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.dto.BulkMemberImportRequest;
import com.bbangsil.clubsignup.dto.MemberImportResult;
import com.bbangsil.clubsignup.service.MemberService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/admin/members")
public class AdminMemberController {

    private final MemberService memberService;

    @PostMapping("/bulk-import")
    public MemberImportResult bulkImport(@Valid @RequestBody BulkMemberImportRequest request) {
        return memberService.bulkImport(request);
    }
}
