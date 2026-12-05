package cn.digitalmemory.museum.draft;

import cn.digitalmemory.museum.auth.JwtTokenService;
import cn.digitalmemory.museum.comment.CommentRepository;
import cn.digitalmemory.museum.favorite.FavoriteRepository;
import cn.digitalmemory.museum.revision.RevisionRepository;
import cn.digitalmemory.museum.screenshot.ScreenshotRepository;
import cn.digitalmemory.museum.series.SeriesRepository;
import cn.digitalmemory.museum.user.*;
import cn.digitalmemory.museum.version.VersionRepository;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.assertThat;

@ActiveProfiles("test")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "spring.datasource.url=jdbc:h2:mem:draft-test;DB_CLOSE_DELAY=-1",
    "museum.storage.series-icons=./target/test-draft-icons"})
class DraftTests {
    @Value("${local.server.port}") int port;
    @Autowired UserRepository users;
    @Autowired SeriesRepository series;
    @Autowired VersionRepository versions;
    @Autowired ScreenshotRepository screenshots;
    @Autowired CommentRepository comments;
    @Autowired FavoriteRepository favorites;
    @Autowired RevisionRepository revisions;
    @Autowired JwtTokenService tokens;
    @Autowired ObjectMapper json;
    HttpClient client;
    String ownerCookie;
    String otherCookie;
    UUID ownerId;

    @BeforeEach void setup() {
        client = HttpClient.newHttpClient();
        screenshots.deleteAll();
        comments.deleteAll();
        favorites.deleteAll();
        revisions.deleteAll();
        versions.deleteAll();
        series.deleteAll();
        users.deleteAll();
        var owner = users.saveAndFlush(new User("draft_owner", "unused-test-hash", null));
        var other = users.saveAndFlush(new User("draft_other", "unused-test-hash", null));
        ownerId = owner.getId();
        ownerCookie = cookie(owner.getId());
        otherCookie = cookie(other.getId());
    }

    @AfterEach void close() { client.close(); }

    String cookie(UUID userId) { return "museum_access_token=" + tokens.issue(userId).value(); }
    String base() { return "http://127.0.0.1:" + port; }

    HttpResponse<byte[]> json(String method, String path, String cookie, String body) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create(base() + path))
                .header("Origin", "http://localhost:5173")
                .header("X-App-Request", "museum-web")
                .header("Content-Type", "application/json");
        if (cookie != null) builder.header("Cookie", cookie);
        var publisher = body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8);
        return client.send(builder.method(method, publisher).build(), HttpResponse.BodyHandlers.ofByteArray());
    }

    HttpResponse<byte[]> createSeries(String metadata, String cookie) throws Exception {
        var body = new ByteArrayOutputStream();
        body.write(("--test-boundary\r\nContent-Disposition: form-data; name=\"metadata\"\r\n"
                + "Content-Type: application/json\r\n\r\n" + metadata + "\r\n").getBytes(StandardCharsets.UTF_8));
        body.write("--test-boundary--\r\n".getBytes(StandardCharsets.UTF_8));
        var request = HttpRequest.newBuilder(URI.create(base() + "/api/series"))
                .header("Content-Type", "multipart/form-data; boundary=test-boundary")
                .header("Origin", "http://localhost:5173")
                .header("X-App-Request", "museum-web");
        if (cookie != null) request.header("Cookie", cookie);
        return client.send(request.POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())).build(),
                HttpResponse.BodyHandlers.ofByteArray());
    }

    JsonNode createPublishedSeries() throws Exception {
        var response = createSeries("{\"name\":\"QQ\",\"description\":\"聊天软件\","
                + "\"category\":\"INSTANT_MESSAGING\",\"platforms\":[\"WINDOWS\",\"ANDROID\"]}", ownerCookie);
        assertThat(response.statusCode()).isEqualTo(201);
        return json.readTree(response.body()).get("series");
    }

    @Test void draftSeriesPublishesAfterMissingFieldsAreFilled() throws Exception {
        var created = createSeries("{\"name\":\"草稿系列\",\"status\":\"DRAFT\"}", ownerCookie);
        assertThat(created.statusCode()).isEqualTo(201);
        var draft = json.readTree(created.body()).get("series");
        var id = draft.get("id").asText();
        assertThat(draft.get("status").asText()).isEqualTo("DRAFT");
        assertThat(draft.get("description").isNull()).isTrue();

        assertThat(json("GET", "/api/series/" + id, null, null).statusCode()).isEqualTo(404);
        assertThat(json("GET", "/api/series/" + id, otherCookie, null).statusCode()).isEqualTo(404);
        assertThat(json("GET", "/api/series/" + id, ownerCookie, null).statusCode()).isEqualTo(200);

        var drafts = json.readTree(json("GET", "/api/me/drafts", ownerCookie, null).body());
        assertThat(drafts.get("totalElements").asInt()).isEqualTo(1);
        var item = drafts.get("items").get(0);
        assertThat(item.get("targetType").asText()).isEqualTo("SERIES");
        assertThat(item.get("title").asText()).isEqualTo("草稿系列");
        assertThat(texts(item.get("missingFields"))).containsExactly("description", "category", "platforms");

        var incomplete = json("POST", "/api/series/" + id + "/publish", ownerCookie, null);
        assertThat(incomplete.statusCode()).isEqualTo(400);
        assertThat(json.readTree(incomplete.body()).get("code").asText()).isEqualTo("DRAFT_INCOMPLETE");
        assertThat(json("POST", "/api/series/" + id + "/publish", otherCookie, null).statusCode()).isEqualTo(404);

        assertThat(json("PATCH", "/api/series/" + id, ownerCookie,
                "{\"description\":\"说明\",\"category\":\"OTHER\",\"platforms\":[\"WINDOWS\"]}").statusCode())
                .isEqualTo(200);
        var published = json("POST", "/api/series/" + id + "/publish", ownerCookie, null);
        assertThat(published.statusCode()).isEqualTo(200);
        assertThat(json.readTree(published.body()).get("series").get("status").asText()).isEqualTo("PUBLISHED");
        assertThat(json("GET", "/api/series/" + id, null, null).statusCode()).isEqualTo(200);
        assertThat(json.readTree(json("GET", "/api/series", null, null).body()).get("totalElements").asInt()).isEqualTo(1);
        assertThat(json.readTree(json("GET", "/api/me/drafts", ownerCookie, null).body())
                .get("totalElements").asInt()).isZero();
    }

    @Test void publishingDraftSeriesRejectsNormalizedNameConflict() throws Exception {
        createPublishedSeries();
        var created = createSeries("{\"name\":\"ＱＱ\",\"status\":\"DRAFT\"}", ownerCookie);
        var id = json.readTree(created.body()).get("series").get("id").asText();
        assertThat(json("PATCH", "/api/series/" + id, ownerCookie,
                "{\"description\":\"说明\",\"category\":\"OTHER\",\"platforms\":[\"WINDOWS\"]}").statusCode())
                .isEqualTo(200);

        var conflict = json("POST", "/api/series/" + id + "/publish", ownerCookie, null);
        assertThat(conflict.statusCode()).isEqualTo(409);
        var body = json.readTree(conflict.body());
        assertThat(body.get("code").asText()).isEqualTo("SERIES_ALREADY_EXISTS");
        assertThat(body.get("details").get("existingSeriesName").asText()).isEqualTo("QQ");
        assertThat(body.get("details").get("existingSeriesId").asText())
                .isEqualTo(series.findByPublishedNormalizedName("qq").orElseThrow().getId().toString());
    }

    @Test void draftVersionRequiresParentPublishAndCompletesFiveItems() throws Exception {
        var parent = createPublishedSeries();
        var seriesId = parent.get("id").asText();

        var created = json("POST", "/api/series/" + seriesId + "/versions", ownerCookie,
                "{\"status\":\"DRAFT\",\"platform\":\"WINDOWS\"}");
        assertThat(created.statusCode()).isEqualTo(201);
        var draft = json.readTree(created.body()).get("version");
        var versionId = draft.get("id").asText();
        assertThat(draft.get("status").asText()).isEqualTo("DRAFT");
        assertThat(draft.get("versionNumber").isNull()).isTrue();
        assertThat(json("GET", "/api/versions/" + versionId, null, null).statusCode()).isEqualTo(404);
        assertThat(json("GET", "/api/versions/" + versionId, otherCookie, null).statusCode()).isEqualTo(404);
        assertThat(json("GET", "/api/versions/" + versionId, ownerCookie, null).statusCode()).isEqualTo(200);

        var drafts = json.readTree(json("GET", "/api/me/drafts?target=VERSION", ownerCookie, null).body());
        assertThat(drafts.get("totalElements").asInt()).isEqualTo(1);
        var missing = texts(drafts.get("items").get(0).get("missingFields"));
        assertThat(missing).contains("versionNumber", "screenshots");
        assertThat(drafts.get("items").get(0).get("series").get("name").asText()).isEqualTo("QQ");

        assertThat(json("POST", "/api/versions/" + versionId + "/publish", ownerCookie, null).statusCode())
                .isEqualTo(400);
        assertThat(json("PATCH", "/api/versions/" + versionId, ownerCookie,
                "{\"versionNumber\":\"9.9\",\"dateStatus\":\"UNKNOWN\",\"screenshotsOmitted\":true}").statusCode())
                .isEqualTo(200);
        var published = json("POST", "/api/versions/" + versionId + "/publish", ownerCookie, null);
        assertThat(published.statusCode()).isEqualTo(200);
        assertThat(json.readTree(published.body()).get("version").get("status").asText()).isEqualTo("PUBLISHED");
        assertThat(json("GET", "/api/versions/" + versionId, null, null).statusCode()).isEqualTo(200);
        assertThat(json.readTree(json("GET", "/api/series/" + seriesId + "/versions", null, null).body())
                .get("items").size()).isEqualTo(1);
    }

    @Test void draftSubresourcesAndStatsStayPrivateUntilPublish() throws Exception {
        var parent = createPublishedSeries();
        var seriesId = parent.get("id").asText();
        var draft = json.readTree(json("POST", "/api/series/" + seriesId + "/versions", ownerCookie,
                "{\"status\":\"DRAFT\",\"platform\":\"WINDOWS\"}").body()).get("version");
        var versionId = draft.get("id").asText();

        assertThat(json("GET", "/api/versions/" + versionId + "/comments", null, null).statusCode()).isEqualTo(404);
        assertThat(json("GET", "/api/versions/" + versionId + "/revisions", null, null).statusCode()).isEqualTo(404);
        assertThat(json("GET", "/api/versions/" + versionId + "/revisions", ownerCookie, null).statusCode()).isEqualTo(200);
        assertThat(json("PUT", "/api/versions/" + versionId + "/favorite", ownerCookie, null).statusCode()).isEqualTo(404);
        assertThat(json("POST", "/api/versions/" + versionId + "/comments", ownerCookie,
                "{\"content\":\"test\"}").statusCode()).isEqualTo(404);
        assertThat(new String(json("GET", "/api/users/" + ownerId + "/contributions", null, null).body(),
                StandardCharsets.UTF_8)).doesNotContain(versionId);
        var mine = json.readTree(json("GET", "/api/me/contributions", ownerCookie, null).body());
        assertThat(json.writeValueAsString(mine)).contains(versionId).contains("\"draft\":true");
    }

    @Test void deletingDraftSeriesAlsoDeletesItsVersions() throws Exception {
        var created = createSeries("{\"name\":\"待删除\",\"status\":\"DRAFT\"}", ownerCookie);
        var seriesId = json.readTree(created.body()).get("series").get("id").asText();
        var version = json("POST", "/api/series/" + seriesId + "/versions", ownerCookie,
                "{\"status\":\"DRAFT\",\"platform\":\"WINDOWS\"}");
        assertThat(version.statusCode()).isEqualTo(201);

        assertThat(json("DELETE", "/api/series/" + seriesId, otherCookie, null).statusCode()).isEqualTo(404);
        assertThat(json("DELETE", "/api/series/" + seriesId, ownerCookie, null).statusCode()).isEqualTo(204);
        assertThat(versions.count()).isZero();
    }

    List<String> texts(JsonNode array) {
        var result = new ArrayList<String>();
        array.forEach(node -> result.add(node.asText()));
        return result;
    }
}
