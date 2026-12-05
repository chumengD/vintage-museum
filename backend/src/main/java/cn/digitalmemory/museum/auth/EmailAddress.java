package cn.digitalmemory.museum.auth;

import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/** 邮箱规范化与基础格式校验；不使用会接受本地域名的宽松实现。 */
public final class EmailAddress {
    private static final Pattern PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private EmailAddress() {}

    public static String normalize(String raw) {
        return raw == null ? null : raw.strip().toLowerCase(Locale.ROOT);
    }

    public static boolean isValid(String normalized) {
        if (normalized == null || normalized.length() < 3 || normalized.length() > 254) { return false; }
        if (!PATTERN.matcher(normalized).matches()) { return false; }
        String local = normalized.substring(0, normalized.indexOf('@'));
        return local.length() <= 64;
    }

    public static String require(String raw, String field, Map<String, String> fields) {
        String normalized = normalize(raw);
        if (normalized == null || normalized.isEmpty()) {
            fields.put(field, "邮箱不能为空");
            return null;
        }
        if (!isValid(normalized)) {
            fields.put(field, "邮箱格式不正确");
            return null;
        }
        return normalized;
    }
}
