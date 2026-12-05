package cn.digitalmemory.museum.auth;

import java.time.Duration;

public interface VerificationMailer {
    void sendRegistrationCode(String email, String code, Duration ttl);
}
