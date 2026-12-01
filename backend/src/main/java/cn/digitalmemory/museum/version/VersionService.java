package cn.digitalmemory.museum.version;

import cn.digitalmemory.museum.comment.CommentRepository;
import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.content.*;
import cn.digitalmemory.museum.favorite.Favorite.TargetType;
import cn.digitalmemory.museum.favorite.FavoriteCounts;
import cn.digitalmemory.museum.favorite.FavoriteRepository;
import cn.digitalmemory.museum.revision.RevisionService;
import cn.digitalmemory.museum.revision.RevisionService.Change;
import cn.digitalmemory.museum.revision.RevisionTargetType;
import cn.digitalmemory.museum.screenshot.ScreenshotRepository;
import cn.digitalmemory.museum.screenshot.ScreenshotStorage;
import cn.digitalmemory.museum.series.SeriesService;
import cn.digitalmemory.museum.series.SoftwareSeries;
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
            "versionNumber", "numberStatus", "numberText", "platform", "releaseDate", "dateStatus",
            "releaseDateText", "description", "iconChoice", "screenshotsOmitted", "note", "expectedUpdatedAt");

    private final VersionRepository versions;
    private final SeriesService series;
    private final TransactionTemplate transactions;
    private final CommentRepository comments;
    private final FavoriteCounts favoriteCounts;
    private final FavoriteRepository favorites;
    private final ScreenshotRepository screenshots;
    private final ScreenshotStorage storage;
    private final RevisionService revisions;
    private final ContentVisibility visibility;

    public VersionService(VersionRepository versions, SeriesService series, TransactionTemplate transactions,
                          CommentRepository comments, FavoriteCounts favoriteCounts,
                          FavoriteRepository favorites, ScreenshotRepository screenshots,
                          ScreenshotStorage storage, RevisionService revisions, ContentVisibility visibility) {
        this.versions = versions;
        this.series = series;
        this.transactions = transactions;
        this.comments = comments;
        this.favoriteCounts = favoriteCounts;
        this.favorites = favorites;
        this.screenshots = screenshots;
        this.storage = storage;
        this.revisions = revisions;
        this.visibility = visibility;
    }

    public SoftwareVersion.View create(UUID seriesId, CreateRequest request, UUID userId) {
        var parent = visibility.requireSeries(seriesId, userId);
        var status = request.status() == null ? ContentStatus.PUBLISHED : request.status();
        var errors = new LinkedHashMap<String, String>();
        if (status == ContentStatus.PUBLISHED && parent.getStatus() != ContentStatus.PUBLISHED)
            throw new ApiException(HttpStatus.CONFLICT, "SERIES_NOT_PUBLISHED", "请先发布所属系列");

        String number = blankToNull(request.versionNumber());
        if (number != null && number.length() > 100) errors.put("versionNumber", "版本号须为 1～100 字符");
        if (status == ContentStatus.PUBLISHED && number == null) errors.put("versionNumber", "版本号须为 1～100 字符");

        String platform = request.platform();
        if (platform == null || !PLATFORMS.contains(platform)
                || (!parent.getPlatforms().isEmpty() && !parent.getPlatforms().contains(platform)))
            errors.put("platform", "请选择所属系列支持的平台");

        String description = blankToNull(request.description());
        if (description != null && description.length() > 5000) errors.put("description", "版本说明最多 5000 字符");

        LocalDate releaseDate = parseDate(request.releaseDate(), "releaseDate", errors);
        var numberStatus = status == ContentStatus.PUBLISHED
                ? NumberStatus.EXACT
                : (request.numberStatus() == null ? NumberStatus.EXACT : request.numberStatus());
        var numberText = status == ContentStatus.PUBLISHED ? null : blankToNull(request.numberText());
        var dateStatus = status == ContentStatus.PUBLISHED
                ? (releaseDate == null ? DateStatus.UNKNOWN : DateStatus.EXACT)
                : (request.dateStatus() == null
                        ? (releaseDate == null ? DateStatus.UNKNOWN : DateStatus.EXACT)
                        : request.dateStatus());
        var releaseDateText = status == ContentStatus.PUBLISHED ? null : blankToNull(request.releaseDateText());
        var iconChoice = status == ContentStatus.PUBLISHED
                ? IconChoice.INHERIT
                : (request.iconChoice() == null ? IconChoice.INHERIT : request.iconChoice());
        if (iconChoice == IconChoice.UPLOAD) errors.put("iconChoice", "版本自定义图标暂未开放");
        boolean screenshotsOmitted = status == ContentStatus.PUBLISHED
                || Boolean.TRUE.equals(request.screenshotsOmitted());
        if (!errors.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "请检查输入字段", errors);

        var record = new SoftwareVersion(seriesId, number, platform, releaseDate, description, userId,
                status, numberStatus, numberText, dateStatus, releaseDateText, iconChoice, screenshotsOmitted);
        var changes = new ArrayList<Change>();
        if (number != null) changes.add(new Change("versionNumber", null, number));
        changes.add(new Change("platform", null, platformLabel(platform)));
        if (releaseDate != null) changes.add(new Change("releaseDate", null, releaseDate.toString()));
        if (description != null) changes.add(new Change("description", null, description));
        if (status == ContentStatus.DRAFT) {
            changes.add(new Change("numberStatus", null, numberStatus.name()));
            changes.add(new Change("dateStatus", null, dateStatus.name()));
            if (iconChoice != IconChoice.INHERIT) changes.add(new Change("iconChoice", null, iconChoice.name()));
            if (screenshotsOmitted) changes.add(new Change("screenshotsOmitted", null, "true"));
        }
        try {
            return transactions.execute(tx -> {
                var managedParent = series.find(seriesId);
                var saved = versions.saveAndFlush(record);
                managedParent.markUpdated();
                revisions.record(RevisionTargetType.VERSION, saved.getId(), userId, changes, "创建");
                return saved.view();
            });
        } catch (DataIntegrityViolationException e) {
            if (status == ContentStatus.PUBLISHED && number != null
                    && versions.existsBySeriesIdAndPlatformAndPublishedNormalizedNumber(
                            seriesId, platform, normalize(number))) {
                throw new ApiException(HttpStatus.CONFLICT, "VERSION_ALREADY_EXISTS", "该系列同平台的同名版本已存在");
            }
            throw e;
        }
    }

    public Detail detail(UUID id) {
        return detail(id, null);
    }

    public Detail detail(UUID id, UUID userId) {
        var record = visibility.requireVersion(id, userId);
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
        visibility.requireSeries(seriesId, userId);
        if (page < 0 || size < 1 || size > 100)
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "page 须大于等于 0，size 须为 1～100");
        if (platform != null && !PLATFORMS.contains(platform))
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "平台代码不合法");
        var pageable = PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        var result = platform == null
                ? versions.findBySeriesIdAndStatus(seriesId, ContentStatus.PUBLISHED, pageable)
                : versions.findBySeriesIdAndPlatformAndStatus(seriesId, platform, ContentStatus.PUBLISHED, pageable);
        return new Listing(views(result.getContent(), userId), page, size, result.getTotalElements(), result.getTotalPages());
    }

    public UpdateResult update(UUID id, Map<String, Object> body, UUID userId) {
        return transactions.execute(status -> {
            var record = versions.findByIdForUpdate(id)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "版本不存在"));
            if (record.isDraft() && !record.getCreatedBy().equals(userId))
                throw new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "版本不存在");
            var parent = series.findForUpdate(record.getSeriesId());
            var errors = new LinkedHashMap<String, String>();
            rejectUnknownFields(body, PATCH_FIELDS, errors);

            String versionNumber = record.getVersionNumber();
            if (body.containsKey("versionNumber")) {
                var value = body.get("versionNumber");
                if (value != null && !(value instanceof String)) errors.put("versionNumber", "版本号须为 1～100 字符");
                else {
                    versionNumber = blankToNull((String) value);
                    if (versionNumber != null && versionNumber.length() > 100)
                        errors.put("versionNumber", "版本号须为 1～100 字符");
                    if (!record.isDraft() && versionNumber == null)
                        errors.put("versionNumber", "版本号须为 1～100 字符，且不能清空");
                }
            }
            String platform = record.getPlatform();
            if (body.containsKey("platform")) {
                var value = body.get("platform");
                if (!(value instanceof String text) || !PLATFORMS.contains(text)
                        || (!parent.getPlatforms().isEmpty() && !parent.getPlatforms().contains(text)))
                    errors.put("platform", "请选择所属系列支持的平台");
                else platform = text;
            }
            LocalDate releaseDate = record.getReleaseDate();
            if (body.containsKey("releaseDate")) releaseDate = parseDate(body.get("releaseDate"), "releaseDate", errors);

            String description = record.getDescription();
            if (body.containsKey("description")) {
                var value = body.get("description");
                if (value == null) description = null;
                else if (!(value instanceof String text)) errors.put("description", "版本说明最多 5000 字符");
                else {
                    description = blankToNull(text);
                    if (description != null && description.length() > 5000)
                        errors.put("description", "版本说明最多 5000 字符");
                }
            }

            var numberStatus = record.getNumberStatus();
            if (body.containsKey("numberStatus")) {
                numberStatus = enumValue(NumberStatus.class, body.get("numberStatus"),
                        "numberStatus", errors);
            }
            String numberText = record.getNumberText();
            if (body.containsKey("numberText")) {
                var value = body.get("numberText");
                if (value != null && !(value instanceof String)) errors.put("numberText", "版本号文本最多 100 字符");
                else {
                    numberText = blankToNull((String) value);
                    if (numberText != null && numberText.length() > 100)
                        errors.put("numberText", "版本号文本最多 100 字符");
                }
            }
            var dateStatus = record.getDateStatus();
            if (body.containsKey("dateStatus")) {
                dateStatus = enumValue(DateStatus.class, body.get("dateStatus"), "dateStatus", errors);
            } else if (body.containsKey("releaseDate")) {
                dateStatus = releaseDate == null ? DateStatus.UNKNOWN : DateStatus.EXACT;
            }
            String releaseDateText = record.getReleaseDateText();
            if (body.containsKey("releaseDateText")) {
                var value = body.get("releaseDateText");
                if (value != null && !(value instanceof String)) errors.put("releaseDateText", "日期文本最多 100 字符");
                else {
                    releaseDateText = blankToNull((String) value);
                    if (releaseDateText != null && releaseDateText.length() > 100)
                        errors.put("releaseDateText", "日期文本最多 100 字符");
                }
            }
            var iconChoice = record.getIconChoice();
            if (body.containsKey("iconChoice")) {
                iconChoice = enumValue(IconChoice.class, body.get("iconChoice"), "iconChoice", errors);
                if (iconChoice == IconChoice.UPLOAD) errors.put("iconChoice", "版本自定义图标暂未开放");
            }
            boolean screenshotsOmitted = record.isScreenshotsOmitted();
            if (body.containsKey("screenshotsOmitted")) {
                var value = body.get("screenshotsOmitted");
                if (!(value instanceof Boolean flag)) errors.put("screenshotsOmitted", "screenshotsOmitted 须为布尔值");
                else screenshotsOmitted = flag;
            }
            String note = note(body, errors);
            Instant expected = expectedUpdatedAt(body, errors);

            if (!errors.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "请检查输入字段", errors);

            if (!record.isDraft()) {
                var stateErrors = new LinkedHashMap<String, String>();
                validatePublishedState(versionNumber, numberStatus, numberText, releaseDate, dateStatus,
                        releaseDateText, iconChoice, screenshotsOmitted, record, stateErrors);
                if (!stateErrors.isEmpty())
                    throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "请检查输入字段", stateErrors);
                var normalized = normalize(versionNumber);
                if (versions.existsBySeriesIdAndPlatformAndPublishedNormalizedNumberAndIdNot(
                        record.getSeriesId(), platform, normalized, id))
                    throw new ApiException(HttpStatus.CONFLICT, "VERSION_ALREADY_EXISTS", "该系列同平台的同名版本已存在");
            }
            if (expected != null && !expected.equals(record.getUpdatedAt()))
                throw new ApiException(HttpStatus.CONFLICT, "CONCURRENT_MODIFICATION", "对象已被其他用户修改，请刷新后重试");

            var changes = new ArrayList<Change>();
            addChange(changes, "versionNumber", record.getVersionNumber(), versionNumber);
            addChange(changes, "numberStatus", record.getNumberStatus().name(), numberStatus.name());
            addChange(changes, "numberText", record.getNumberText(), numberText);
            addChange(changes, "platform", platformLabel(record.getPlatform()), platformLabel(platform));
            addChange(changes, "releaseDate", dateText(record.getReleaseDate()), dateText(releaseDate));
            addChange(changes, "dateStatus", record.getDateStatus().name(), dateStatus.name());
            addChange(changes, "releaseDateText", record.getReleaseDateText(), releaseDateText);
            addChange(changes, "description", record.getDescription(), description);
            addChange(changes, "iconChoice", record.getIconChoice().name(), iconChoice.name());
            if (screenshotsOmitted != record.isScreenshotsOmitted())
                changes.add(new Change("screenshotsOmitted", String.valueOf(record.isScreenshotsOmitted()),
                        String.valueOf(screenshotsOmitted)));
            if (changes.isEmpty()) return new UpdateResult(view(record, userId), null);

            record.update(versionNumber, platform, releaseDate, description, numberStatus, numberText,
                    dateStatus, releaseDateText, iconChoice, screenshotsOmitted);
            record.markUpdated();
            parent.markUpdated();
            try {
                versions.saveAndFlush(record);
            } catch (DataIntegrityViolationException failure) {
                if (!record.isDraft() && versionNumber != null
                        && versions.existsBySeriesIdAndPlatformAndPublishedNormalizedNumberAndIdNot(
                                record.getSeriesId(), platform, normalize(versionNumber), id))
                    throw new ApiException(HttpStatus.CONFLICT, "VERSION_ALREADY_EXISTS", "该系列同平台的同名版本已存在");
                throw failure;
            }
            var revision = revisions.record(RevisionTargetType.VERSION, id, userId, changes, note);
            return new UpdateResult(view(record, userId), revision);
        });
    }

    public SoftwareVersion.View publish(UUID id, UUID userId) {
        return transactions.execute(status -> {
            var record = versions.findByIdForUpdate(id)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "版本不存在"));
            if (record.getStatus() == ContentStatus.PUBLISHED)
                throw new ApiException(HttpStatus.CONFLICT, "ALREADY_PUBLISHED", "该版本已发布");
            if (!record.getCreatedBy().equals(userId))
                throw new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "版本不存在");
            var parent = series.findForUpdate(record.getSeriesId());
            if (parent.getStatus() != ContentStatus.PUBLISHED)
                throw new ApiException(HttpStatus.CONFLICT, "SERIES_NOT_PUBLISHED", "请先发布所属系列");
            var missing = PublishValidator.versionMissing(record, parent, screenshots.countByVersionId(id));
            if (!missing.isEmpty())
                throw new ApiException(HttpStatus.BAD_REQUEST, "DRAFT_INCOMPLETE", "草稿尚未填写完整", missing);
            var normalized = record.getNormalizedNumber();
            if (normalized != null && versions.existsBySeriesIdAndPlatformAndPublishedNormalizedNumberAndIdNot(
                    record.getSeriesId(), record.getPlatform(), normalized, id))
                throw new ApiException(HttpStatus.CONFLICT, "VERSION_ALREADY_EXISTS", "该系列同平台的同名版本已存在");
            record.publish(Instant.now());
            try {
                versions.saveAndFlush(record);
            } catch (DataIntegrityViolationException failure) {
                if (normalized != null && versions.existsBySeriesIdAndPlatformAndPublishedNormalizedNumberAndIdNot(
                        record.getSeriesId(), record.getPlatform(), normalized, id))
                    throw new ApiException(HttpStatus.CONFLICT, "VERSION_ALREADY_EXISTS", "该系列同平台的同名版本已存在");
                throw failure;
            }
            parent.markUpdated();
            revisions.record(RevisionTargetType.VERSION, id, userId,
                    List.of(new Change("status", "DRAFT", "PUBLISHED")), "发布");
            return view(record, userId);
        });
    }

    public void delete(UUID id, UUID userId) {
        List<String> keys = transactions.execute(status -> {
            var record = versions.findByIdForUpdate(id)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "版本不存在"));
            if (record.isDraft() && !record.getCreatedBy().equals(userId))
                throw new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "版本不存在");
            if (!record.isDraft() && !record.getCreatedBy().equals(userId))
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

    private void validatePublishedState(String versionNumber, NumberStatus numberStatus, String numberText,
                                        LocalDate releaseDate, DateStatus dateStatus, String releaseDateText,
                                        IconChoice iconChoice, boolean screenshotsOmitted,
                                        SoftwareVersion record, Map<String, String> errors) {
        if (numberStatus == NumberStatus.EXACT) {
            if (blank(versionNumber)) errors.put("versionNumber", "请填写精确版本号");
            if (!blank(numberText)) errors.put("versionNumber", "精确版本号与版本号文本只能二选一");
        } else if (numberStatus == NumberStatus.RANGE) {
            if (blank(numberText)) errors.put("versionNumber", "请填写版本号范围");
            if (!blank(versionNumber)) errors.put("versionNumber", "版本号范围与精确版本号只能二选一");
        } else {
            if (!blank(versionNumber) || !blank(numberText)) errors.put("versionNumber", "版本号未知时请勿填写版本号");
        }
        if (dateStatus == DateStatus.EXACT) {
            if (releaseDate == null) errors.put("releaseDate", "请填写精确发布日期");
            if (!blank(releaseDateText)) errors.put("releaseDate", "精确日期与日期文本只能二选一");
        } else if (dateStatus == DateStatus.RANGE) {
            if (blank(releaseDateText)) errors.put("releaseDate", "请填写发布日期范围");
            if (releaseDate != null) errors.put("releaseDate", "日期范围与精确日期只能二选一");
        } else {
            if (releaseDate != null || !blank(releaseDateText)) errors.put("releaseDate", "日期未知时请勿填写日期");
        }
        if (iconChoice == IconChoice.UPLOAD) errors.put("iconChoice", "版本自定义图标暂未开放");
        if (!screenshotsOmitted && screenshots.countByVersionId(record.getId()) == 0)
            errors.put("screenshots", "请上传至少一张截图，或明确暂缺");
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

    private LocalDate parseDate(Object value, String field, Map<String, String> errors) {
        if (value == null) return null;
        if (!(value instanceof String text)) {
            errors.put(field, "发布日期须为真实日期 YYYY-MM-DD");
            return null;
        }
        try {
            if (!text.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")) throw new DateTimeParseException("format", "", 0);
            var date = LocalDate.parse(text);
            if (date.getYear() < 1) throw new DateTimeParseException("year", "", 0);
            return date;
        } catch (DateTimeParseException failure) {
            errors.put(field, "发布日期须为真实日期 YYYY-MM-DD");
            return null;
        }
    }

    @SuppressWarnings("unchecked")
    private static <E extends Enum<E>> E enumValue(Class<E> type, Object value, String field,
                                                   Map<String, String> errors) {
        if (value == null) return null;
        if (!(value instanceof String text)) {
            errors.put(field, "字段值不合法");
            return null;
        }
        try {
            return Enum.valueOf(type, text);
        } catch (IllegalArgumentException failure) {
            errors.put(field, "字段值不合法");
            return null;
        }
    }

    private static void addChange(List<Change> changes, String field, String oldValue, String newValue) {
        if (!Objects.equals(oldValue, newValue)) changes.add(new Change(field, oldValue, newValue));
    }

    private static String dateText(LocalDate date) {
        return date == null ? null : date.toString();
    }

    private static String normalize(String number) {
        return number == null ? null : number.strip().toLowerCase(Locale.ROOT);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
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

    public record CreateRequest(String versionNumber, String platform, String releaseDate, String description,
                                ContentStatus status, NumberStatus numberStatus, String numberText,
                                DateStatus dateStatus, String releaseDateText, IconChoice iconChoice,
                                Boolean screenshotsOmitted) {}
    public record SeriesSummary(UUID id, String name, String iconUrl) {}
    public record Detail(SoftwareVersion.View version, SeriesSummary series) {}
    public record Listing(List<SoftwareVersion.View> items, int page, int size, long totalElements, int totalPages) {}
    public record UpdateResult(SoftwareVersion.View version, RevisionService.RevisionSummary revision) {}
}
