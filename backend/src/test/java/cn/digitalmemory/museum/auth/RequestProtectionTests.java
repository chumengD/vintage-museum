package cn.digitalmemory.museum.auth;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Set;
import cn.digitalmemory.museum.user.User;
import cn.digitalmemory.museum.user.UserRepository;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import static org.assertj.core.api.Assertions.assertThat;

@ActiveProfiles("test")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "museum.auth.requests-per-minute=1000",
        "museum.registration.requests-per-minute=1000",
        "spring.datasource.url=jdbc:h2:mem:museum-protection-test;DB_CLOSE_DELAY=-1"
})
@Import({RequestProtectionTests.TimeConfiguration.class, RequestProtectionTests.WriteControllerConfiguration.class})
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class RequestProtectionTests {
    private static final String ORIGIN = "http://localhost:5173";

    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    @Value("${local.server.port}") private int port;
    @Autowired private UserRepository users;
    @Autowired private JwtTokenService tokens;
    @Autowired private MutableClock clock;
    @Autowired private RequestMappingHandlerMapping mappings;
    private String cookie;

    @BeforeEach
    void prepareUser() {
        clock.now = Instant.parse("2026-11-01T00:00:00Z");
        users.deleteAll();
        var user = users.saveAndFlush(new User("protection_user", "unused-test-hash", null));
        cookie = AuthCookies.NAME + "=" + tokens.issue(user.getId()).value();
    }

    @AfterAll
    void closeClient() { client.close(); }

    @Test
    void patchAndDeleteWithoutOriginOrHeaderAreRejected() throws Exception {
        var noOrigin = send("PATCH", "/api/test/protected", cookie, null, "museum-web");
        assertError(noOrigin, 403, "REQUEST_FORBIDDEN");
        var noHeader = send("DELETE", "/api/test/protected", cookie, ORIGIN, null);
        assertError(noHeader, 403, "REQUEST_FORBIDDEN");
    }

    @Test
    void patchAndDeleteWorkWithSourceAndCookie() throws Exception {
        assertThat(send("PATCH", "/api/test/protected", cookie, ORIGIN, "museum-web").statusCode()).isEqualTo(204);
        assertThat(send("DELETE", "/api/test/protected", cookie, ORIGIN, "museum-web").statusCode()).isEqualTo(204);
    }

    @Test
    void protectedWriteWithBadCookieReturnsTokenInvalid() throws Exception {
        var response = send("PATCH", "/api/test/protected", AuthCookies.NAME + "=bad.jwt", ORIGIN, "museum-web");
        assertError(response, 401, "TOKEN_INVALID");
    }

    @Test
    void protectedWriteWithoutCookieReturnsAuthRequired() throws Exception {
        var response = send("PATCH", "/api/test/protected", null, ORIGIN, "museum-web");
        assertError(response, 401, "AUTH_REQUIRED");
    }

    @Test
    void expiredCookieDoesNotBlockPublicGetButBlocksMe() throws Exception {
        clock.now = clock.now.plusSeconds(1801);
        var publicResponse = send("GET", "/api/series", cookie, null, null);
        assertThat(publicResponse.statusCode()).isEqualTo(200);
        var me = send("GET", "/api/auth/me", cookie, null, null);
        assertError(me, 401, "TOKEN_EXPIRED");
    }

    @Test
    void preflightAllowsPatchDeleteAndUnregisteredPaths() throws Exception {
        var patch = preflight("/api/test/protected", "PATCH");
        assertThat(patch.statusCode()).isEqualTo(200);
        assertThat(patch.headers().firstValue("Access-Control-Allow-Methods").orElse("")).contains("PATCH");
        var delete = preflight("/api/test/protected", "DELETE");
        assertThat(delete.statusCode()).isEqualTo(200);
        assertThat(delete.headers().firstValue("Access-Control-Allow-Methods").orElse("")).contains("DELETE");
        var favorites = preflight("/api/me/favorites", "GET");
        assertThat(favorites.statusCode()).isEqualTo(200);
        assertThat(favorites.headers().firstValue("Access-Control-Allow-Origin")).contains(ORIGIN);
    }

    @Test
    void allUnsafeMappingsLiveUnderApi() {
        var safe = Set.of(RequestMethod.GET, RequestMethod.HEAD, RequestMethod.OPTIONS);
        mappings.getHandlerMethods().forEach((info, handler) -> {
            var methods = info.getMethodsCondition().getMethods();
            boolean unsafe = methods.isEmpty() || methods.stream().anyMatch(method -> !safe.contains(method));
            if (!unsafe || info.getPatternValues().contains("/error")) { return; }
            assertThat(info.getPatternValues()).allMatch(path -> path.startsWith("/api/"));
        });
    }

    private HttpResponse<String> send(String method, String path, String cookieValue, String origin, String appHeader)
            throws Exception {
        var builder = HttpRequest.newBuilder(URI.create(base() + path)).timeout(Duration.ofSeconds(10));
        if (cookieValue != null) { builder.header("Cookie", cookieValue); }
        if (origin != null) { builder.header("Origin", origin); }
        if (appHeader != null) { builder.header("X-App-Request", appHeader); }
        return client.send(builder.method(method, HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> preflight(String path, String requestMethod) throws Exception {
        var request = HttpRequest.newBuilder(URI.create(base() + path))
                .header("Origin", ORIGIN)
                .header("Access-Control-Request-Method", requestMethod)
                .header("Access-Control-Request-Headers", "content-type,x-app-request")
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private static void assertError(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(response.body()).contains("\"code\":\"" + code + "\"");
    }

    private String base() { return "http://127.0.0.1:" + port; }

    @TestConfiguration
    static class TimeConfiguration {
        @Bean @Primary MutableClock testClock() { return new MutableClock(); }
    }

    @TestConfiguration
    static class WriteControllerConfiguration {
        @Bean TestWriteController testWriteController() { return new TestWriteController(); }
    }

    @RestController
    static class TestWriteController {
        @PatchMapping("/api/test/protected")
        ResponseEntity<Void> patch() { return ResponseEntity.noContent().build(); }

        @DeleteMapping("/api/test/protected")
        ResponseEntity<Void> delete() { return ResponseEntity.noContent().build(); }
    }

    static class MutableClock extends Clock {
        volatile Instant now = Instant.parse("2026-11-01T00:00:00Z");
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }
}
