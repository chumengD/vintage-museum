package cn.digitalmemory.museum.series;

import cn.digitalmemory.museum.content.ContentStatus;
import jakarta.persistence.*;
import java.text.Normalizer;
import java.time.Instant;
import java.util.*;

@Entity
@Table(name = "software_series")
public class SoftwareSeries {
    @Id private UUID id;
    @Column(nullable = false, length = 100) private String name;
    @Column(name = "normalized_name", nullable = false, length = 200) private String normalizedName;
    @Column(length = 1000) private String description;
    @Column(length = 32) private String category;
    @Column(name = "icon_storage_key", length = 100) private String iconStorageKey;
    @Column(name = "created_by", nullable = false) private UUID createdBy;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private ContentStatus status = ContentStatus.PUBLISHED;
    @Column(name = "published_at")
    private Instant publishedAt;
    @Column(name = "published_normalized_name", length = 200)
    private String publishedNormalizedName;
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "software_series_platforms", joinColumns = @JoinColumn(name = "series_id"))
    @Column(name = "platform", nullable = false, length = 32)
    private Set<String> platforms = new HashSet<>();

    protected SoftwareSeries() {}

    public SoftwareSeries(String name, String description, String category, Set<String> platforms,
                          String iconStorageKey, UUID createdBy) {
        this(name, description, category, platforms, iconStorageKey, createdBy, ContentStatus.PUBLISHED);
    }

    public SoftwareSeries(String name, String description, String category, Set<String> platforms,
                          String iconStorageKey, UUID createdBy, ContentStatus status) {
        this.id = UUID.randomUUID();
        this.name = Objects.requireNonNull(name, "name");
        this.normalizedName = normalize(name);
        this.description = description;
        this.category = category;
        this.platforms = platforms == null ? new HashSet<>() : new HashSet<>(platforms);
        this.iconStorageKey = iconStorageKey;
        this.createdBy = createdBy;
        this.createdAt = Instant.now();
        this.updatedAt = createdAt;
        this.status = status == null ? ContentStatus.PUBLISHED : status;
        if (this.status == ContentStatus.PUBLISHED) {
            this.publishedAt = createdAt;
            this.publishedNormalizedName = normalizedName;
        }
    }

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getNormalizedName() { return normalizedName; }
    public String getDescription() { return description; }
    public String getCategory() { return category; }
    public Set<String> getPlatforms() { return Set.copyOf(platforms); }
    public UUID getCreatedBy() { return createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public ContentStatus getStatus() { return status; }
    public Instant getPublishedAt() { return publishedAt; }
    public String getPublishedNormalizedName() { return publishedNormalizedName; }
    public boolean isDraft() { return status == ContentStatus.DRAFT; }

    public void update(String name, String description, String category, Set<String> platforms) {
        this.name = name;
        this.normalizedName = normalize(name);
        this.description = description;
        this.category = category;
        this.platforms = platforms == null ? new HashSet<>() : new HashSet<>(platforms);
        if (status == ContentStatus.PUBLISHED) this.publishedNormalizedName = normalizedName;
    }

    /** 首次发布：状态、发布时间和发布唯一键一次性写入。 */
    public void publish(Instant now) {
        if (status == ContentStatus.PUBLISHED) return;
        status = ContentStatus.PUBLISHED;
        publishedAt = now;
        publishedNormalizedName = normalizedName;
        markUpdated();
    }

    public void markUpdated() { updatedAt = Instant.now(); }
    public String getIconStorageKey() { return iconStorageKey; }
    public View view() {
        return view(0, 0, false);
    }
    public View view(long versionCount, long favoriteCount, boolean favoritedByMe) {
        return new View(id, name, description, category, platforms.stream().sorted().toList(),
                iconStorageKey == null ? null : "/api/series/" + id + "/icon",
                versionCount, favoriteCount, favoritedByMe, createdBy, createdAt, updatedAt,
                status, publishedAt);
    }
    public record View(UUID id, String name, String description, String category, List<String> platforms,
                       String iconUrl, long versionCount, long favoriteCount, boolean favoritedByMe,
                       UUID createdBy, Instant createdAt, Instant updatedAt,
                       ContentStatus status, Instant publishedAt) {
        /** 便捷判断，JSON 输出不会包含该字段。 */
        public boolean draft() { return status == ContentStatus.DRAFT; }
    }

    /**
     * 系列名唯一性比较用的归一化：全角/半角等兼容字符统一为 NFKC 形式，
     * 去掉所有空白与零宽、方向控制等不可见格式字符后转小写。
     * 例如 “ＱＱ”“q q”“Q（含零宽空格）Q” 都会归一化为 “qq”。
     */
    static String normalize(String name) {
        var text = Normalizer.normalize(name, Normalizer.Form.NFKC);
        var normalized = new StringBuilder(text.length());
        text.codePoints()
                .filter(cp -> Character.getType(cp) != Character.FORMAT)
                .filter(cp -> !Character.isWhitespace(cp) && !Character.isSpaceChar(cp))
                .forEach(normalized::appendCodePoint);
        return normalized.toString().toLowerCase(Locale.ROOT);
    }
}
