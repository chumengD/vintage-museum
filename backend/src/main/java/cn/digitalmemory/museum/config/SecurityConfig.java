package cn.digitalmemory.museum.config;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import cn.digitalmemory.museum.auth.ApiRequestPolicy;
import cn.digitalmemory.museum.auth.AuthCookies;
import cn.digitalmemory.museum.auth.AuthRequestProtectionFilter;
import cn.digitalmemory.museum.auth.IpRateLimiter;
import cn.digitalmemory.museum.auth.JwtAuthenticationFilter;
import cn.digitalmemory.museum.auth.JwtTokenService;
import cn.digitalmemory.museum.common.ApiErrorWriter;
import cn.digitalmemory.museum.common.ApiException;
import cn.digitalmemory.museum.user.UserRepository;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.http.HttpMethod;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.savedrequest.NullRequestCache;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

@Configuration
@EnableWebSecurity
@EnableConfigurationProperties({RegistrationProperties.class, AuthProperties.class,
        MuseumMailProperties.class, VerificationProperties.class})
public class SecurityConfig {
    private static final String[] PUBLIC_AUTH_POSTS = {
            "/api/auth/register",
            "/api/auth/login",
            "/api/auth/logout",
            "/api/auth/email-verification/request",
            "/api/auth/email-verification/confirm",
            "/api/auth/password-reset/request",
            "/api/auth/password-reset/confirm"
    };

    @Bean
    Clock authClock() { return Clock.systemUTC(); }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new Argon2PasswordEncoder(16, 32, 1, 19456, 2);
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, RegistrationProperties properties,
                                            AuthProperties auth, VerificationProperties verification, Clock clock,
                                            JwtTokenService tokens, AuthCookies cookies, UserRepository users,
                                            ApiErrorWriter errors) throws Exception {
        var cors = new CorsConfiguration();
        cors.setAllowedOrigins(properties.allowedOrigins());
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Content-Type", "X-App-Request"));
        cors.setExposedHeaders(List.of("X-Request-Id", "Retry-After", "Location"));
        cors.setAllowCredentials(true);
        cors.setMaxAge(3600L);
        var corsSource = new UrlBasedCorsConfigurationSource();
        corsSource.registerCorsConfiguration("/api/**", cors);

        var registrationLimiter = new IpRateLimiter(properties.requestsPerMinute(), properties.maxTrackedClients(), clock);
        var loginLimiter = new IpRateLimiter(auth.requestsPerMinute(), auth.maxTrackedClients(), clock);
        var verificationLimiter = new IpRateLimiter(verification.requestsPerMinute(),
                verification.maxTrackedClients(), clock);
        return http
                .cors(config -> config.configurationSource(corsSource))
                // 所有 /api 写请求由前置 Origin + 自定义头检查防护；非 /api 请求仍保留默认 CSRF。
                .csrf(config -> config.ignoringRequestMatchers(ApiRequestPolicy::isApiWrite))
                .addFilterBefore(new AuthRequestProtectionFilter(properties, registrationLimiter, loginLimiter,
                        verificationLimiter, errors), CorsFilter.class)
                .addFilterBefore(new JwtAuthenticationFilter(tokens, cookies, users, errors), AnonymousAuthenticationFilter.class)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .requestCache(config -> config.requestCache(new NullRequestCache()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(requests -> requests
                        .requestMatchers(HttpMethod.POST, PUBLIC_AUTH_POSTS).permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/api/**").permitAll()
                        .requestMatchers("/api/auth/me", "/api/me", "/api/me/**").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/**").permitAll()
                        .requestMatchers(HttpMethod.HEAD, "/api/**").permitAll()
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().denyAll())
                .exceptionHandling(config -> config
                        .authenticationEntryPoint((request, response, exception) -> {
                            if (request.getAttribute(JwtAuthenticationFilter.AUTH_FAILURE_ATTRIBUTE) instanceof ApiException failure) {
                                errors.write(response, failure.status().value(), failure.code(), failure.getMessage(), failure.fieldErrors());
                            } else {
                                errors.write(response, 401, "AUTH_REQUIRED", "请先登录", Map.of());
                            }
                        })
                        .accessDeniedHandler((request, response, exception) ->
                                errors.write(response, 403, "REQUEST_FORBIDDEN", "请求被拒绝", Map.of())))
                .build();
    }
}
