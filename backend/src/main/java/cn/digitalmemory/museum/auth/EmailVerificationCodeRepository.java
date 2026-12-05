package cn.digitalmemory.museum.auth;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmailVerificationCodeRepository extends JpaRepository<EmailVerificationCode, UUID> {
    Optional<EmailVerificationCode> findFirstByEmailNormalizedAndPurposeOrderByCreatedAtDesc(
            String emailNormalized, EmailVerificationCode.Purpose purpose);

    Optional<EmailVerificationCode> findFirstByEmailNormalizedAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
            String emailNormalized, EmailVerificationCode.Purpose purpose);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update EmailVerificationCode c set c.consumedAt = :now "
            + "where c.emailNormalized = :email and c.purpose = :purpose and c.consumedAt is null")
    int invalidateActive(@Param("email") String email, @Param("purpose") EmailVerificationCode.Purpose purpose,
                         @Param("now") Instant now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update EmailVerificationCode c set c.consumedAt = :now "
            + "where c.id = :id and c.consumedAt is null and c.expiresAt > :now")
    int consume(@Param("id") UUID id, @Param("now") Instant now);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update EmailVerificationCode c set c.attempts = c.attempts + 1 where c.id = :id")
    int incrementAttempts(@Param("id") UUID id);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from EmailVerificationCode c where c.expiresAt < :cutoff")
    int deleteExpiredBefore(@Param("cutoff") Instant cutoff);
}
