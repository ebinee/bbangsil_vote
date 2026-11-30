package com.bbangsil.clubsignup.service;

import com.bbangsil.clubsignup.domain.audit.AuditLog;
import com.bbangsil.clubsignup.domain.audit.AuditLogRepository;
import com.bbangsil.clubsignup.domain.term.Term;
import com.bbangsil.clubsignup.domain.term.TermRepository;
import com.bbangsil.clubsignup.dto.CreateTermRequest;
import com.bbangsil.clubsignup.dto.TermResponse;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class TermService {

    private final TermRepository termRepository;
    private final AuditLogRepository auditLogRepository;

    @Transactional
    public TermResponse createTerm(CreateTermRequest request) {
        Term term = termRepository.save(new Term(request.name(), request.startDate(), request.endDate()));
        auditLogRepository.save(AuditLog.of(null, "TERM_CREATED", "term:" + term.getName()));
        return toResponse(term);
    }

    @Transactional(readOnly = true)
    public List<TermResponse> listTerms() {
        return termRepository.findAll().stream().map(this::toResponse).toList();
    }

    private TermResponse toResponse(Term term) {
        return new TermResponse(term.getId(), term.getName(), term.getStartDate(), term.getEndDate());
    }
}
