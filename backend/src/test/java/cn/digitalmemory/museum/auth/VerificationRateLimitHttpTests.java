package cn.digitalmemory.museum.auth;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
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
        "museum.verification.requests-per-minute=2"
})
@Import(RecordingMailConfig.class)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class VerificationRateLimitHttpTests {
    private static final String ORIGIN = "http://localhost:5173";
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
    void thirdRequestFromOneClientInTheSameMinuteIsRejected() throws Exception {
        assertThat(request("one@example.com").statusCode()).isEqualTo(202);
        assertThat(request("two@example.com").statusCode()).isEqualTo(202);
        var third = request("three@example.com");
        assertThat(third.statusCode()).isEqualTo(429);
        assertThat(third.body()).contains("\"code\":\"EMAIL_CODE_RATE_LIMITED\"");
        assertThat(third.headers().firstValue("Retry-After")).isPresent();
        assertThat(codes.count()).isEqualTo(2);
    }

    private HttpResponse<String> request(String email) throws Exception {
        var request = HttpRequest.newBuilder(URI.create(base() + "/api/auth/email-verification/request"))
                .timeout(Duration.ofSeconds(10))
                .header("Content-Type", "application/json")
                .header("Origin", ORIGIN)
                .header("X-App-Request", "museum-web")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("email", email))))
                .build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private String base() { return "http://127.0.0.1:" + port; }
}
