package cn.digitalmemory.museum.comment;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "version_comments")
public class VersionComment {
    @Id private UUID id;

    @Column(name = "version_id", nullable = false)
    private UUID versionId;

    @Column(name = "parent_id")
    private UUID parentId;

    @Column(name = "author_id", nullable = false)
    private UUID authorId;

    @Column(nullable = false, length = 1000)
    private String content;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected VersionComment() {}

    public VersionComment(UUID versionId, UUID parentId, UUID authorId, String content) {
        this.id = UUID.randomUUID();
        this.versionId = versionId;
        this.parentId = parentId;
        this.authorId = authorId;
        this.content = content;
        this.createdAt = Instant.now();
        this.updatedAt = createdAt;
    }

    public UUID getId() { return id; }
    public UUID getVersionId() { return versionId; }
    public UUID getParentId() { return parentId; }
    public UUID getAuthorId() { return authorId; }
    public String getContent() { return content; }
    public Instant getCreatedAt() { return createdAt; }
}
