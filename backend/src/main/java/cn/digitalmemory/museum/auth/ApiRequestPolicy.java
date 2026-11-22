package cn.digitalmemory.museum.auth;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;

/**
 * 所有 /api 写请求的唯一判定。
 * CSRF 豁免、来源检查和必要请求头校验共用这里，避免多份路径清单漂移。
 */
public final class ApiRequestPolicy {
    private static final Set<String> SAFE_METHODS = Set.of("GET", "HEAD", "OPTIONS");

    private ApiRequestPolicy() {}

    public static boolean isApiPath(String path) {
        return path != null && (path.equals("/api") || path.startsWith("/api/"));
    }

    public static boolean isApiRequest(HttpServletRequest request) {
        return isApiPath(request.getServletPath());
    }

    public static boolean isApiWrite(HttpServletRequest request) {
        return isApiRequest(request) && !SAFE_METHODS.contains(request.getMethod());
    }
}
