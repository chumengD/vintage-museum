package cn.digitalmemory.museum.favorite;

import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.content.ContentVisibility;
import cn.digitalmemory.museum.favorite.Favorite.TargetType;
import cn.digitalmemory.museum.series.SeriesRepository;
import cn.digitalmemory.museum.series.SeriesService;
import cn.digitalmemory.museum.series.SoftwareSeries;
import cn.digitalmemory.museum.version.SoftwareVersion;
import cn.digitalmemory.museum.version.VersionRepository;
import cn.digitalmemory.museum.version.VersionService;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class FavoriteService {
    private final FavoriteRepository favorites;
    private final SeriesRepository series;
    private final VersionRepository versions;
    private final SeriesService seriesService;
    private final VersionService versionService;
    private final TransactionTemplate transactions;
    private final ContentVisibility visibility;

    public FavoriteService(FavoriteRepository favorites, SeriesRepository series, VersionRepository versions,
                           SeriesService seriesService, VersionService versionService,
                           TransactionTemplate transactions, ContentVisibility visibility) {
        this.favorites = favorites;
        this.series = series;
        this.versions = versions;
        this.seriesService = seriesService;
        this.versionService = versionService;
        this.transactions = transactions;
        this.visibility = visibility;
    }

    public void favoriteSeries(UUID seriesId, UUID userId) {
        visibility.requirePublishedSeries(seriesId);
        save(userId, TargetType.SERIES, seriesId);
    }

    public void unfavoriteSeries(UUID seriesId, UUID userId) {
        series.findById(seriesId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SERIES_NOT_FOUND", "系列不存在"));
        remove(userId, TargetType.SERIES, seriesId);
    }

    public void favoriteVersion(UUID versionId, UUID userId) {
        visibility.requirePublishedVersion(versionId);
        save(userId, TargetType.VERSION, versionId);
    }

    public void unfavoriteVersion(UUID versionId, UUID userId) {
        versions.findById(versionId).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "VERSION_NOT_FOUND", "版本不存在"));
        remove(userId, TargetType.VERSION, versionId);
    }

    public FavoriteListing list(UUID userId, String target, String q, int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "page 须大于等于 0，size 须为 1～100");
        }
        var targetType = targetType(target);
        var query = query(q);
        var pageable = PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));

        var result = query == null
                ? favorites.findByUserIdAndTargetType(userId, targetType, pageable)
                : favoritesByQuery(userId, targetType, query, pageable);
        if (result == null) return new FavoriteListing(List.of(), page, size, 0, 0);
        return targetType == TargetType.SERIES
                ? seriesItems(result.getContent(), page, size, result.getTotalElements(), result.getTotalPages(), userId)
                : versionItems(result.getContent(), page, size, result.getTotalElements(), result.getTotalPages(), userId);
    }

    private org.springframework.data.domain.Page<Favorite> favoritesByQuery(
            UUID userId, TargetType targetType, String query, PageRequest pageable) {
        var pattern = likePattern(query);
        var ids = targetType == TargetType.SERIES
                ? series.findIdsByNameContaining(pattern)
                : versions.findIdsByVersionNumberContaining(pattern);
        if (ids.isEmpty()) return null;
        return favorites.findByUserIdAndTargetTypeAndTargetIdIn(userId, targetType, ids, pageable);
    }

    private FavoriteListing seriesItems(List<Favorite> pageOfFavorites, int page, int size,
                                        long totalElements, int totalPages, UUID userId) {
        var ids = pageOfFavorites.stream().map(Favorite::getTargetId).toList();
        var byId = series.findAllById(ids).stream()
                .collect(Collectors.toMap(SoftwareSeries::getId, record -> record));
        var ordered = pageOfFavorites.stream().map(favorite -> byId.get(favorite.getTargetId()))
                .filter(Objects::nonNull).toList();
        var views = seriesService.views(ordered, userId).stream()
                .collect(Collectors.toMap(SoftwareSeries.View::id, view -> view));
        var items = new ArrayList<FavoriteItem>();
        for (var favorite : pageOfFavorites) {
            var view = views.get(favorite.getTargetId());
            if (view != null) items.add(new SeriesFavorite("SERIES", favorite.getCreatedAt(), view));
        }
        return new FavoriteListing(items, page, size, totalElements, totalPages);
    }

    private FavoriteListing versionItems(List<Favorite> pageOfFavorites, int page, int size,
                                         long totalElements, int totalPages, UUID userId) {
        var ids = pageOfFavorites.stream().map(Favorite::getTargetId).toList();
        var byId = versions.findAllById(ids).stream()
                .collect(Collectors.toMap(SoftwareVersion::getId, record -> record));
        var ordered = pageOfFavorites.stream().map(favorite -> byId.get(favorite.getTargetId()))
                .filter(Objects::nonNull).toList();
        var views = versionService.views(ordered, userId).stream()
                .collect(Collectors.toMap(SoftwareVersion.View::id, view -> view));
        var seriesIds = ordered.stream().map(SoftwareVersion::getSeriesId).distinct().toList();
        var summaries = seriesService.views(series.findAllById(seriesIds), userId).stream()
                .collect(Collectors.toMap(SoftwareSeries.View::id,
                        view -> new VersionService.SeriesSummary(view.id(), view.name(), view.iconUrl())));

        var items = new ArrayList<FavoriteItem>();
        for (var favorite : pageOfFavorites) {
            var record = byId.get(favorite.getTargetId());
            var view = views.get(favorite.getTargetId());
            if (record == null || view == null) continue;
            var summary = summaries.get(record.getSeriesId());
            if (summary != null) items.add(new VersionFavorite("VERSION", favorite.getCreatedAt(), view, summary));
        }
        return new FavoriteListing(items, page, size, totalElements, totalPages);
    }

    private void save(UUID userId, TargetType targetType, UUID targetId) {
        if (favorites.existsByUserIdAndTargetTypeAndTargetId(userId, targetType, targetId)) return;
        try {
            transactions.execute(status -> {
                favorites.saveAndFlush(new Favorite(userId, targetType, targetId));
                return null;
            });
        } catch (DataIntegrityViolationException duplicate) {
            if (!favorites.existsByUserIdAndTargetTypeAndTargetId(userId, targetType, targetId)) throw duplicate;
        }
    }

    private void remove(UUID userId, TargetType targetType, UUID targetId) {
        transactions.execute(status -> {
            favorites.deleteByUserIdAndTargetTypeAndTargetId(userId, targetType, targetId);
            return null;
        });
    }

    private TargetType targetType(String target) {
        if (target == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "target 必填，只能是 SERIES 或 VERSION");
        }
        try {
            return TargetType.valueOf(target);
        } catch (IllegalArgumentException invalid) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "target 只能是 SERIES 或 VERSION");
        }
    }

    private String query(String q) {
        if (q == null) return null;
        var trimmed = q.strip();
        if (trimmed.isEmpty()) return null;
        if (trimmed.length() > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "q 最多 100 字符");
        }
        return trimmed;
    }

    private String likePattern(String query) {
        return "%" + query.toLowerCase(Locale.ROOT)
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_") + "%";
    }

    public sealed interface FavoriteItem permits SeriesFavorite, VersionFavorite {}

    public record SeriesFavorite(String targetType, Instant favoritedAt, SoftwareSeries.View series)
            implements FavoriteItem {}

    public record VersionFavorite(String targetType, Instant favoritedAt, SoftwareVersion.View version,
                                  VersionService.SeriesSummary series) implements FavoriteItem {}

    public record FavoriteListing(List<FavoriteItem> items, int page, int size,
                                  long totalElements, int totalPages) {}
}
