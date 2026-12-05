package cn.digitalmemory.museum.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.config.MuseumMailProperties;
import cn.digitalmemory.museum.config.VerificationProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class EmailVerificationService {
    private static final Logger log = LoggerFactory.getLogger(EmailVerificationService.class);

    private final EmailVerificationCodeRepository codes;
    private final EmailVerificationCodes generator;
    private final VerificationProperties properties;
    private final MuseumMailProperties mail;
    private final VerificationMailer mailer;
    private final TransactionTemplate transactions;
    private final TransactionTemplate attemptTransactions;
    private final Clock clock;

    public EmailVerificationService(EmailVerificationCodeRepository codes, EmailVerificationCodes generator,
                                    VerificationProperties properties, MuseumMailProperties mail,
                                    VerificationMailer mailer, PlatformTransactionManager transactionManager,
                                    Clock clock) {
        this.codes = codes;
        this.generator = generator;
        this.properties = properties;
        this.mail = mail;
        this.mailer = mailer;
        this.transactions = new TransactionTemplate(transactionManager);
        this.attemptTransactions = new TransactionTemplate(transactionManager);
        this.attemptTransactions.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.clock = clock;
    }

    public RequestResult request(EmailVerificationRequest request) {
        var fields = new LinkedHashMap<String, String>();
        String email = EmailAddress.require(request.email(), "email", fields);
        if (!fields.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "请检查输入字段", fields);
        }

        Instant now = clock.instant();
        Duration ttl = properties.codeTtl();
        var latest = codes.findFirstByEmailNormalizedAndPurposeOrderByCreatedAtDesc(
                email, EmailVerificationCode.Purpose.REGISTER).orElse(null);
        if (latest != null) {
            Instant nextAllowed = latest.getCreatedAt().plus(properties.resendInterval());
            if (nextAllowed.isAfter(now)) {
                long retryAfter = Math.max(1, Duration.between(now, nextAllowed).toSeconds());
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "EMAIL_CODE_RATE_LIMITED",
                        "验证码发送过于频繁，请稍后重试", Map.of(),
                        Map.of("retryAfterSeconds", retryAfter));
            }
        }

        String code = generator.generate();
        String codeHash = generator.hash(code, email);
        transactions.executeWithoutResult(status -> {
            codes.deleteExpiredBefore(now.minus(Duration.ofDays(1)));
            codes.invalidateActive(email, EmailVerificationCode.Purpose.REGISTER, now);
            codes.saveAndFlush(new EmailVerificationCode(
                    email, EmailVerificationCode.Purpose.REGISTER, codeHash, now, now.plus(ttl)));
        });

        // 发信失败不回滚验证码，也不向调用方暴露邮箱是否存在或 SMTP 细节。
        try {
            mailer.sendRegistrationCode(email, code, ttl);
        } catch (RuntimeException exception) {
            log.warn("Failed to send registration code to {} ({}): {}",
                    email, exception.getClass().getSimpleName(), exception.getMessage());
        }

        boolean echoCode = !mail.enabled() && mail.devEchoCode();
        return new RequestResult((int) ttl.toSeconds(), (int) properties.resendInterval().toSeconds(),
                echoCode ? code : null);
    }

    public VerifiedCode verify(String emailRaw, String codeRaw) {
        var fields = new LinkedHashMap<String, String>();
        String email = EmailAddress.require(emailRaw, "email", fields);
        String code = codeRaw == null ? null : codeRaw.strip();
        if (code == null || !code.matches("\\d{6}")) {
            fields.put("code", "验证码必须为 6 位数字");
        }
        if (!fields.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "请检查输入字段", fields);
        }

        var record = codes.findFirstByEmailNormalizedAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
                        email, EmailVerificationCode.Purpose.REGISTER)
                .orElseThrow(this::invalidCode);
        Instant now = clock.instant();
        if (record.isExpired(now) || record.getAttempts() >= properties.maxAttempts()) {
            throw invalidCode();
        }
        if (!generator.matches(code, email, record.getCodeHash())) {
            recordFailure(record.getId());
            throw invalidCode();
        }
        return new VerifiedCode(record.getId());
    }

    /** 在注册事务内消费验证码；条件更新确保并发注册只有一个成功。 */
    public void consume(UUID id, Instant now) {
        if (codes.consume(id, now) != 1) {
            throw invalidCode();
        }
    }

    private void recordFailure(UUID id) {
        try {
            attemptTransactions.executeWithoutResult(status -> {
                codes.incrementAttempts(id);
                var current = codes.findById(id).orElse(null);
                if (current != null && current.getAttempts() >= properties.maxAttempts()) {
                    codes.consume(id, clock.instant());
                }
            });
        } catch (RuntimeException exception) {
            log.warn("Failed to record verification code attempt for {}: {}", id, exception.getMessage());
        }
    }

    private ApiException invalidCode() {
        return new ApiException(HttpStatus.BAD_REQUEST, "VERIFICATION_CODE_INVALID",
                "验证码无效或已过期，请重新获取", Map.of());
    }

    public record RequestResult(int expiresInSeconds, int resendAfterSeconds, String devCode) {}

    public record VerifiedCode(UUID id) {}
}
