package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.dto.CreateTermRequest;
import com.bbangsil.clubsignup.dto.TermResponse;
import com.bbangsil.clubsignup.service.TermService;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/admin/terms")
public class AdminTermController {

    private final TermService termService;

    @GetMapping
    public List<TermResponse> listTerms() {
        return termService.listTerms();
    }

    @PostMapping
    public ResponseEntity<TermResponse> createTerm(@Valid @RequestBody CreateTermRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(termService.createTerm(request));
    }
}
