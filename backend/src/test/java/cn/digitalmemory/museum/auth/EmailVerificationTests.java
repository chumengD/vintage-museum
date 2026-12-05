package cn.digitalmemory.museum.auth;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;

@ActiveProfiles("test")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "museum.verification.requests-per-minute=1000"
})
@Import(RecordingMailConfig.class)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class EmailVerificationTests {
    private static final String ORIGIN = "http://localhost:5173";
    private static final String REQUEST_PATH = "/api/auth/email-verification/request";
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @Value("${local.server.port}")
    private int port;
    @Autowired
    private EmailVerificationCodeRepository codes;
    @Autowired
    private RecordingVerificationMailer mailer;
    @Autowired
    private ObjectMapper json;

    @BeforeEach
    void clearData() {
        codes.deleteAll();
        mailer.clear();
    }

    @AfterAll
    void closeClient() { client.close(); }

    @Test
    void returnsGenericAcceptedResponseAndSendsSixDigitCode() throws Exception {
        var email = "User@Example.com";
        var response = request(email);
        assertThat(response.statusCode()).isEqualTo(202);
        assertThat(response.body()).contains("\"expiresInSeconds\":600", "\"resendAfterSeconds\":60")
                .doesNotContain("devCode", "codeHash", "123456");
        assertThat(response.headers().firstValue("Cache-Control")).contains("no-store");
        assertThat(response.headers().firstValue("Access-Control-Allow-Origin")).contains(ORIGIN);
        assertThat(mailer.codeFor(email)).matches("\\d{6}");
        assertThat(codes.count()).isEqualTo(1);
        assertThat(codes.findAll().getFirst().getEmailNormalized()).isEqualTo("user@example.com");
    }

    @Test
    void sameEmailImmediatelyIsRateLimitedButOtherEmailIsAccepted() throws Exception {
        assertThat(request("person@example.com").statusCode()).isEqualTo(202);
        var second = request(" PERSON@Example.com ");
        assertThat(second.statusCode()).isEqualTo(429);
        assertThat(second.body()).contains("\"code\":\"EMAIL_CODE_RATE_LIMITED\"",
                "\"retryAfterSeconds\":");
        assertThat(second.headers().firstValue("Retry-After")).isPresent();
        assertThat(request("other@example.com").statusCode()).isEqualTo(202);
        assertThat(codes.count()).isEqualTo(2);
    }

    @Test
    void rejectsMissingMalformedAndOversizedEmail() throws Exception {
        for (var email : List.of("", "not-an-email", "a@@example.com", "a b@example.com",
                "a".repeat(255) + "@example.com")) {
            var response = request(email);
            assertThat(response.statusCode()).isEqualTo(400);
            assertThat(response.body()).contains("\"code\":\"VALIDATION_ERROR\"", "\"email\":");
        }
        assertThat(codes.count()).isZero();
    }

    @Test
    void missingEmailFieldIsRejectedAsBadRequest() throws Exception {
        var response = send("{}");
        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(response.body()).contains("\"code\":\"VALIDATION_ERROR\"", "\"email\":");
    }

    private HttpResponse<String> request(String email) throws Exception {
        return send(json.writeValueAsString(Map.of("email", email)));
    }

    private HttpResponse<String> send(String body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create(base() + REQUEST_PATH))
                .timeout(Duration.ofSeconds(10))
                .header("Content-Type", "application/json")
                .header("Origin", ORIGIN)
                .header("X-App-Request", "museum-web")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private String base() { return "http://127.0.0.1:" + port; }
}
