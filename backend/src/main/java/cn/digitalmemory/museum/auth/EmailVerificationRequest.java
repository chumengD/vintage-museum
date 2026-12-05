package cn.digitalmemory.museum.auth;

public record EmailVerificationRequest(String email) {
    public EmailVerificationRequest {
        email = email == null ? null : email.strip();
    }

    @Override
    public String toString() {
        return "EmailVerificationRequest[email=<redacted>]";
    }
}
