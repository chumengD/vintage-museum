package cn.digitalmemory.museum.version;

import cn.digitalmemory.museum.comment.CommentRepository;
import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.favorite.Favorite.TargetType;
import cn.digitalmemory.museum.favorite.FavoriteCounts;
import cn.digitalmemory.museum.favorite.FavoriteRepository;
import cn.digitalmemory.museum.revision.RevisionService;
import cn.digitalmemory.museum.revision.RevisionService.Change;
import cn.digitalmemory.museum.revision.RevisionTargetType;
import cn.digitalmemory.museum.screenshot.ScreenshotRepository;
import cn.digitalmemory.museum.screenshot.ScreenshotStorage;
import cn.digitalmemory.museum.series.SeriesService;
import java.io.IOException;
import java.time.*;
import java.time.format.DateTimeParseException;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class VersionService {
    private static final Logger log = LoggerFactory.getLogger(VersionService.class);
    private static final Set<String> PLATFORMS = Set.of("WINDOWS", "ANDROID", "IOS", "MACOS", "LINUX", "OTHER");
    private static final Set<String> PATCH_FIELDS = Set.of(
            "versionNumber", "platform", "releaseDate", "description", "note", "expectedUpdatedAt");

    private final VersionRepository versions;
    private final SeriesService series;
    private final TransactionTemplate transactions;
    private final CommentRepository comments;
    private final FavoriteCounts favoriteCounts;
    private final FavoriteRepository favorites;
    private final ScreenshotRepository screenshots;
    private final ScreenshotStorage storage;
    private final RevisionService revisions;

    public VersionService(VersionRepository versions, SeriesService series, TransactionTemplate transactions,
                          CommentRepository comments, FavoriteCounts favoriteCounts,
                          FavoriteRepository favorites, ScreenshotRepository screenshots,
                          ScreenshotStorage storage, RevisionService revisions) {
        this.versions = versions;
        this.series = series;
        this.transactions = transactions;
        this.comments = comments;
        this.favoriteCounts = favoriteCounts;
        this.favorites = favorites;
        this.screenshots = screenshots;
        this.storage = storage;
        this.revisions = revisions;
    }

    public SoftwareVersion.View create(UUID seriesId, CreateRequest request, UUID userId) {
        var parent = series.find(seriesId).view();
        var errors = new LinkedHashMap<String, String>();
        String number = request.versionNumber() == null ? "" : request.versionNumber().strip();
        if (number.isEmpty() || number.length() > 100) errors.put("versionNumber", "版本号须为 1～100 字符");
        if (request.platform() == null || !parent.platforms().contains(request.platform()))
            errors.put("platform", "请选择所属系列支持的平台");
        String description = request.description() == null ? null : request.description().strip();
        if (description != null && description.length() > 5000) errors.put("description", "版本说明最多 5000 字符");
        LocalDate releaseDate = null;
        if (request.releaseDate() != null) {
            try {
                if (!request.releaseDate().matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))
                    throw new DateTimeParseException("format", "", 0);
                releaseDate = LocalDate.parse(request.releaseDate());
                if (releaseDate.getYear() < 1) throw new DateTimeParseException("year", "", 0);
            } catch (DateTimeParseException e) {
                errors.put("releaseDate", "发布日期须为真实日期 YYYY-MM-DD，未知时省略或传 null");
            }
        }
        if (!errors.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "请检查输入字段", errors);
        var record = new SoftwareVersion(seriesId, number, request.platform(), releaseDate,
                description == null || description.isEmpty() ? null : description, userId);
        var changes = new ArrayList<Change>();
        changes.add(new Change("versionNumber", null, number));
        changes.add(new Change("platform", null, platformLabel(request.platform())));
        if (releaseDate != null) changes.add(new Change("releaseDate", null, releaseDate.toString()));
        if (record.getDescription() != null) changes.add(new Change("description", null, record.getDescription()));
        try {
            return transactions.execute(status -> {
                var managedParent = series.find(seriesId);
                var saved = versions.saveAndFlush(record);
                managedParent.markUpdated();
                revisions.record(RevisionTargetType.VERSION, saved.getId(), userId, changes, "创建");
                return saved.view();
            });
        } catch (DataIntegrityViolationException e) {
            if (versions.existsBySeriesIdAndPlatformAndNormalizedNumber(seriesId, request.platform(), number.toLowerCase(Locale.ROOT)))
                throw new ApiException(HttpStatus.CONFLICT, "VERSION_ALREADY_EXISTS", "该系列同平台的同名版本已存在");
            throw e;
        }
    }

    public Detail detail(UUID id) {
        return detail(id, null);
    }

    public Detail detail(UUID id, UUID userId) {
        var record = versions.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "版本不存在"));
        var parent = series.find(record.getSeriesId()).view();
        return new Detail(view(record, userId), new SeriesSummary(parent.id(), parent.name(), parent.iconUrl()));
    }

    public SoftwareVersion.View view(SoftwareVersion record, UUID userId) {
        var id = record.getId();
        var favorited = favoriteCounts.favoritedBy(userId, TargetType.VERSION, List.of(id)).contains(id);
        return record.view(comments.countByVersionId(id), favoriteCounts.count(TargetType.VERSION, id), favorited);
    }

    public List<SoftwareVersion.View> views(List<SoftwareVersion> records, UUID userId) {
        if (records.isEmpty()) return List.of();
        var ids = records.stream().map(SoftwareVersion::getId).toList();
        var commentCounts = new HashMap<UUID, Long>();
        for (var row : comments.countByVersionIds(ids)) {
            commentCounts.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        var favoriteCountsById = favoriteCounts.counts(TargetType.VERSION, ids);
        var favoritedIds = favoriteCounts.favoritedBy(userId, TargetType.VERSION, ids);
        return records.stream()
                .map(record -> record.view(commentCounts.getOrDefault(record.getId(), 0L),
                        favoriteCountsById.getOrDefault(record.getId(), 0L),
                        favoritedIds.contains(record.getId())))
                .toList();
    }

    public Listing list(UUID seriesId, String platform, int page, int size) {
        return list(seriesId, platform, page, size, null);
    }

    public Listing list(UUID seriesId, String platform, int page, int size, UUID userId) {
        series.find(seriesId);
        if (page < 0 || size < 1 || size > 100)
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "page 须大于等于 0，size 须为 1～100");
        if (platform != null && !PLATFORMS.contains(platform))
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "平台代码不合法");
        var pageable = PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        var result = platform == null ? versions.findBySeriesId(seriesId, pageable)
                : versions.findBySeriesIdAndPlatform(seriesId, platform, pageable);
        return new Listing(views(result.getContent(), userId), page, size, result.getTotalElements(), result.getTotalPages());
    }

    public UpdateResult update(UUID id, Map<String, Object> body, UUID userId) {
        return transactions.execute(status -> {
            var record = versions.findByIdForUpdate(id)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "版本不存在"));
            var parent = series.findForUpdate(record.getSeriesId());
            var errors = new LinkedHashMap<String, String>();
            rejectUnknownFields(body, PATCH_FIELDS, errors);

            String versionNumber = record.getVersionNumber();
            if (body.containsKey("versionNumber")) {
                var value = body.get("versionNumber");
                if (!(value instanceof String text)) errors.put("versionNumber", "版本号须为 1～100 字符");
                else {
                    versionNumber = text.strip();
                    if (versionNumber.isEmpty() || versionNumber.length() > 100)
                        errors.put("versionNumber", "版本号须为 1～100 字符，且不能清空");
                }
            }
            String platform = record.getPlatform();
            if (body.containsKey("platform")) {
                var value = body.get("platform");
                if (!(value instanceof String text) || !PLATFORMS.contains(text)
                        || !parent.getPlatforms().contains(text))
                    errors.put("platform", "请选择所属系列支持的平台");
                else platform = text;
            }
            LocalDate releaseDate = record.getReleaseDate();
            if (body.containsKey("releaseDate")) {
                var value = body.get("releaseDate");
                if (value == null) releaseDate = null;
                else if (!(value instanceof String text)) errors.put("releaseDate", "发布日期须为真实日期 YYYY-MM-DD");
                else if (text.isBlank()) releaseDate = null;
                else {
                    try {
                        if (!text.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))
                            throw new DateTimeParseException("format", "", 0);
                        releaseDate = LocalDate.parse(text);
                        if (releaseDate.getYear() < 1) throw new DateTimeParseException("year", "", 0);
                    } catch (DateTimeParseException failure) {
                        errors.put("releaseDate", "发布日期须为真实日期 YYYY-MM-DD");
                    }
                }
            }
            String description = record.getDescription();
            if (body.containsKey("description")) {
                var value = body.get("description");
                if (value == null) description = null;
                else if (!(value instanceof String text)) errors.put("description", "版本说明最多 5000 字符");
                else {
                    description = text.strip();
                    if (description.isEmpty()) description = null;
                    else if (description.length() > 5000) errors.put("description", "版本说明最多 5000 字符");
                }
            }
            String note = note(body, errors);
            Instant expected = expectedUpdatedAt(body, errors);

            if (!errors.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "请检查输入字段", errors);
            if (versions.existsBySeriesIdAndPlatformAndNormalizedNumberAndIdNot(
                    record.getSeriesId(), platform, versionNumber.toLowerCase(Locale.ROOT), id))
                throw new ApiException(HttpStatus.CONFLICT, "VERSION_ALREADY_EXISTS", "该系列同平台的同名版本已存在");
            if (expected != null && !expected.equals(record.getUpdatedAt()))
                throw new ApiException(HttpStatus.CONFLICT, "CONCURRENT_MODIFICATION", "对象已被其他用户修改，请刷新后重试");

            var changes = new ArrayList<Change>();
            if (!versionNumber.equals(record.getVersionNumber()))
                changes.add(new Change("versionNumber", record.getVersionNumber(), versionNumber));
            if (!platform.equals(record.getPlatform()))
                changes.add(new Change("platform", platformLabel(record.getPlatform()), platformLabel(platform)));
            if (!Objects.equals(releaseDate, record.getReleaseDate()))
                changes.add(new Change("releaseDate",
                        record.getReleaseDate() == null ? null : record.getReleaseDate().toString(),
                        releaseDate == null ? null : releaseDate.toString()));
            if (!Objects.equals(description, record.getDescription()))
                changes.add(new Change("description", record.getDescription(), description));
            if (changes.isEmpty()) return new UpdateResult(view(record, userId), null);

            record.update(versionNumber, platform, releaseDate, description);
            record.markUpdated();
            parent.markUpdated();
            try {
                versions.saveAndFlush(record);
            } catch (DataIntegrityViolationException failure) {
                if (versions.existsBySeriesIdAndPlatformAndNormalizedNumberAndIdNot(
                        record.getSeriesId(), platform, versionNumber.toLowerCase(Locale.ROOT), id))
                    throw new ApiException(HttpStatus.CONFLICT, "VERSION_ALREADY_EXISTS", "该系列同平台的同名版本已存在");
                throw failure;
            }
            var revision = revisions.record(RevisionTargetType.VERSION, id, userId, changes, note);
            return new UpdateResult(view(record, userId), revision);
        });
    }

    public void delete(UUID id, UUID userId) {
        List<String> keys = transactions.execute(status -> {
            var record = versions.findByIdForUpdate(id)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "版本不存在"));
            if (!record.getCreatedBy().equals(userId))
                throw new ApiException(HttpStatus.FORBIDDEN, "NOT_RESOURCE_OWNER", "只有创建者可以删除该版本");
            var parent = series.find(record.getSeriesId());
            var files = screenshots.findAllByVersionId(id).stream()
                    .map(screenshot -> screenshot.getStorageKey()).toList();
            comments.deleteByVersionId(id);
            favorites.deleteByTargetTypeAndTargetId(TargetType.VERSION, id);
            revisions.deleteAll(RevisionTargetType.VERSION, id);
            screenshots.deleteAll(screenshots.findAllByVersionId(id));
            versions.delete(record);
            versions.flush();
            parent.markUpdated();
            return files;
        });
        for (var key : keys) {
            try {
                storage.delete(key);
            } catch (IOException failure) {
                log.warn("删除版本截图失败: {}", failure.getClass().getName());
            }
        }
    }

    private void rejectUnknownFields(Map<String, Object> body, Set<String> allowed, Map<String, String> errors) {
        for (var field : body.keySet()) {
            if (!allowed.contains(field)) errors.put(field, "当前版本暂不支持该字段");
        }
    }

    private String note(Map<String, Object> body, Map<String, String> errors) {
        if (!body.containsKey("note") || body.get("note") == null) return null;
        if (!(body.get("note") instanceof String text)) {
            errors.put("note", "修订说明最多 200 字符");
            return null;
        }
        var note = text.strip();
        if (note.isEmpty()) return null;
        if (note.length() > 200) {
            errors.put("note", "修订说明最多 200 字符");
            return null;
        }
        return note;
    }

    private Instant expectedUpdatedAt(Map<String, Object> body, Map<String, String> errors) {
        if (!body.containsKey("expectedUpdatedAt") || body.get("expectedUpdatedAt") == null) return null;
        if (!(body.get("expectedUpdatedAt") instanceof String text)) {
            errors.put("expectedUpdatedAt", "expectedUpdatedAt 须为 ISO-8601 时间");
            return null;
        }
        try {
            return Instant.parse(text);
        } catch (DateTimeParseException failure) {
            errors.put("expectedUpdatedAt", "expectedUpdatedAt 须为 ISO-8601 时间");
            return null;
        }
    }

    private static String platformLabel(String platform) {
        return switch (platform) {
            case "WINDOWS" -> "Windows";
            case "ANDROID" -> "Android";
            case "IOS" -> "iOS";
            case "MACOS" -> "macOS";
            case "LINUX" -> "Linux";
            default -> "其他";
        };
    }

    public record CreateRequest(String versionNumber, String platform, String releaseDate, String description) {}
    public record SeriesSummary(UUID id, String name, String iconUrl) {}
    public record Detail(SoftwareVersion.View version, SeriesSummary series) {}
    public record Listing(List<SoftwareVersion.View> items, int page, int size, long totalElements, int totalPages) {}
    public record UpdateResult(SoftwareVersion.View version, RevisionService.RevisionSummary revision) {}
}
