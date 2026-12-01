package cn.digitalmemory.museum.draft;

import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.content.ContentStatus;
import cn.digitalmemory.museum.content.PublishValidator;
import cn.digitalmemory.museum.screenshot.ScreenshotRepository;
import cn.digitalmemory.museum.series.SeriesRepository;
import cn.digitalmemory.museum.series.SoftwareSeries;
import cn.digitalmemory.museum.version.SoftwareVersion;
import cn.digitalmemory.museum.version.VersionRepository;
import java.time.Instant;
import java.util.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class DraftService {
    private final SeriesRepository series;
    private final VersionRepository versions;
    private final ScreenshotRepository screenshots;

    public DraftService(SeriesRepository series, VersionRepository versions, ScreenshotRepository screenshots) {
        this.series = series;
        this.versions = versions;
        this.screenshots = screenshots;
    }

    public DraftListing list(UUID userId, String target, int page, int size) {
        if (page < 0 || size < 1 || size > 100)
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "page 须大于等于 0，size 须为 1～100");
        var targetType = parseTarget(target);
        return switch (targetType) {
            case ALL -> all(userId, page, size);
            case SERIES -> seriesPage(userId, page, size);
            case VERSION -> versionPage(userId, page, size);
        };
    }

    private DraftListing all(UUID userId, int page, int size) {
        var items = new ArrayList<DraftItem>();
        series.findByCreatedByAndStatusOrderByUpdatedAtDescIdDesc(userId, ContentStatus.DRAFT)
                .forEach(record -> items.add(seriesItem(record)));
        var drafts = versions.findByCreatedByAndStatusOrderByUpdatedAtDescIdDesc(userId, ContentStatus.DRAFT);
        var versionItems = versionItems(drafts);
        items.addAll(versionItems);
        items.sort(Comparator.comparing(DraftItem::updatedAt).reversed().thenComparing(DraftItem::id));
        var from = Math.min(page * size, items.size());
        var to = Math.min(from + size, items.size());
        var content = items.subList(from, to);
        var totalPages = size == 0 ? 0 : (int) Math.ceil((double) items.size() / size);
        return new DraftListing(List.copyOf(content), page, size, items.size(), totalPages);
    }

    private DraftListing seriesPage(UUID userId, int page, int size) {
        var result = series.findByCreatedByAndStatus(userId, ContentStatus.DRAFT,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("updatedAt"), Sort.Order.desc("id"))));
        var items = result.getContent().stream().map(this::seriesItem).toList();
        return new DraftListing(items, page, size, result.getTotalElements(), result.getTotalPages());
    }

    private DraftListing versionPage(UUID userId, int page, int size) {
        var result = versions.findByCreatedByAndStatus(userId, ContentStatus.DRAFT,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("updatedAt"), Sort.Order.desc("id"))));
        var items = versionItems(result.getContent());
        return new DraftListing(items, page, size, result.getTotalElements(), result.getTotalPages());
    }

    private DraftItem seriesItem(SoftwareSeries record) {
        var missing = PublishValidator.seriesMissing(record);
        return new DraftItem("SERIES", record.getId(), record.getName(), null, record.getCategory(),
                record.getUpdatedAt(), List.copyOf(missing.keySet()));
    }

    private List<DraftItem> versionItems(List<SoftwareVersion> drafts) {
        if (drafts.isEmpty()) return List.of();
        var seriesIds = drafts.stream().map(SoftwareVersion::getSeriesId).distinct().toList();
        var parents = new HashMap<UUID, SoftwareSeries>();
        series.findAllById(seriesIds).forEach(parent -> parents.put(parent.getId(), parent));
        var counts = new HashMap<UUID, Long>();
        var versionIds = drafts.stream().map(SoftwareVersion::getId).toList();
        for (var row : screenshots.countByVersionIdIn(versionIds)) {
            counts.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        return drafts.stream().map(record -> {
            var parent = parents.get(record.getSeriesId());
            var missing = parent == null
                    ? new LinkedHashMap<String, String>()
                    : PublishValidator.versionMissing(record, parent, counts.getOrDefault(record.getId(), 0L));
            var title = record.getVersionNumber() == null ? "未命名版本" : record.getVersionNumber();
            return new DraftItem("VERSION", record.getId(), title,
                    parent == null ? null : new SeriesBrief(parent.getId(), parent.getName()),
                    parent == null ? null : parent.getCategory(),
                    record.getUpdatedAt(), List.copyOf(missing.keySet()));
        }).toList();
    }

    private DraftTarget parseTarget(String target) {
        if (target == null || target.isBlank()) return DraftTarget.ALL;
        try {
            return DraftTarget.valueOf(target.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException invalid) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "target 只能是 ALL、SERIES 或 VERSION");
        }
    }

    public enum DraftTarget { ALL, SERIES, VERSION }
    public record SeriesBrief(UUID id, String name) {}
    public record DraftItem(String targetType, UUID id, String title, SeriesBrief series, String category,
                            Instant updatedAt, List<String> missingFields) {}
    public record DraftListing(List<DraftItem> items, int page, int size, long totalElements, int totalPages) {}
}
