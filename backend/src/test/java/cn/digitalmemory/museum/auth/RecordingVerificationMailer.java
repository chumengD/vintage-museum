package cn.digitalmemory.museum.auth;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** 测试用邮件端口：不连 SMTP，直接记住每个邮箱最新的验证码。 */
public class RecordingVerificationMailer implements VerificationMailer {
    private final Map<String, String> codes = new ConcurrentHashMap<>();

    @Override
    public void sendRegistrationCode(String email, String code, Duration ttl) {
        codes.put(EmailAddress.normalize(email), code);
    }

    public String codeFor(String email) {
        return codes.get(EmailAddress.normalize(email));
    }

    public void clear() {
        codes.clear();
    }
}
