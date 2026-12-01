package com.bbangsil.clubsignup.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

class ClientIpResolverTest {

    private static MockHttpServletRequest request(String xff) {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.setRemoteAddr("10.0.0.1");
        if (xff != null) {
            req.addHeader("X-Forwarded-For", xff);
        }
        return req;
    }

    @Test
    void trustsClientIpHeaderOnlyWithCorrectSecret() {
        ClientIpResolver resolver = new ClientIpResolver("s3cret");
        MockHttpServletRequest req = request("1.2.3.4, 76.76.21.9");
        req.addHeader("X-Proxy-Secret", "s3cret");
        req.addHeader("X-Client-IP", "203.0.113.7");

        assertThat(resolver.resolve(req)).isEqualTo("203.0.113.7");
    }

    @Test
    void ignoresClientIpHeaderWithWrongOrMissingSecret() {
        ClientIpResolver resolver = new ClientIpResolver("s3cret");

        MockHttpServletRequest wrong = request("1.2.3.4, 76.76.21.9");
        wrong.addHeader("X-Proxy-Secret", "guess");
        wrong.addHeader("X-Client-IP", "203.0.113.7");
        assertThat(resolver.resolve(wrong)).isEqualTo("76.76.21.9");

        MockHttpServletRequest missing = request("76.76.21.9");
        missing.addHeader("X-Client-IP", "203.0.113.7");
        assertThat(resolver.resolve(missing)).isEqualTo("76.76.21.9");
    }

    @Test
    void ignoresClientIpHeaderWhenSecretNotConfigured() {
        ClientIpResolver resolver = new ClientIpResolver("");
        MockHttpServletRequest req = request("76.76.21.9");
        req.addHeader("X-Proxy-Secret", "");
        req.addHeader("X-Client-IP", "203.0.113.7");

        assertThat(resolver.resolve(req)).isEqualTo("76.76.21.9");
    }

    @Test
    void rejectsMalformedClientIp() {
        ClientIpResolver resolver = new ClientIpResolver("s3cret");
        MockHttpServletRequest req = request("76.76.21.9");
        req.addHeader("X-Proxy-Secret", "s3cret");
        req.addHeader("X-Client-IP", "evil\nvalue");

        assertThat(resolver.resolve(req)).isEqualTo("76.76.21.9");
    }

    @Test
    void fallsBackToRemoteAddr() {
        assertThat(new ClientIpResolver("").resolve(request(null))).isEqualTo("10.0.0.1");
    }
}
