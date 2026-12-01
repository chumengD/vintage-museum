package cn.digitalmemory.museum.content;

import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.series.SeriesRepository;
import cn.digitalmemory.museum.series.SoftwareSeries;
import cn.digitalmemory.museum.version.SoftwareVersion;
import cn.digitalmemory.museum.version.VersionRepository;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * 草稿可见性的唯一入口：所有按 id 读取系列/版本的服务都从这里走，
 * 避免每个子资源各写一套 404 规则。
 */
@Component
public class ContentVisibility {
    private final SeriesRepository series;
    private final VersionRepository versions;

    public ContentVisibility(SeriesRepository series, VersionRepository versions) {
        this.series = series;
        this.versions = versions;
    }

    public SoftwareSeries requireSeries(UUID id, UUID viewer) {
        var record = series.findById(id)
                .orElseThrow(() -> notFound("SERIES_NOT_FOUND", "系列不存在"));
        if (record.getStatus() == ContentStatus.DRAFT && !Objects.equals(record.getCreatedBy(), viewer)) {
            throw notFound("SERIES_NOT_FOUND", "系列不存在");
        }
        return record;
    }

    public SoftwareSeries requirePublishedSeries(UUID id) {
        var record = series.findById(id)
                .orElseThrow(() -> notFound("SERIES_NOT_FOUND", "系列不存在"));
        if (record.getStatus() != ContentStatus.PUBLISHED) {
            throw notFound("SERIES_NOT_FOUND", "系列不存在");
        }
        return record;
    }

    public SoftwareVersion requireVersion(UUID id, UUID viewer) {
        var record = versions.findById(id)
                .orElseThrow(() -> notFound("VERSION_NOT_FOUND", "版本不存在"));
        if (record.getStatus() == ContentStatus.DRAFT && !Objects.equals(record.getCreatedBy(), viewer)) {
            throw notFound("VERSION_NOT_FOUND", "版本不存在");
        }
        var parent = series.findById(record.getSeriesId())
                .orElseThrow(() -> notFound("VERSION_NOT_FOUND", "版本不存在"));
        if (parent.getStatus() == ContentStatus.DRAFT && !Objects.equals(parent.getCreatedBy(), viewer)) {
            throw notFound("VERSION_NOT_FOUND", "版本不存在");
        }
        return record;
    }

    public SoftwareVersion requirePublishedVersion(UUID id) {
        var record = versions.findById(id)
                .orElseThrow(() -> notFound("VERSION_NOT_FOUND", "版本不存在"));
        if (record.getStatus() != ContentStatus.PUBLISHED) {
            throw notFound("VERSION_NOT_FOUND", "版本不存在");
        }
        var parent = series.findById(record.getSeriesId())
                .orElseThrow(() -> notFound("VERSION_NOT_FOUND", "版本不存在"));
        if (parent.getStatus() != ContentStatus.PUBLISHED) {
            throw notFound("VERSION_NOT_FOUND", "版本不存在");
        }
        return record;
    }

    private static ApiException notFound(String code, String message) {
        return new ApiException(HttpStatus.NOT_FOUND, code, message);
    }
}
