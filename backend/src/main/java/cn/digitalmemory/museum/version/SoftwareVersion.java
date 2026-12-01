package cn.digitalmemory.museum.version;

import cn.digitalmemory.museum.content.*;
import jakarta.persistence.*;
import java.time.*;
import java.util.*;

@Entity
@Table(name = "software_versions")
public class SoftwareVersion {
    @Id private UUID id;
    @Column(name = "series_id", nullable = false) private UUID seriesId;
    @Column(name = "version_number", length = 100) private String versionNumber;
    @Column(name = "normalized_number", length = 200) private String normalizedNumber;
    @Column(nullable = false, length = 32) private String platform;
    @Column(name = "release_date") private LocalDate releaseDate;
    @Column(length = 5000) private String description;
    @Column(name = "created_by", nullable = false) private UUID createdBy;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private ContentStatus status = ContentStatus.PUBLISHED;
    @Column(name = "published_at")
    private Instant publishedAt;
    @Column(name = "published_normalized_number", length = 200)
    private String publishedNormalizedNumber;
    @Enumerated(EnumType.STRING)
    @Column(name = "number_status", nullable = false, length = 16)
    private NumberStatus numberStatus = NumberStatus.EXACT;
    @Column(name = "number_text", length = 100)
    private String numberText;
    @Enumerated(EnumType.STRING)
    @Column(name = "date_status", nullable = false, length = 16)
    private DateStatus dateStatus = DateStatus.EXACT;
    @Column(name = "release_date_text", length = 100)
    private String releaseDateText;
    @Enumerated(EnumType.STRING)
    @Column(name = "icon_choice", nullable = false, length = 16)
    private IconChoice iconChoice = IconChoice.INHERIT;
    @Column(name = "screenshots_omitted", nullable = false)
    private boolean screenshotsOmitted;

    protected SoftwareVersion() {}

    /** 兼容旧调用：直接创建已发布版本，等价于 V8 行为。 */
    public SoftwareVersion(UUID seriesId, String versionNumber, String platform, LocalDate releaseDate,
                           String description, UUID createdBy) {
        this(seriesId, versionNumber, platform, releaseDate, description, createdBy,
                ContentStatus.PUBLISHED, NumberStatus.EXACT, null,
                releaseDate == null ? DateStatus.UNKNOWN : DateStatus.EXACT, null,
                IconChoice.INHERIT, true);
    }

    public SoftwareVersion(UUID seriesId, String versionNumber, String platform, LocalDate releaseDate,
                           String description, UUID createdBy, ContentStatus status,
                           NumberStatus numberStatus, String numberText, DateStatus dateStatus,
                           String releaseDateText, IconChoice iconChoice, boolean screenshotsOmitted) {
        this.id = UUID.randomUUID();
        this.seriesId = seriesId;
        this.versionNumber = blankToNull(versionNumber);
        this.normalizedNumber = normalizeNumber(versionNumber);
        this.platform = platform;
        this.releaseDate = releaseDate;
        this.description = description;
        this.createdBy = createdBy;
        this.createdAt = Instant.now();
        this.updatedAt = createdAt;
        this.status = status == null ? ContentStatus.PUBLISHED : status;
        this.numberStatus = numberStatus == null ? NumberStatus.EXACT : numberStatus;
        this.numberText = blankToNull(numberText);
        this.dateStatus = dateStatus == null
                ? (releaseDate == null ? DateStatus.UNKNOWN : DateStatus.EXACT)
                : dateStatus;
        this.releaseDateText = blankToNull(releaseDateText);
        this.iconChoice = iconChoice == null ? IconChoice.INHERIT : iconChoice;
        this.screenshotsOmitted = screenshotsOmitted;
        if (this.status == ContentStatus.PUBLISHED) {
            this.publishedAt = createdAt;
            this.publishedNormalizedNumber = normalizedNumber;
        }
    }

    public UUID getId() { return id; }
    public UUID getSeriesId() { return seriesId; }
    public String getVersionNumber() { return versionNumber; }
    public String getNormalizedNumber() { return normalizedNumber; }
    public String getPlatform() { return platform; }
    public LocalDate getReleaseDate() { return releaseDate; }
    public String getDescription() { return description; }
    public UUID getCreatedBy() { return createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public ContentStatus getStatus() { return status; }
    public Instant getPublishedAt() { return publishedAt; }
    public String getPublishedNormalizedNumber() { return publishedNormalizedNumber; }
    public NumberStatus getNumberStatus() { return numberStatus; }
    public String getNumberText() { return numberText; }
    public DateStatus getDateStatus() { return dateStatus; }
    public String getReleaseDateText() { return releaseDateText; }
    public IconChoice getIconChoice() { return iconChoice; }
    public boolean isScreenshotsOmitted() { return screenshotsOmitted; }
    public boolean isDraft() { return status == ContentStatus.DRAFT; }

    /** 兼容旧调用：保留已有三态/图标/截图选择，只更新四个基础字段。 */
    public void update(String versionNumber, String platform, LocalDate releaseDate, String description) {
        update(versionNumber, platform, releaseDate, description, numberStatus, numberText, dateStatus,
                releaseDateText, iconChoice, screenshotsOmitted);
    }

    public void update(String versionNumber, String platform, LocalDate releaseDate, String description,
                       NumberStatus numberStatus, String numberText, DateStatus dateStatus,
                       String releaseDateText, IconChoice iconChoice, boolean screenshotsOmitted) {
        this.versionNumber = blankToNull(versionNumber);
        this.normalizedNumber = normalizeNumber(versionNumber);
        this.platform = platform;
        this.releaseDate = releaseDate;
        this.description = description;
        this.numberStatus = numberStatus == null ? NumberStatus.EXACT : numberStatus;
        this.numberText = blankToNull(numberText);
        this.dateStatus = dateStatus == null
                ? (releaseDate == null ? DateStatus.UNKNOWN : DateStatus.EXACT)
                : dateStatus;
        this.releaseDateText = blankToNull(releaseDateText);
        this.iconChoice = iconChoice == null ? IconChoice.INHERIT : iconChoice;
        this.screenshotsOmitted = screenshotsOmitted;
        if (status == ContentStatus.PUBLISHED) this.publishedNormalizedNumber = normalizedNumber;
    }

    /** 首次发布：状态、发布时间和发布唯一键一次性写入。 */
    public void publish(Instant now) {
        if (status == ContentStatus.PUBLISHED) return;
        status = ContentStatus.PUBLISHED;
        publishedAt = now;
        publishedNormalizedNumber = normalizedNumber;
        markUpdated();
    }

    public void markScreenshotsProvided() {
        screenshotsOmitted = false;
    }

    public void markUpdated() { updatedAt = Instant.now(); }
    public View view() {
        return view(0, 0, false);
    }
    public View view(long commentCount, long favoriteCount, boolean favoritedByMe) {
        return new View(id, seriesId, versionNumber, platform, releaseDate, description,
                commentCount, favoriteCount, favoritedByMe, createdBy, createdAt, updatedAt,
                status, publishedAt, numberStatus, numberText, dateStatus, releaseDateText,
                iconChoice, screenshotsOmitted);
    }
    public record View(UUID id, UUID seriesId, String versionNumber, String platform, LocalDate releaseDate,
                       String description, long commentCount, long favoriteCount, boolean favoritedByMe,
                       UUID createdBy, Instant createdAt, Instant updatedAt,
                       ContentStatus status, Instant publishedAt, NumberStatus numberStatus, String numberText,
                       DateStatus dateStatus, String releaseDateText, IconChoice iconChoice,
                       boolean screenshotsOmitted) {
        public boolean draft() { return status == ContentStatus.DRAFT; }
    }

    private static String normalizeNumber(String number) {
        return number == null || number.isBlank() ? null : number.strip().toLowerCase(Locale.ROOT);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
