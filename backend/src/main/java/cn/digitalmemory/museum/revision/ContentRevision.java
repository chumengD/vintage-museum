package cn.digitalmemory.museum.revision;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "content_revisions")
public class ContentRevision {
    @Id private UUID id;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "target_type", nullable = false, length = 16)
    private RevisionTargetType targetType;

    @Column(name = "target_id", nullable = false)
    private UUID targetId;

    @Column(name = "revision_no", nullable = false)
    private int revisionNo;

    @Column(name = "editor_id", nullable = false)
    private UUID editorId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String changes;

    @Column(length = 200)
    private String note;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ContentRevision() {}

    public ContentRevision(RevisionTargetType targetType, UUID targetId, int revisionNo,
                           UUID editorId, String changes, String note) {
        this.id = UUID.randomUUID();
        this.targetType = targetType;
        this.targetId = targetId;
        this.revisionNo = revisionNo;
        this.editorId = editorId;
        this.changes = changes;
        this.note = note;
        this.createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public RevisionTargetType getTargetType() { return targetType; }
    public UUID getTargetId() { return targetId; }
    public int getRevisionNo() { return revisionNo; }
    public UUID getEditorId() { return editorId; }
    public String getChanges() { return changes; }
    public String getNote() { return note; }
    public Instant getCreatedAt() { return createdAt; }
}
