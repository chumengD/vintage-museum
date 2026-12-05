package cn.digitalmemory.museum.config;

import java.time.Duration;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties("museum.verification")
public record VerificationProperties(@NotNull Duration codeTtl, @NotNull Duration resendInterval,
                                     @Min(1) int maxAttempts, @Min(1) int requestsPerMinute,
                                     @Min(1) int maxTrackedClients, String codeSecret) {
    public VerificationProperties {
        if (codeTtl != null && (codeTtl.isNegative() || codeTtl.isZero())) {
            throw new IllegalArgumentException("验证码有效期必须为正数");
        }
        if (resendInterval != null && resendInterval.isNegative()) {
            throw new IllegalArgumentException("验证码重发间隔不能为负数");
        }
    }
}
