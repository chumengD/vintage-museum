package cn.digitalmemory.museum.auth;

import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** 未配置 SMTP 时的开发实现：验证码只写后端日志，方便本机联调。 */
public class LoggingVerificationMailer implements VerificationMailer {
    private static final Logger log = LoggerFactory.getLogger(LoggingVerificationMailer.class);

    @Override
    public void sendRegistrationCode(String email, String code, Duration ttl) {
        log.warn("Museum mail is disabled; registration code for {} is {} (valid for {} seconds)",
                email, code, ttl.toSeconds());
    }
}
