package cn.digitalmemory.museum.series;

import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.favorite.Favorite.TargetType;
import cn.digitalmemory.museum.favorite.FavoriteCounts;
import cn.digitalmemory.museum.favorite.FavoriteRepository;
import cn.digitalmemory.museum.revision.RevisionService;
import cn.digitalmemory.museum.revision.RevisionService.Change;
import cn.digitalmemory.museum.revision.RevisionTargetType;
import cn.digitalmemory.museum.version.VersionRepository;
import java.io.IOException;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

@Service
public class SeriesService {
    private static final Logger log = LoggerFactory.getLogger(SeriesService.class);
    private static final Set<String> CATEGORIES = Set.of("INSTANT_MESSAGING", "BROWSER", "MEDIA", "OTHER");
    private static final Set<String> PLATFORMS = Set.of("WINDOWS", "ANDROID", "IOS", "MACOS", "LINUX", "OTHER");
    private static final Set<String> PATCH_FIELDS = Set.of(
            "name", "description", "category", "platforms", "note", "expectedUpdatedAt");

    private final SeriesRepository series;
    private final SeriesIcons icons;
    private final TransactionTemplate transactions;
    private final VersionRepository versions;
    private final FavoriteCounts favoriteCounts;
    private final FavoriteRepository favorites;
    private final RevisionService revisions;

    public SeriesService(SeriesRepository series, SeriesIcons icons, TransactionTemplate transactions,
                         VersionRepository versions, FavoriteCounts favoriteCounts,
                         FavoriteRepository favorites, RevisionService revisions) {
        this.series = series;
        this.icons = icons;
        this.transactions = transactions;
        this.versions = versions;
        this.favoriteCounts = favoriteCounts;
        this.favorites = favorites;
        this.revisions = revisions;
    }

    public SoftwareSeries.View create(CreateRequest request, MultipartFile icon, UUID user) throws IOException {
        var errors = new LinkedHashMap<String, String>();
        String name = request.name() == null ? "" : request.name().strip();
        String description = request.description() == null ? "" : request.description().strip();
        if (name.isEmpty() || name.length() > 100) errors.put("name", "系列名称须为 1～100 字");
        if (description.isEmpty() || description.length() > 1000) errors.put("description", "简介须为 1～1000 字");
        if (!CATEGORIES.contains(Objects.toString(request.category(), "")))
            errors.put("category", "请选择有效的软件分类");
        var platforms = request.platforms();
        if (platforms == null || platforms.isEmpty() || platforms.size() > 6
                || platforms.stream().anyMatch(p -> p == null || !PLATFORMS.contains(p))
                || new HashSet<>(platforms).size() != platforms.size()) errors.put("platforms", "请选择不重复的有效平台");
        if (!errors.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "请检查输入字段", errors);

        String key = icons.save(icon);
        try {
            return transactions.execute(status -> {
                var saved = series.saveAndFlush(new SoftwareSeries(name, description,
                        request.category(), new HashSet<>(platforms), key, user));
                revisions.record(RevisionTargetType.SERIES, saved.getId(), user, List.of(
                        new Change("name", null, name),
                        new Change("description", null, description),
                        new Change("category", null, categoryLabel(request.category())),
                        new Change("platforms", null, platformsText(platforms))
                ), "创建");
                return saved.view();
            });
        } catch (RuntimeException failure) {
            try { icons.delete(key); } catch (IOException cleanup) { failure.addSuppressed(cleanup); }
            if (failure instanceof DataIntegrityViolationException && series.existsByNormalizedName(name.toLowerCase(Locale.ROOT))) {
                throw new ApiException(HttpStatus.CONFLICT, "SERIES_ALREADY_EXISTS", "同名系列已存在");
            }
            throw failure;
        }
    }

    public SoftwareSeries find(UUID id) {
        return series.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SERIES_NOT_FOUND", "系列不存在"));
    }

    public SoftwareSeries findForUpdate(UUID id) {
        return series.findByIdForUpdate(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SERIES_NOT_FOUND", "系列不存在"));
    }

    public SoftwareSeries.View detail(UUID id) {
        return detail(id, null);
    }

    public SoftwareSeries.View detail(UUID id, UUID userId) {
        return view(find(id), userId);
    }

    public SoftwareSeries.View view(SoftwareSeries record, UUID userId) {
        var id = record.getId();
        var favorited = favoriteCounts.favoritedBy(userId, TargetType.SERIES, List.of(id)).contains(id);
        return record.view(versions.countBySeriesId(id), favoriteCounts.count(TargetType.SERIES, id), favorited);
    }

    public List<SoftwareSeries.View> views(List<SoftwareSeries> records, UUID userId) {
        if (records.isEmpty()) return List.of();
        var ids = records.stream().map(SoftwareSeries::getId).toList();
        var versionCounts = new HashMap<UUID, Long>();
        for (var row : versions.countBySeriesIds(ids)) {
            versionCounts.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        var favoriteCountsById = favoriteCounts.counts(TargetType.SERIES, ids);
        var favoritedIds = favoriteCounts.favoritedBy(userId, TargetType.SERIES, ids);
        return records.stream()
                .map(record -> record.view(versionCounts.getOrDefault(record.getId(), 0L),
                        favoriteCountsById.getOrDefault(record.getId(), 0L),
                        favoritedIds.contains(record.getId())))
                .toList();
    }

    public Listing list(int page, int size) {
        return list(page, size, null);
    }

    public Listing list(int page, int size, UUID userId) {
        if (page < 0 || size < 1 || size > 100)
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "page 须大于等于 0，size 须为 1～100");
        var result = series.findAll(PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
        return new Listing(views(result.getContent(), userId), page, size, result.getTotalElements(), result.getTotalPages());
    }

    public UpdateResult update(UUID id, Map<String, Object> body, UUID userId) {
        return transactions.execute(status -> {
            var record = findForUpdate(id);
            var errors = new LinkedHashMap<String, String>();
            rejectUnknownFields(body, PATCH_FIELDS, errors);

            String name = record.getName();
            if (body.containsKey("name")) {
                var value = body.get("name");
                if (!(value instanceof String text)) errors.put("name", "系列名称须为 1～100 字");
                else {
                    name = text.strip();
                    if (name.isEmpty() || name.length() > 100) errors.put("name", "系列名称须为 1～100 字");
                }
            }
            String description = record.getDescription();
            if (body.containsKey("description")) {
                var value = body.get("description");
                if (!(value instanceof String text)) errors.put("description", "简介须为 1～1000 字");
                else {
                    description = text.strip();
                    if (description.isEmpty() || description.length() > 1000)
                        errors.put("description", "简介须为 1～1000 字，且不能清空");
                }
            }
            String category = record.getCategory();
            if (body.containsKey("category")) {
                var value = body.get("category");
                if (!(value instanceof String text) || !CATEGORIES.contains(text))
                    errors.put("category", "请选择有效的软件分类");
                else category = text;
            }
            Set<String> platforms = record.getPlatforms();
            if (body.containsKey("platforms")) {
                var value = body.get("platforms");
                if (!(value instanceof List<?> list)) errors.put("platforms", "请选择不重复的有效平台");
                else {
                    var parsed = new LinkedHashSet<String>();
                    boolean valid = true;
                    for (var item : list) {
                        if (!(item instanceof String platform) || !PLATFORMS.contains(platform)) {
                            valid = false;
                            break;
                        }
                        parsed.add(platform);
                    }
                    if (!valid || parsed.isEmpty() || parsed.size() > 6 || parsed.size() != list.size()) {
                        errors.put("platforms", "请选择不重复的有效平台");
                    } else {
                        var used = versions.findDistinctPlatformsBySeriesId(id);
                        if (!parsed.containsAll(used))
                            errors.put("platforms", "不能删除仍被现有版本使用的平台");
                        else platforms = parsed;
                    }
                }
            }
            String note = note(body, errors);
            Instant expected = expectedUpdatedAt(body, errors);

            if (!errors.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "请检查输入字段", errors);
            if (body.containsKey("name") && series.existsByNormalizedNameAndIdNot(name.toLowerCase(Locale.ROOT), id))
                throw new ApiException(HttpStatus.CONFLICT, "SERIES_ALREADY_EXISTS", "同名系列已存在");
            if (expected != null && !expected.equals(record.getUpdatedAt()))
                throw new ApiException(HttpStatus.CONFLICT, "CONCURRENT_MODIFICATION", "对象已被其他用户修改，请刷新后重试");

            var changes = new ArrayList<Change>();
            if (!name.equals(record.getName()))
                changes.add(new Change("name", record.getName(), name));
            if (!description.equals(record.getDescription()))
                changes.add(new Change("description", record.getDescription(), description));
            if (!category.equals(record.getCategory()))
                changes.add(new Change("category", categoryLabel(record.getCategory()), categoryLabel(category)));
            if (!platforms.equals(record.getPlatforms()))
                changes.add(new Change("platforms", platformsText(record.getPlatforms()), platformsText(platforms)));
            if (changes.isEmpty()) return new UpdateResult(view(record, userId), null);

            record.update(name, description, category, platforms);
            record.markUpdated();
            try {
                series.saveAndFlush(record);
            } catch (DataIntegrityViolationException failure) {
                if (series.existsByNormalizedNameAndIdNot(name.toLowerCase(Locale.ROOT), id))
                    throw new ApiException(HttpStatus.CONFLICT, "SERIES_ALREADY_EXISTS", "同名系列已存在");
                throw failure;
            }
            var revision = revisions.record(RevisionTargetType.SERIES, id, userId, changes, note);
            return new UpdateResult(view(record, userId), revision);
        });
    }

    public void delete(UUID id, UUID userId) {
        String iconKey = transactions.execute(status -> {
            var record = findForUpdate(id);
            if (!record.getCreatedBy().equals(userId))
                throw new ApiException(HttpStatus.FORBIDDEN, "NOT_RESOURCE_OWNER", "只有创建者可以删除该系列");
            if (versions.countBySeriesId(id) > 0)
                throw new ApiException(HttpStatus.CONFLICT, "SERIES_NOT_EMPTY", "请先删除该系列下的所有版本");
            var key = record.getIconStorageKey();
            favorites.deleteByTargetTypeAndTargetId(TargetType.SERIES, id);
            revisions.deleteAll(RevisionTargetType.SERIES, id);
            series.delete(record);
            series.flush();
            return key;
        });
        try {
            icons.delete(iconKey);
        } catch (IOException failure) {
            log.warn("删除系列图标失败: {}", failure.getClass().getName());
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

    private String platformsText(Collection<String> platforms) {
        return platforms.stream().sorted().map(SeriesService::platformLabel).reduce((a, b) -> a + "、" + b).orElse("");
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

    private static String categoryLabel(String category) {
        return switch (category) {
            case "INSTANT_MESSAGING" -> "即时通讯";
            case "BROWSER" -> "浏览器";
            case "MEDIA" -> "媒体播放";
            default -> "其他";
        };
    }

    public record CreateRequest(String name, String description, String category, List<String> platforms) {}
    public record Listing(List<SoftwareSeries.View> items, int page, int size, long totalElements, int totalPages) {}
    public record UpdateResult(SoftwareSeries.View series, RevisionService.RevisionSummary revision) {}
}
