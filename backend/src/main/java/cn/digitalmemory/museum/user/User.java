package cn.digitalmemory.museum.user;

import java.time.Instant;
import java.util.UUID;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "app_users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 32, unique = true)
    private String username;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(length = 254)
    private String email;

    @Column(name = "email_normalized", length = 254)
    private String emailNormalized;

    @Column(name = "email_verified_at")
    private Instant emailVerifiedAt;

    @Column(name = "display_name", length = 40)
    private String displayName;

    @Column(length = 200)
    private String bio;

    @Column(name = "avatar_storage_key", length = 100)
    private String avatarStorageKey;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 16)
    private Status status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected User() {}

    public User(String username, String passwordHash, String email) {
        this(username, passwordHash, email, null, null);
    }

    public User(String username, String passwordHash, String email, String emailNormalized, Instant emailVerifiedAt) {
        this.username = username;
        this.passwordHash = passwordHash;
        this.email = email;
        this.emailNormalized = emailNormalized;
        this.emailVerifiedAt = emailVerifiedAt;
        this.status = Status.ACTIVE;
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
        updatedAt = createdAt;
    }

    public UUID getId() { return id; }
    public String getUsername() { return username; }
    public String getPasswordHash() { return passwordHash; }
    public String getEmail() { return email; }
    public String getEmailNormalized() { return emailNormalized; }
    public Instant getEmailVerifiedAt() { return emailVerifiedAt; }
    public boolean isEmailVerified() { return emailVerifiedAt != null; }
    public String getDisplayName() { return displayName; }
    public String getBio() { return bio; }
    public String getAvatarStorageKey() { return avatarStorageKey; }
    public Status getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void updateProfile(String displayName, String bio) {
        this.displayName = displayName;
        this.bio = bio;
        this.updatedAt = Instant.now();
    }

    public void changeAvatar(String avatarStorageKey) {
        this.avatarStorageKey = avatarStorageKey;
        this.updatedAt = Instant.now();
    }

    public enum Status { ACTIVE, DISABLED }
}
