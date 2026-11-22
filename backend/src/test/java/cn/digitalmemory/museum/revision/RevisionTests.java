package cn.digitalmemory.museum.revision;

import cn.digitalmemory.museum.auth.JwtTokenService;
import cn.digitalmemory.museum.comment.CommentRepository;
import cn.digitalmemory.museum.comment.VersionComment;
import cn.digitalmemory.museum.favorite.Favorite;
import cn.digitalmemory.museum.favorite.FavoriteRepository;
import cn.digitalmemory.museum.screenshot.ScreenshotRepository;
import cn.digitalmemory.museum.screenshot.ScreenshotStorage;
import cn.digitalmemory.museum.screenshot.VersionScreenshot;
import cn.digitalmemory.museum.series.SeriesRepository;
import cn.digitalmemory.museum.series.SoftwareSeries;
import cn.digitalmemory.museum.user.User;
import cn.digitalmemory.museum.user.UserRepository;
import cn.digitalmemory.museum.version.SoftwareVersion;
import cn.digitalmemory.museum.version.VersionRepository;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;

@ActiveProfiles("test")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:revision-test;DB_CLOSE_DELAY=-1")
class RevisionTests {
    @Value("${local.server.port}") int port;
    @Autowired RevisionRepository revisions;
    @Autowired FavoriteRepository favorites;
    @Autowired CommentRepository comments;
    @Autowired ScreenshotRepository screenshots;
    @Autowired VersionRepository versions;
    @Autowired SeriesRepository series;
    @Autowired UserRepository users;
    @Autowired JwtTokenService tokens;
    @Autowired ObjectMapper json;
    HttpClient client;
    UUID ownerId, editorId, seriesId, versionId;
    String owner, editor;

    @BeforeEach
    void setup() throws Exception {
        client = HttpClient.newHttpClient();
        clean();
        var ownerUser = users.saveAndFlush(new User("revision_owner", "unused-test-hash", null));
        var editorUser = users.saveAndFlush(new User("revision_editor", "unused-test-hash", null));
        ownerId = ownerUser.getId();
        editorId = editorUser.getId();
        owner = "museum_access_token=" + tokens.issue(ownerId).value();
        editor = "museum_access_token=" + tokens.issue(editorId).value();
        var created = createSeries("QQ", owner);
        assertThat(created.statusCode()).isEqualTo(201);
        seriesId = UUID.fromString(json.readTree(created.body()).get("series").get("id").asText());
        var version = createVersion("1.0", "WINDOWS", null, null, owner);
        assertThat(version.statusCode()).isEqualTo(201);
        versionId = UUID.fromString(json.readTree(version.body()).get("version").get("id").asText());
    }

    @AfterEach
    void close() { client.close(); }

    private void clean() {
        revisions.deleteAll();
        favorites.deleteAll();
        comments.deleteAll();
        screenshots.deleteAll();
        versions.deleteAll();
        series.deleteAll();
        users.deleteAll();
    }

    private String base() { return "http://127.0.0.1:" + port; }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create(base() + path));
    }

    private HttpResponse<String> get(String path, String credential) throws Exception {
        var builder = request(path);
        if (credential != null) builder.header("Cookie", credential);
        return client.send(builder.GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> send(String method, String path, String body, String credential,
                                      boolean protect) throws Exception {
        var builder = request(path).header("Content-Type", "application/json");
        if (credential != null) builder.header("Cookie", credential);
        if (protect) builder.header("Origin", "http://127.0.0.1:5173").header("X-App-Request", "museum-web");
        var publisher = body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body);
        return client.send(builder.method(method, publisher).build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> patch(String path, String body, String credential, boolean protect) throws Exception {
        return send("PATCH", path, body, credential, protect);
    }

    private HttpResponse<String> delete(String path, String credential, boolean protect) throws Exception {
        return send("DELETE", path, null, credential, protect);
    }

    private HttpResponse<String> createSeries(String name, String credential) throws Exception {
        var metadata = "{\"name\":\"" + name + "\",\"description\":\"聊天软件\",\"category\":\"INSTANT_MESSAGING\",\"platforms\":[\"WINDOWS\",\"ANDROID\"]}";
        var body = new ByteArrayOutputStream();
        body.write(("--test-boundary\r\nContent-Disposition: form-data; name=\"metadata\"\r\nContent-Type: application/json\r\n\r\n"
                + metadata + "\r\n--test-boundary--\r\n").getBytes(StandardCharsets.UTF_8));
        var request = request("/api/series").header("Content-Type", "multipart/form-data; boundary=test-boundary");
        if (credential != null) request.header("Cookie", credential);
        request.header("Origin", "http://127.0.0.1:5173").header("X-App-Request", "museum-web");
        return client.send(request.POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> createVersion(String number, String platform, String releaseDate,
                                               String description, String credential) throws Exception {
        var payload = new java.util.LinkedHashMap<String, Object>();
        payload.put("versionNumber", number);
        payload.put("platform", platform);
        if (releaseDate != null) payload.put("releaseDate", releaseDate);
        if (description != null) payload.put("description", description);
        return send("POST", "/api/series/" + seriesId + "/versions", json.writeValueAsString(payload),
                credential, true);
    }

    private String seriesPath() { return "/api/series/" + seriesId; }
    private String versionPath() { return "/api/versions/" + versionId; }

    @Test
    void creationWritesRevisionAndContributors() throws Exception {
        var revisionsResponse = get(seriesPath() + "/revisions", null);
        assertThat(revisionsResponse.statusCode()).isEqualTo(200);
        var list = json.readTree(revisionsResponse.body());
        assertThat(list.get("totalElements").asLong()).isEqualTo(1);
        var first = list.get("items").get(0);
        assertThat(first.get("revisionNo").asInt()).isEqualTo(1);
        assertThat(first.get("note").asText()).isEqualTo("创建");
        assertThat(first.get("editor").get("displayName").asText()).isEqualTo("revision_owner");
        assertThat(first.get("changes").size()).isEqualTo(4);

        var contributors = json.readTree(get(seriesPath() + "/contributors", null).body());
        assertThat(contributors.get("totalContributors").asLong()).isEqualTo(1);
        assertThat(contributors.get("items").get(0).get("user").get("id").asText()).isEqualTo(ownerId.toString());
        assertThat(contributors.get("items").get(0).get("editCount").asLong()).isEqualTo(1);

        var versionRevisions = json.readTree(get(versionPath() + "/revisions", null).body());
        assertThat(versionRevisions.get("totalElements").asLong()).isEqualTo(1);
        assertThat(versionRevisions.get("items").get(0).get("changes").size()).isEqualTo(2);
    }

    @Test
    void patchesSeriesAndRecordsOnlyChangedFields() throws Exception {
        var before = json.readTree(get(seriesPath(), null).body()).get("series").get("updatedAt").asText();
        var response = patch(seriesPath(),
                "{\"name\":\"QQ 软件系列\",\"description\":\"新简介\",\"platforms\":[\"WINDOWS\",\"ANDROID\",\"IOS\"],\"note\":\"补充 iOS\"}",
                editor, true);
        assertThat(response.statusCode()).isEqualTo(200);
        var body = json.readTree(response.body());
        assertThat(body.get("series").get("name").asText()).isEqualTo("QQ 软件系列");
        assertThat(body.get("revision").get("revisionNo").asInt()).isEqualTo(2);
        assertThat(body.get("series").get("updatedAt").asText()).isNotEqualTo(before);

        var list = json.readTree(get(seriesPath() + "/revisions", null).body());
        var latest = list.get("items").get(0);
        assertThat(latest.get("revisionNo").asInt()).isEqualTo(2);
        assertThat(latest.get("note").asText()).isEqualTo("补充 iOS");
        assertThat(latest.get("editor").get("id").asText()).isEqualTo(editorId.toString());
        var fields = new java.util.ArrayList<String>();
        latest.get("changes").forEach(change -> fields.add(change.get("field").asText()));
        assertThat(fields).contains("name", "description", "platforms").doesNotContain("category", "releaseDate");
    }

    @Test
    void validatesSeriesPatch() throws Exception {
        var other = createSeries("Chrome", owner);
        assertThat(other.statusCode()).isEqualTo(201);

        assertThat(patch(seriesPath(), "{\"name\":\"Chrome\"}", editor, true).statusCode()).isEqualTo(409);
        assertThat(patch(seriesPath(), "{\"platforms\":[\"ANDROID\"]}", editor, true).statusCode()).isEqualTo(400);
        assertThat(patch(seriesPath(), "{\"description\":null}", editor, true).statusCode()).isEqualTo(400);
        assertThat(patch(seriesPath(), "{\"tags\":[\"聊天\"]}", editor, true).statusCode()).isEqualTo(400);

        var stale = json.readTree(get(seriesPath(), null).body()).get("series").get("updatedAt").asText();
        assertThat(patch(seriesPath(), "{\"expectedUpdatedAt\":\"" + Instant.parse(stale).minusSeconds(1) + "\",\"description\":\"x\"}",
                editor, true).statusCode()).isEqualTo(409);
        assertThat(patch(seriesPath(), "{}", editor, true).statusCode()).isEqualTo(200);
        assertThat(json.readTree(get(seriesPath() + "/revisions", null).body()).get("totalElements").asLong()).isEqualTo(1);
    }

    @Test
    void patchesVersionAndSupportsClearingNullableFields() throws Exception {
        var response = patch(versionPath(),
                "{\"versionNumber\":\"1.0.1\",\"platform\":\"ANDROID\",\"releaseDate\":\"2026-10-01\",\"description\":\"  新增说明  \"}",
                owner, true);
        assertThat(response.statusCode()).isEqualTo(200);
        var updated = json.readTree(response.body()).get("version");
        assertThat(updated.get("versionNumber").asText()).isEqualTo("1.0.1");
        assertThat(updated.get("platform").asText()).isEqualTo("ANDROID");
        assertThat(updated.get("releaseDate").asText()).isEqualTo("2026-10-01");
        assertThat(updated.get("description").asText()).isEqualTo("新增说明");

        var clear = patch(versionPath(), "{\"releaseDate\":null,\"description\":null}", owner, true);
        assertThat(clear.statusCode()).isEqualTo(200);
        assertThat(json.readTree(clear.body()).get("version").get("releaseDate").isNull()).isTrue();
        assertThat(json.readTree(clear.body()).get("version").get("description").isNull()).isTrue();
        assertThat(json.readTree(clear.body()).get("revision").get("revisionNo").asInt()).isEqualTo(3);
    }

    @Test
    void validatesVersionPatchAndExpectedUpdatedAt() throws Exception {
        assertThat(patch(versionPath(), "{\"platform\":\"LINUX\"}", owner, true).statusCode()).isEqualTo(400);
        var second = createVersion("2.0", "WINDOWS", null, null, owner);
        assertThat(second.statusCode()).isEqualTo(201);
        assertThat(patch(versionPath(), "{\"versionNumber\":\"2.0\"}", owner, true).statusCode()).isEqualTo(409);
        var stale = json.readTree(get(versionPath(), null).body()).get("version").get("updatedAt").asText();
        assertThat(patch(versionPath(), "{\"expectedUpdatedAt\":\"" + Instant.parse(stale).minusSeconds(1) + "\",\"description\":\"x\"}",
                owner, true).statusCode()).isEqualTo(409);
        assertThat(patch(versionPath(), "{\"tags\":[]}", owner, true).statusCode()).isEqualTo(400);
    }

    @Test
    void deletesOnlyEmptySeriesByCreator() throws Exception {
        assertThat(delete(seriesPath(), editor, true).statusCode()).isEqualTo(403);
        assertThat(delete(seriesPath(), owner, true).statusCode()).isEqualTo(409);

        assertThat(delete(versionPath(), editor, true).statusCode()).isEqualTo(403);
        assertThat(delete(versionPath(), owner, true).statusCode()).isEqualTo(204);
        assertThat(get(versionPath(), null).statusCode()).isEqualTo(404);
        assertThat(get(versionPath() + "/revisions", null).statusCode()).isEqualTo(404);

        assertThat(delete(seriesPath(), owner, true).statusCode()).isEqualTo(204);
        assertThat(get(seriesPath(), null).statusCode()).isEqualTo(404);
        assertThat(revisions.count()).isZero();
    }

    @Test
    void deletesVersionChildrenAndScreenshots() throws Exception {
        comments.saveAndFlush(new VersionComment(versionId, null, editorId, "评论"));
        favorites.saveAndFlush(new Favorite(editorId, Favorite.TargetType.VERSION, versionId));
        screenshots.saveAndFlush(new VersionScreenshot(versionId,
                new ScreenshotStorage.Stored("missing-test.png", 1, 1), null, ownerId));
        var seriesBefore = json.readTree(get(seriesPath(), null).body()).get("series").get("updatedAt").asText();

        assertThat(delete(versionPath(), owner, true).statusCode()).isEqualTo(204);
        assertThat(comments.countByVersionId(versionId)).isZero();
        assertThat(favorites.count()).isZero();
        assertThat(screenshots.count()).isZero();
        assertThat(revisions.count()).isEqualTo(1);
        assertThat(revisions.findAll().stream()
                .noneMatch(r -> r.getTargetType() == RevisionTargetType.VERSION && r.getTargetId().equals(versionId)))
                .isTrue();
        assertThat(json.readTree(get(seriesPath(), null).body()).get("series").get("updatedAt").asText())
                .isNotEqualTo(seriesBefore);
    }

    @Test
    void listsPaginatesAndReturnsRevisionDetail() throws Exception {
        for (int i = 0; i < 3; i++) {
            assertThat(patch(versionPath(), "{\"description\":\"说明 " + i + "\"}", owner, true).statusCode()).isEqualTo(200);
        }
        var firstPage = json.readTree(get(versionPath() + "/revisions?page=0&size=2", null).body());
        assertThat(firstPage.get("totalElements").asLong()).isEqualTo(4);
        assertThat(firstPage.get("totalPages").asInt()).isEqualTo(2);
        assertThat(firstPage.get("items").size()).isEqualTo(2);
        assertThat(firstPage.get("items").get(0).get("revisionNo").asInt()).isEqualTo(4);

        var detail = json.readTree(get("/api/revisions/" + firstPage.get("items").get(0).get("id").asText(), null).body());
        assertThat(detail.get("revision").get("targetType").asText()).isEqualTo("VERSION");
        assertThat(detail.get("revision").get("targetLabel").asText()).isEqualTo("QQ 1.0 版本记录");
        assertThat(get("/api/revisions/" + UUID.randomUUID(), null).statusCode()).isEqualTo(404);
    }

    @Test
    void includesCreatorForLegacyObjectWithoutCreationRevision() throws Exception {
        var legacy = series.saveAndFlush(new SoftwareSeries("Legacy", "历史资料", "OTHER",
                Set.of("WINDOWS"), null, ownerId));
        var response = patch("/api/series/" + legacy.getId(), "{\"description\":\"由编辑者补充\"}", editor, true);
        assertThat(response.statusCode()).isEqualTo(200);
        var contributors = json.readTree(get("/api/series/" + legacy.getId() + "/contributors", null).body());
        assertThat(contributors.get("totalContributors").asLong()).isEqualTo(2);
        assertThat(contributors.get("items").size()).isEqualTo(2);
    }

    @Test
    void protectsWritesAndKeepsPublicReadsAnonymous() throws Exception {
        assertThat(patch(seriesPath(), "{\"description\":\"x\"}", null, true).statusCode()).isEqualTo(401);
        assertThat(patch(seriesPath(), "{\"description\":\"x\"}", owner, false).statusCode()).isEqualTo(403);
        assertThat(delete(versionPath(), null, true).statusCode()).isEqualTo(401);
        assertThat(get(seriesPath() + "/revisions", "museum_access_token=broken").statusCode()).isEqualTo(200);
        assertThat(get(versionPath() + "/contributors", "museum_access_token=broken").statusCode()).isEqualTo(200);
    }
}
