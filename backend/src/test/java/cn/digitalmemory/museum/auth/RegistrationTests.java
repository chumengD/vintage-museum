package cn.digitalmemory.museum.auth;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import cn.digitalmemory.museum.user.User;
import cn.digitalmemory.museum.user.UserRepository;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;

@ActiveProfiles("test")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "museum.registration.requests-per-minute=1000",
        "museum.verification.requests-per-minute=1000",
        "museum.verification.resend-interval=0s"
})
@Import(RecordingMailConfig.class)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class RegistrationTests {
    private static final String ORIGIN = "http://localhost:5173";
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @Value("${local.server.port}")
    private int port;
    @Autowired
    private UserRepository users;
    @Autowired
    private EmailVerificationCodeRepository codes;
    @Autowired
    private RecordingVerificationMailer mailer;
    @Autowired
    private PasswordEncoder encoder;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private ObjectMapper json;

    @BeforeEach
    void clearData() {
        users.deleteAll();
        codes.deleteAll();
        mailer.clear();
    }

    @AfterAll
    void closeClient() { client.close(); }

    @Test
    void createsNormalizedVerifiedUserWithoutLoggingIn() throws Exception {
        var password = " 密码Ab 😀 ";
        var response = register("  Museum_01  ", password, "Museum_Owner@Example.COM");
        assertThat(response.statusCode()).isEqualTo(201);
        assertThat(response.body()).contains("\"username\":\"museum_01\"", "\"id\":",
                        "\"email\":\"museum_owner@example.com\"")
                .doesNotContain("password", "token", "ACTIVE", password, "code");
        assertThat(response.headers().allValues("Set-Cookie")).isEmpty();
        assertThat(response.headers().firstValue("Cache-Control")).contains("no-store");
        assertThat(response.headers().firstValue("Access-Control-Allow-Origin")).contains(ORIGIN);
        var user = users.findByUsername("museum_01").orElseThrow();
        assertThat(user.getStatus()).isEqualTo(User.Status.ACTIVE);
        assertThat(user.getCreatedAt()).isNotNull();
        assertThat(user.getUpdatedAt()).isNotNull();
        assertThat(user.getEmail()).isEqualTo("museum_owner@example.com");
        assertThat(user.getEmailNormalized()).isEqualTo("museum_owner@example.com");
        assertThat(user.getEmailVerifiedAt()).isNotNull();
        assertThat(user.isEmailVerified()).isTrue();
        assertThat(user.getPasswordHash()).startsWith("$argon2id$").isNotEqualTo(password);
        assertThat(encoder.matches(password, user.getPasswordHash())).isTrue();
        assertThat(encoder.matches(password.strip(), user.getPasswordHash())).isFalse();
        var me = client.send(HttpRequest.newBuilder(URI.create(base() + "/api/auth/me")).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(me.statusCode()).isEqualTo(401);
    }

    @Test
    void registeredUserCanLoginWithUsernameAndIsMarkedVerified() throws Exception {
        var password = "1234";
        assertThat(register("museum_02", password, "Member@Example.com").statusCode()).isEqualTo(201);
        var login = sendTo("/api/auth/login", json.writeValueAsString(Map.of(
                "username", "museum_02", "password", password)), "application/json", ORIGIN, "museum-web");
        assertThat(login.statusCode()).isEqualTo(200);
        assertThat(login.body()).contains("\"username\":\"museum_02\"", "\"emailVerified\":true");
        var cookie = login.headers().firstValue("Set-Cookie").orElseThrow();
        var value = cookie.substring(cookie.indexOf('=') + 1, cookie.indexOf(';'));
        var me = client.send(HttpRequest.newBuilder(URI.create(base() + "/api/auth/me"))
                .header("Cookie", AuthCookies.NAME + "=" + value).GET().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(me.statusCode()).isEqualTo(200);
        assertThat(me.body()).contains("\"email\":\"member@example.com\"", "\"emailVerified\":true");
    }

    @ParameterizedTest
    @CsvSource({"1,400", "2,201", "32,201", "33,400"})
    void usernameLengthBoundaries(int length, int status) throws Exception {
        assertThat(register("a".repeat(length), "1234").statusCode()).isEqualTo(status);
        assertThat(users.count()).isEqualTo(status == 201 ? 1 : 0);
    }

    @ParameterizedTest
    @CsvSource({"3,400", "4,201", "64,201", "65,400"})
    void passwordLengthCountsUnicodeCodePoints(int length, int status) throws Exception {
        var password = "😀".repeat(length);
        assertThat(register("user_01", password).statusCode()).isEqualTo(status);
        if (status == 201) {
            assertThat(encoder.matches(password, users.findByUsername("user_01").orElseThrow().getPasswordHash())).isTrue();
        } else { assertThat(users.count()).isZero(); }
    }

    @Test
    void rejectsDuplicateCaseVariantsWithoutChangingPassword() throws Exception {
        assertThat(register("Museum_01", "first-password").statusCode()).isEqualTo(201);
        var hash = users.findByUsername("museum_01").orElseThrow().getPasswordHash();
        var response = register(" MUSEUM_01 ", "other-password");
        assertError(response, 409, "USERNAME_ALREADY_EXISTS");
        assertThat(users.count()).isEqualTo(1);
        assertThat(users.findByUsername("museum_01").orElseThrow().getPasswordHash()).isEqualTo(hash);
    }

    @Test
    void samePasswordUsesIndependentSalts() throws Exception {
        assertThat(register("user_01", "same-password").statusCode()).isEqualTo(201);
        assertThat(register("user_02", "same-password").statusCode()).isEqualTo(201);
        assertThat(users.findByUsername("user_01").orElseThrow().getPasswordHash())
                .isNotEqualTo(users.findByUsername("user_02").orElseThrow().getPasswordHash());
    }

    @Test
    void rejectsDuplicateVerifiedEmailWithoutRevealingItBeforeCode() throws Exception {
        var email = uniqueEmail();
        users.saveAndFlush(new User("existing_email_user", "test-hash", email, email, Instant.now()));
        var response = register("another_user", "1234", email);
        assertError(response, 409, "EMAIL_ALREADY_EXISTS");
        assertThat(users.count()).isEqualTo(1);
    }

    @Test
    void missingBlankAndNullEmailOrCodeAreRejected() throws Exception {
        for (var body : List.of(
                "{\"username\":\"user_01\",\"password\":\"1234\"}",
                "{\"username\":\"user_01\",\"password\":\"1234\",\"email\":null}",
                "{\"username\":\"user_01\",\"password\":\"1234\",\"email\":\"   \"}",
                "{\"username\":\"user_01\",\"password\":\"1234\",\"email\":\"user@example.com\"}",
                "{\"username\":\"user_01\",\"password\":\"1234\",\"email\":\"user@example.com\",\"code\":null}",
                "{\"username\":\"user_01\",\"password\":\"1234\",\"email\":\"user@example.com\",\"code\":\"123\"}")) {
            var response = sendTo("/api/auth/register", body, "application/json", ORIGIN, "museum-web");
            assertError(response, 400, "VALIDATION_ERROR");
            assertThat(response.body()).contains("\"fieldErrors\":");
        }
        assertThat(users.count()).isZero();
    }

    @Test
    void rejectsInvalidOrOversizedEmailOrNonStringEmailWithoutCreatingUser() throws Exception {
        for (var email : List.of("not-an-email", "a@@example.com", "a b@example.com", "a".repeat(255) + "@example.com")) {
            var body = json.writeValueAsString(Map.of("username", "bad_email", "password", "1234",
                    "email", email, "code", "123456"));
            var response = sendTo("/api/auth/register", body, "application/json", ORIGIN, "museum-web");
            assertError(response, 400, "VALIDATION_ERROR");
            assertThat(response.body()).contains("\"email\":");
        }
        assertError(sendTo("/api/auth/register",
                "{\"username\":\"bad_email\",\"password\":\"1234\",\"email\":1234,\"code\":\"123456\"}",
                "application/json", ORIGIN, "museum-web"), 400, "VALIDATION_ERROR");
        assertThat(users.count()).isZero();
    }

    @Test
    void expiredCodeIsRejected() throws Exception {
        var email = uniqueEmail();
        var code = requestCode(email);
        jdbc.update("UPDATE email_verification_codes SET expires_at = ? WHERE email_normalized = ?",
                Timestamp.from(Instant.now().minusSeconds(1)), email);
        assertError(registerWithCode("expired_user", "1234", email, code), 400, "VERIFICATION_CODE_INVALID");
        assertThat(users.count()).isZero();
    }

    @Test
    void usedCodeCannotBeReused() throws Exception {
        var email = uniqueEmail();
        var code = requestCode(email);
        assertThat(registerWithCode("first_user", "1234", email, code).statusCode()).isEqualTo(201);
        assertError(registerWithCode("second_user", "1234", email, code), 400, "VERIFICATION_CODE_INVALID");
        assertThat(users.count()).isEqualTo(1);
    }

    @Test
    void wrongCodeKeepsBothCodeAndAccountAvailable() throws Exception {
        var email = uniqueEmail();
        var code = requestCode(email);
        var wrong = code.equals("000000") ? "111111" : "000000";
        assertError(registerWithCode("wrong_code_user", "1234", email, wrong), 400, "VERIFICATION_CODE_INVALID");
        assertThat(users.count()).isZero();
        assertThat(registerWithCode("wrong_code_user", "1234", email, code).statusCode()).isEqualTo(201);
    }

    @Test
    void newerCodeInvalidatesOlderCode() throws Exception {
        var email = uniqueEmail();
        var first = requestCode(email);
        var second = first;
        // 极小概率两次随机码相同；重新申请直到拿到不同值，避免测试偶发失败。
        for (int i = 0; i < 5 && second.equals(first); i++) {
            second = requestCode(email);
        }
        assertThat(second).isNotEqualTo(first);
        assertError(registerWithCode("stale_code_user", "1234", email, first), 400, "VERIFICATION_CODE_INVALID");
        assertThat(registerWithCode("stale_code_user", "1234", email, second).statusCode()).isEqualTo(201);
    }

    @Test
    void fiveWrongAttemptsExhaustTheCode() throws Exception {
        var email = uniqueEmail();
        var code = requestCode(email);
        var wrong = code.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) {
            assertError(registerWithCode("attempt_user_" + i, "1234", email, wrong), 400, "VERIFICATION_CODE_INVALID");
        }
        assertError(registerWithCode("attempt_user_final", "1234", email, code), 400, "VERIFICATION_CODE_INVALID");
        assertThat(users.count()).isZero();
    }

    @Test
    void invalidInputsNeverCreateUsersOrEchoPasswords() throws Exception {
        for (var body : List.of("{}", "null", "{", "{\"username\":null,\"password\":null}",
                "{\"username\":1234,\"password\":\"private-password\"}",
                "{\"username\":\"good_user\",\"password\":1234}",
                json.writeValueAsString(Map.of("username", "中文", "password", "private-password")),
                json.writeValueAsString(Map.of("username", "a b", "password", "private-password")),
                json.writeValueAsString(Map.of("username", "good_user", "password", "private-password",
                        "status", "ACTIVE")))) {
            var response = sendTo("/api/auth/register", body, "application/json", ORIGIN, "museum-web");
            assertError(response, 400, "VALIDATION_ERROR");
            assertThat(response.body()).doesNotContain("private-password");
        }
        assertThat(users.count()).isZero();
        assertThat(register("valid_user", "1234").statusCode()).isEqualTo(201);
    }

    @Test
    void rejectsUnsupportedMediaType() throws Exception {
        assertError(sendTo("/api/auth/register", "username=some_user&password=1234",
                "application/x-www-form-urlencoded", ORIGIN, "museum-web"), 415, "UNSUPPORTED_MEDIA_TYPE");
        assertThat(users.count()).isZero();
    }

    @Test
    void sourceAndCustomHeaderAreRequired() throws Exception {
        var body = json.writeValueAsString(Map.of("username", "some_user", "password", "1234"));
        assertError(sendTo("/api/auth/register", body, "application/json", null, "museum-web"),
                403, "REQUEST_FORBIDDEN");
        assertError(sendTo("/api/auth/register", body, "application/json", "http://evil.example", "museum-web"),
                403, "REQUEST_FORBIDDEN");
        var missingHeader = sendTo("/api/auth/register", body, "application/json", ORIGIN, null);
        assertError(missingHeader, 403, "REQUEST_FORBIDDEN");
        assertThat(missingHeader.headers().firstValue("Access-Control-Allow-Origin")).contains(ORIGIN);
        assertThat(users.count()).isZero();
    }

    @Test
    void browserPreflightAllowsOnlyConfiguredOrigin() throws Exception {
        var request = HttpRequest.newBuilder(URI.create(base() + "/api/auth/register"))
                .header("Origin", ORIGIN).header("Access-Control-Request-Method", "POST")
                .header("Access-Control-Request-Headers", "content-type,x-app-request")
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build();
        var response = client.send(request, HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Access-Control-Allow-Origin")).contains(ORIGIN);
        assertThat(response.headers().firstValue("Access-Control-Allow-Credentials")).contains("true");
        assertThat(users.count()).isZero();
    }

    @Test
    void concurrentRegistrationsCreateExactlyOneUser() throws Exception {
        var firstEmail = uniqueEmail();
        var secondEmail = uniqueEmail();
        var firstCode = requestCode(firstEmail);
        var secondCode = requestCode(secondEmail);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var ready = new CountDownLatch(2);
            var start = new CountDownLatch(1);
            var tasks = List.of(Map.entry(firstEmail, firstCode), Map.entry(secondEmail, secondCode))
                    .stream().map(pair -> executor.submit(() -> {
                        ready.countDown();
                        if (!start.await(10, java.util.concurrent.TimeUnit.SECONDS)) {
                            throw new IllegalStateException("Timed out");
                        }
                        return registerWithCode("same_account", "same-password", pair.getKey(), pair.getValue())
                                .statusCode();
                    })).toList();
            assertThat(ready.await(10, java.util.concurrent.TimeUnit.SECONDS)).isTrue();
            start.countDown();
            assertThat(List.of(tasks.get(0).get(20, java.util.concurrent.TimeUnit.SECONDS),
                    tasks.get(1).get(20, java.util.concurrent.TimeUnit.SECONDS))).containsExactlyInAnyOrder(201, 409);
        }
        assertThat(users.count()).isEqualTo(1);
    }

    private HttpResponse<String> register(String username, String password) throws Exception {
        return register(username, password, uniqueEmail());
    }

    private HttpResponse<String> register(String username, String password, String email) throws Exception {
        return registerWithCode(username, password, email, requestCode(email));
    }

    private HttpResponse<String> registerWithCode(String username, String password, String email, String code)
            throws Exception {
        var body = new LinkedHashMap<String, Object>();
        body.put("username", username);
        body.put("password", password);
        body.put("email", email);
        body.put("code", code);
        return sendTo("/api/auth/register", json.writeValueAsString(body), "application/json", ORIGIN, "museum-web");
    }

    private String requestCode(String email) throws Exception {
        var response = sendTo("/api/auth/email-verification/request",
                json.writeValueAsString(Map.of("email", email)), "application/json", ORIGIN, "museum-web");
        assertThat(response.statusCode()).isEqualTo(202);
        var code = mailer.codeFor(email);
        assertThat(code).as("验证码应已发送到 " + email).isNotNull();
        return code;
    }

    private HttpResponse<String> sendTo(String path, String body, String contentType, String origin, String appHeader)
            throws Exception {
        var request = HttpRequest.newBuilder(URI.create(base() + path))
                .timeout(Duration.ofSeconds(15)).header("Content-Type", contentType);
        if (origin != null) { request.header("Origin", origin); }
        if (appHeader != null) { request.header("X-App-Request", appHeader); }
        return client.send(request.POST(HttpRequest.BodyPublishers.ofString(body)).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    private void assertError(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(response.body()).contains("\"code\":\"" + code + "\"", "\"requestId\":")
                .doesNotContain("stackTrace", "password_hash", "verification_code");
        assertThat(response.headers().firstValue("X-Request-Id")).isPresent();
        assertThat(response.headers().allValues("Set-Cookie")).isEmpty();
    }

    private String uniqueEmail() { return "user-" + UUID.randomUUID() + "@example.com"; }

    private String base() { return "http://127.0.0.1:" + port; }
}
