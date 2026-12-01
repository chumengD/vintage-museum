package cn.digitalmemory.museum.profile;

import cn.digitalmemory.museum.comment.CommentRepository;
import cn.digitalmemory.museum.comment.VersionComment;
import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.content.ContentStatus;
import cn.digitalmemory.museum.revision.RevisionRepository;
import cn.digitalmemory.museum.revision.RevisionTargetType;
import cn.digitalmemory.museum.series.SeriesRepository;
import cn.digitalmemory.museum.series.SeriesService;
import cn.digitalmemory.museum.series.SoftwareSeries;
import cn.digitalmemory.museum.version.SoftwareVersion;
import cn.digitalmemory.museum.version.VersionRepository;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class ContributionService {
    private final ProfileService profiles;
    private final SeriesRepository series;
    private final VersionRepository versions;
    private final CommentRepository comments;
    private final RevisionRepository revisions;
    private final SeriesService seriesService;

    public ContributionService(ProfileService profiles, SeriesRepository series, VersionRepository versions,
                               CommentRepository comments, RevisionRepository revisions, SeriesService seriesService) {
        this.profiles = profiles;
        this.series = series;
        this.versions = versions;
        this.comments = comments;
        this.revisions = revisions;
        this.seriesService = seriesService;
    }

    public Listing publicContributions(UUID userId, String type, int page, int size, UUID viewerId) {
        profiles.requireActive(userId);
        return contributions(userId, type, page, size, viewerId, true);
    }

    public Listing myContributions(UUID userId, String type, int page, int size) {
        return contributions(userId, type, page, size, userId, false);
    }

    private Listing contributions(UUID userId, String type, int page, int size, UUID viewerId, boolean publicOnly) {
        validatePage(page, size);
        String kind = normalizeType(type, publicOnly);
        return switch (kind) {
            case "VERSION" -> versionContributions(userId, page, size, publicOnly);
            case "SERIES" -> seriesContributions(userId, page, size, viewerId, publicOnly);
            case "COMMENT" -> commentContributions(userId, page, size);
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "不支持的贡献类型");
        };
    }

    private Listing versionContributions(UUID userId, int page, int size, boolean publicOnly) {
        Map<UUID, Instant> edited = editorActions(userId, RevisionTargetType.VERSION);
        Map<UUID, SoftwareVersion> candidates = new LinkedHashMap<>();
        for (SoftwareVersion version : versions.findByCreatedBy(userId)) candidates.put(version.getId(), version);
        if (!edited.isEmpty()) {
            for (SoftwareVersion version : versions.findAllById(edited.keySet()))
                candidates.putIfAbsent(version.getId(), version);
        }
        Map<UUID, SoftwareSeries> parents = seriesByIds(candidates.values().stream()
                .map(SoftwareVersion::getSeriesId).collect(java.util.stream.Collectors.toSet()));
        List<Item> items = new ArrayList<>();
        for (SoftwareVersion version : candidates.values()) {
            boolean creator = userId.equals(version.getCreatedBy());
            Instant editedAt = edited.get(version.getId());
            if (!creator && editedAt == null) continue;
            SoftwareSeries parent = parents.get(version.getSeriesId());
            if (parent == null) continue;
            if (publicOnly && (version.getStatus() != ContentStatus.PUBLISHED
                    || parent.getStatus() != ContentStatus.PUBLISHED)) continue;
            Instant lastActionAt = latest(creator ? version.getCreatedAt() : null, editedAt);
            items.add(new VersionItem("VERSION",
                    new VersionBrief(version.getId(), version.getSeriesId(), version.getVersionNumber(),
                            version.getPlatform(), version.getStatus().name(), version.getUpdatedAt()),
                    brief(parent), creator ? "CREATOR" : "EDITOR", version.getStatus() == ContentStatus.DRAFT,
                    lastActionAt));
        }
        return page(items, page, size);
    }

    private Listing seriesContributions(UUID userId, int page, int size, UUID viewerId, boolean publicOnly) {
        Map<UUID, Instant> edited = editorActions(userId, RevisionTargetType.SERIES);
        Map<UUID, SoftwareSeries> candidates = new LinkedHashMap<>();
        for (SoftwareSeries record : series.findByCreatedBy(userId)) candidates.put(record.getId(), record);
        if (!edited.isEmpty()) {
            for (SoftwareSeries record : series.findAllById(edited.keySet()))
                candidates.putIfAbsent(record.getId(), record);
        }
        List<SoftwareSeries> ordered = new ArrayList<>(candidates.values());
        Map<UUID, SoftwareSeries.View> views = new HashMap<>();
        for (SoftwareSeries.View view : seriesService.views(ordered, viewerId)) views.put(view.id(), view);
        List<Item> items = new ArrayList<>();
        for (SoftwareSeries record : ordered) {
            boolean creator = userId.equals(record.getCreatedBy());
            Instant editedAt = edited.get(record.getId());
            if (!creator && editedAt == null) continue;
            if (publicOnly && record.getStatus() != ContentStatus.PUBLISHED) continue;
            SoftwareSeries.View view = views.get(record.getId());
            if (view == null) continue;
            items.add(new SeriesItem("SERIES", view, creator ? "CREATOR" : "EDITOR",
                    record.getStatus() == ContentStatus.DRAFT,
                    latest(creator ? record.getCreatedAt() : null, editedAt)));
        }
        return page(items, page, size);
    }

    private Listing commentContributions(UUID userId, int page, int size) {
        var result = comments.findByAuthorId(userId, PageRequest.of(page, size,
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
        List<VersionComment> records = result.getContent();
        Map<UUID, SoftwareVersion> versionById = new HashMap<>();
        if (!records.isEmpty())
            for (SoftwareVersion version : versions.findAllById(records.stream()
                    .map(VersionComment::getVersionId).collect(java.util.stream.Collectors.toSet())))
                versionById.put(version.getId(), version);
        Map<UUID, SoftwareSeries> parentById = seriesByIds(versionById.values().stream()
                .map(SoftwareVersion::getSeriesId).collect(java.util.stream.Collectors.toSet()));
        List<Item> items = new ArrayList<>();
        for (VersionComment comment : records) {
            SoftwareVersion version = versionById.get(comment.getVersionId());
            if (version == null) continue;
            SoftwareSeries parent = parentById.get(version.getSeriesId());
            if (parent == null) continue;
            if (version.getStatus() != ContentStatus.PUBLISHED
                    || parent.getStatus() != ContentStatus.PUBLISHED) continue;
            items.add(new CommentItem("COMMENT",
                    new CommentBrief(comment.getId(), comment.getVersionId(), comment.getContent(),
                            comment.getCreatedAt()),
                    new VersionBrief(version.getId(), version.getSeriesId(), version.getVersionNumber(),
                            version.getPlatform(), version.getStatus().name(), version.getUpdatedAt()),
                    brief(parent), "CREATOR", comment.getCreatedAt()));
        }
        return new Listing(items, page, size, result.getTotalElements(), result.getTotalPages());
    }

    private Listing page(List<Item> items, int page, int size) {
        items.sort(Comparator.comparing(Item::lastActionAt).reversed()
                .thenComparing(ContributionService::createdAt, Comparator.reverseOrder())
                .thenComparing(item -> itemId(item).toString()));
        long total = items.size();
        int totalPages = (int) ((total + size - 1) / size);
        long from = Math.min((long) page * size, total);
        long to = Math.min(from + size, total);
        return new Listing(new ArrayList<>(items.subList((int) from, (int) to)), page, size, total, totalPages);
    }

    private Map<UUID, SoftwareSeries> seriesByIds(Set<UUID> ids) {
        if (ids.isEmpty()) return Map.of();
        Map<UUID, SoftwareSeries> result = new HashMap<>();
        for (SoftwareSeries record : series.findAllById(ids)) result.put(record.getId(), record);
        return result;
    }

    private Map<UUID, Instant> editorActions(UUID editorId, RevisionTargetType targetType) {
        Map<UUID, Instant> result = new HashMap<>();
        for (Object[] row : revisions.findEditorTargetActions(editorId, targetType))
            result.put((UUID) row[0], toInstant(row[1]));
        return result;
    }

    private static Instant toInstant(Object value) {
        if (value instanceof Instant instant) return instant;
        if (value instanceof Timestamp timestamp) return timestamp.toInstant();
        if (value instanceof OffsetDateTime offset) return offset.toInstant();
        throw new IllegalStateException("Unsupported timestamp type: " + value.getClass());
    }

    private static Instant latest(Instant first, Instant second) {
        if (first == null) return second;
        if (second == null) return first;
        return first.isAfter(second) ? first : second;
    }

    private static UUID itemId(Item item) {
        if (item instanceof VersionItem version) return version.version().id();
        if (item instanceof SeriesItem series) return series.series().id();
        return ((CommentItem) item).comment().id();
    }

    private static Instant createdAt(Item item) {
        if (item instanceof VersionItem version) return version.version().updatedAt();
        if (item instanceof SeriesItem series) return series.series().createdAt();
        return ((CommentItem) item).comment().createdAt();
    }

    private static String normalizeType(String type, boolean allowComment) {
        String normalized = type == null ? "VERSION" : type.trim().toUpperCase(Locale.ROOT);
        Set<String> allowed = allowComment ? Set.of("VERSION", "SERIES", "COMMENT") : Set.of("VERSION", "SERIES");
        if (!allowed.contains(normalized))
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
                    allowComment ? "type 须为 VERSION、SERIES 或 COMMENT" : "type 须为 VERSION 或 SERIES");
        return normalized;
    }

    private static void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 100)
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "page 须大于等于 0，size 须为 1～100");
    }

    private static SeriesBrief brief(SoftwareSeries record) {
        return new SeriesBrief(record.getId(), record.getName(), record.getCategory(),
                record.getIconStorageKey() == null ? null : "/api/series/" + record.getId() + "/icon");
    }

    public sealed interface Item permits VersionItem, SeriesItem, CommentItem {
        String type();
        Instant lastActionAt();
    }

    public record VersionItem(String type, VersionBrief version, SeriesBrief series, String role, boolean draft,
                              Instant lastActionAt) implements Item {}

    public record SeriesItem(String type, SoftwareSeries.View series, String role, boolean draft,
                             Instant lastActionAt) implements Item {}

    public record CommentItem(String type, CommentBrief comment, VersionBrief version, SeriesBrief series,
                              String role, Instant lastActionAt) implements Item {}

    public record SeriesBrief(UUID id, String name, String category, String iconUrl) {}

    public record VersionBrief(UUID id, UUID seriesId, String versionNumber, String platform, String status,
                               Instant updatedAt) {}

    public record CommentBrief(UUID id, UUID versionId, String content, Instant createdAt) {}

    public record Listing(List<Item> items, int page, int size, long totalElements, int totalPages) {}
}
