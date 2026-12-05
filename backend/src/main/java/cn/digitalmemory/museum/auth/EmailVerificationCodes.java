package cn.digitalmemory.museum.auth;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import cn.digitalmemory.museum.config.VerificationProperties;
import org.springframework.stereotype.Component;

@Component
public class EmailVerificationCodes {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final byte[] secret;

    public EmailVerificationCodes(VerificationProperties properties) {
        var configured = properties.codeSecret();
        String material = configured == null || configured.isBlank() ? UUID.randomUUID().toString() : configured;
        this.secret = material.getBytes(StandardCharsets.UTF_8);
    }

    public String generate() {
        return String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000));
    }

    public String hash(String code, String emailNormalized) {
        try {
            var mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            byte[] digest = mac.doFinal((emailNormalized + ":" + code).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("无法计算验证码哈希", exception);
        }
    }

    public boolean matches(String code, String emailNormalized, String expectedHash) {
        byte[] actual = hash(code, emailNormalized).getBytes(StandardCharsets.UTF_8);
        return MessageDigest.isEqual(actual, expectedHash.getBytes(StandardCharsets.UTF_8));
    }
}
