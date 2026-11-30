package com.bbangsil.clubsignup.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app.session")
@Getter
@Setter
public class SessionProperties {

    private String cookieName = "csid";
    private int ttlDays = 90;
    private int slideThresholdHours = 24;
    private boolean crossSite = false;
}
