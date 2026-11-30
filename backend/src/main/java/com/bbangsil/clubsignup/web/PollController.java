package com.bbangsil.clubsignup.web;

import com.bbangsil.clubsignup.dto.PollResponse;
import com.bbangsil.clubsignup.service.PollService;
import com.bbangsil.clubsignup.service.SessionService.SessionPrincipal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class PollController {

    private final PollService pollService;

    @GetMapping("/polls")
    public List<PollResponse> listPolls(
            @RequestAttribute(SessionInterceptor.PRINCIPAL_ATTRIBUTE) SessionPrincipal principal) {
        return pollService.listPublicPolls(principal.memberId());
    }
}
