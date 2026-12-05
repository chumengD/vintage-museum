package cn.digitalmemory.museum.auth;

import java.io.IOException;
import java.util.Map;
import cn.digitalmemory.museum.common.ApiErrorWriter;
import cn.digitalmemory.museum.config.RegistrationProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * 所有 /api 写请求的统一来源检查：Origin 白名单 + X-App-Request。
 * OPTIONS 只校验 Origin，供浏览器预检使用。
 */
public class AuthRequestProtectionFilter extends OncePerRequestFilter {
    private final RegistrationProperties properties;
    private final IpRateLimiter registrationLimiter;
    private final IpRateLimiter loginLimiter;
    private final IpRateLimiter verificationLimiter;
    private final ApiErrorWriter errors;

    public AuthRequestProtectionFilter(RegistrationProperties properties, IpRateLimiter registrationLimiter,
                                        IpRateLimiter loginLimiter, IpRateLimiter verificationLimiter,
                                        ApiErrorWriter errors) {
        this.properties = properties;
        this.registrationLimiter = registrationLimiter;
        this.loginLimiter = loginLimiter;
        this.verificationLimiter = verificationLimiter;
        this.errors = errors;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !ApiRequestPolicy.isApiRequest(request)
                || "GET".equals(request.getMethod())
                || "HEAD".equals(request.getMethod());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var method = request.getMethod();
        var origin = request.getHeader("Origin");
        boolean allowedOrigin = origin != null && properties.allowedOrigins().contains(origin);
        boolean preflight = "OPTIONS".equals(method);
        if (!allowedOrigin
                || (!preflight && !"museum-web".equals(request.getHeader("X-App-Request")))) {
            if (allowedOrigin) { allowErrorResponse(origin, response); }
            errors.write(response, 403, "REQUEST_FORBIDDEN", "请求来源或必要请求头不合法", Map.of());
            return;
        }
        if ("POST".equals(method)) {
            var path = request.getServletPath();
            boolean login = path.equals("/api/auth/login");
            boolean verification = path.equals("/api/auth/email-verification/request");
            if (login || path.equals("/api/auth/register") || verification) {
                var limiter = login ? loginLimiter : verification ? verificationLimiter : registrationLimiter;
                // 不采信任意客户端可伪造的 X-Forwarded-For。
                var decision = limiter.acquire(request.getRemoteAddr());
                if (!decision.allowed()) {
                    allowErrorResponse(origin, response);
                    response.setHeader("Retry-After", Long.toString(decision.retryAfterSeconds()));
                    var code = login ? "LOGIN_RATE_LIMITED"
                            : verification ? "EMAIL_CODE_RATE_LIMITED" : "REGISTER_RATE_LIMITED";
                    errors.write(response, 429, code, "请求过于频繁，请稍后重试", Map.of());
                    return;
                }
            }
        }
        chain.doFilter(request, response);
    }

    private void allowErrorResponse(String origin, HttpServletResponse response) {
        response.setHeader("Access-Control-Allow-Origin", origin);
        response.setHeader("Access-Control-Allow-Credentials", "true");
        response.setHeader("Access-Control-Expose-Headers", "X-Request-Id, Retry-After");
        response.addHeader("Vary", "Origin");
    }
}
