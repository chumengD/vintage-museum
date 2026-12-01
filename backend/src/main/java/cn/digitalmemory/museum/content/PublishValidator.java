package cn.digitalmemory.museum.content;

import cn.digitalmemory.museum.series.SoftwareSeries;
import cn.digitalmemory.museum.version.SoftwareVersion;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 发布五项校验与草稿箱 missingFields 的唯一口径。
 * 只做纯校验，不查询数据库；唯一性/截图数量由调用方补齐。
 */
public final class PublishValidator {
    private PublishValidator() {}

    public static LinkedHashMap<String, String> seriesMissing(SoftwareSeries record) {
        var missing = new LinkedHashMap<String, String>();
        if (blank(record.getName()) || record.getName().length() > 100) {
            missing.put("name", "请填写 1～100 字的系列名称");
        }
        if (blank(record.getDescription())) {
            missing.put("description", "请填写系列简介");
        }
        if (blank(record.getCategory())) {
            missing.put("category", "请选择软件分类");
        }
        if (record.getPlatforms().isEmpty()) {
            missing.put("platforms", "请至少选择一个平台");
        }
        return missing;
    }

    public static LinkedHashMap<String, String> versionMissing(SoftwareVersion record,
                                                               SoftwareSeries parent,
                                                               long screenshotCount) {
        var missing = new LinkedHashMap<String, String>();
        numberMissing(record, missing);
        dateMissing(record, missing);
        if (blank(record.getPlatform()) || parent.getPlatforms().isEmpty()
                || !parent.getPlatforms().contains(record.getPlatform())) {
            missing.put("platform", "请选择所属系列支持的平台");
        }
        if (record.getIconChoice() == IconChoice.UPLOAD) {
            missing.put("icon", "请先上传版本自定义图标");
        }
        if (!record.isScreenshotsOmitted() && screenshotCount == 0) {
            missing.put("screenshots", "请上传至少一张截图，或明确暂缺");
        }
        return missing;
    }

    private static void numberMissing(SoftwareVersion record, Map<String, String> missing) {
        switch (record.getNumberStatus()) {
            case EXACT -> {
                if (blank(record.getVersionNumber())) {
                    missing.put("versionNumber", "请填写精确版本号");
                }
                if (!blank(record.getNumberText())) {
                    missing.put("versionNumber", "精确版本号与版本号文本只能二选一");
                }
            }
            case RANGE -> {
                if (blank(record.getNumberText())) {
                    missing.put("versionNumber", "请填写版本号范围");
                }
                if (!blank(record.getVersionNumber())) {
                    missing.put("versionNumber", "版本号范围与精确版本号只能二选一");
                }
            }
            case UNKNOWN -> {
                if (!blank(record.getVersionNumber()) || !blank(record.getNumberText())) {
                    missing.put("versionNumber", "版本号未知时请勿填写版本号");
                }
            }
        }
    }

    private static void dateMissing(SoftwareVersion record, Map<String, String> missing) {
        switch (record.getDateStatus()) {
            case EXACT -> {
                if (record.getReleaseDate() == null) {
                    missing.put("releaseDate", "请填写精确发布日期");
                }
                if (!blank(record.getReleaseDateText())) {
                    missing.put("releaseDate", "精确日期与日期文本只能二选一");
                }
            }
            case RANGE -> {
                if (blank(record.getReleaseDateText())) {
                    missing.put("releaseDate", "请填写发布日期范围");
                }
                if (record.getReleaseDate() != null) {
                    missing.put("releaseDate", "日期范围与精确日期只能二选一");
                }
            }
            case UNKNOWN -> {
                if (record.getReleaseDate() != null || !blank(record.getReleaseDateText())) {
                    missing.put("releaseDate", "日期未知时请勿填写日期");
                }
            }
        }
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }
}
