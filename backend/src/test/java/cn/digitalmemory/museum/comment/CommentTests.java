package cn.digitalmemory.museum.comment;

import cn.digitalmemory.museum.auth.JwtTokenService;
import cn.digitalmemory.museum.series.SeriesRepository;
import cn.digitalmemory.museum.series.SoftwareSeries;
import cn.digitalmemory.museum.user.User;
import cn.digitalmemory.museum.user.UserRepository;
import cn.digitalmemory.museum.version.SoftwareVersion;
import cn.digitalmemory.museum.version.VersionRepository;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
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
        properties = "spring.datasource.url=jdbc:h2:mem:comment-test;DB_CLOSE_DELAY=-1")
class CommentTests {
    @Value("${local.server.port}") int port;
    @Autowired CommentRepository comments;
    @Autowired VersionRepository versions;
    @Autowired SeriesRepository series;
    @Autowired UserRepository users;
    @Autowired JwtTokenService tokens;
    @Autowired ObjectMapper json;
    HttpClient client;
    UUID seriesId, versionId, userId;
    String cookie;

    @BeforeEach
    void setup() {
        client = HttpClient.newHttpClient();
        comments.deleteAll();
        versions.deleteAll();
        series.deleteAll();
        users.deleteAll();
        var user = users.saveAndFlush(new User("comment_tester", "unused-test-hash", null));
        userId = user.getId();
        cookie = "museum_access_token=" + tokens.issue(userId).value();
        seriesId = series.saveAndFlush(new SoftwareSeries("QQ", "历史资料", "INSTANT_MESSAGING",
                Set.of("WINDOWS"), null, userId)).getId();
        versionId = versions.saveAndFlush(new SoftwareVersion(seriesId, "1.0", "WINDOWS", null, null, userId)).getId();
    }

    @AfterEach
    void close() { client.close(); }

    String base() { return "http://127.0.0.1:" + port; }
    String commentsPath() { return "/api/versions/" + versionId + "/comments"; }
    HttpRequest.Builder request(String path) { return HttpRequest.newBuilder(URI.create(base() + path)); }

    HttpResponse<String> post(String path, String body, String credential, boolean protect) throws Exception {
        var builder = request(path).header("Content-Type", "application/json");
        if (credential != null) builder.header("Cookie", credential);
        if (protect) builder.header("Origin", "http://127.0.0.1:5173").header("X-App-Request", "museum-web");
        return client.send(builder.POST(HttpRequest.BodyPublishers.ofString(body)).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    HttpResponse<String> get(String path, String credential) throws Exception {
        var builder = request(path);
        if (credential != null) builder.header("Cookie", credential);
        return client.send(builder.GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    HttpResponse<String> delete(String path, String credential, boolean protect) throws Exception {
        var builder = request(path);
        if (credential != null) builder.header("Cookie", credential);
        if (protect) builder.header("Origin", "http://127.0.0.1:5173").header("X-App-Request", "museum-web");
        return client.send(builder.DELETE().build(), HttpResponse.BodyHandlers.ofString());
    }

    String body(String content, UUID parentId) {
        return "{\"content\":\"" + content + "\""
                + (parentId == null ? "" : ",\"parentId\":\"" + parentId + "\"") + "}";
    }

    @Test
    void createsTopLevelAndReplyWithCountsAndAuthorFallback() throws Exception {
        var before = versions.findById(versionId).orElseThrow().view().updatedAt();
        var response = post(commentsPath(), body("  第一条评论  ", null), cookie, true);
        assertThat(response.statusCode()).isEqualTo(201);
        var created = json.readTree(response.body()).get("comment");
        var topId = created.get("id").asText();
        assertThat(created.get("content").asText()).isEqualTo("第一条评论");
        assertThat(created.get("author").get("displayName").asText()).isEqualTo("comment_tester");
        assertThat(created.get("author").get("avatarUrl").isNull()).isTrue();
        assertThat(created.get("replyCount").asLong()).isZero();
        assertThat(response.headers().firstValue("Location")).contains("/api/comments/" + topId);
        assertThat(versions.findById(versionId).orElseThrow().view().updatedAt()).isAfter(before);

        var detail = json.readTree(get("/api/versions/" + versionId, cookie).body());
        assertThat(detail.get("version").get("commentCount").asLong()).isEqualTo(1);

        var reply = post(commentsPath(), body("回复内容", UUID.fromString(topId)), cookie, true);
        assertThat(reply.statusCode()).isEqualTo(201);

        var list = json.readTree(get(commentsPath(), "museum_access_token=broken").body());
        assertThat(list.get("totalComments").asLong()).isEqualTo(2);
        assertThat(list.get("items").size()).isEqualTo(1);
        assertThat(list.get("items").get(0).get("replyCount").asLong()).isEqualTo(1);
        assertThat(list.get("items").get(0).get("replies").size()).isEqualTo(1);
        assertThat(list.get("items").get(0).get("replies").get(0).get("content").asText()).isEqualTo("回复内容");

        var replies = json.readTree(get("/api/comments/" + topId + "/replies", null).body());
        assertThat(replies.get("totalElements").asLong()).isEqualTo(1);
        assertThat(replies.get("totalComments").asLong()).isEqualTo(1);
    }

    @Test
    void paginatesTopLevelAndSortsOldestAndNewest() throws Exception {
        for (var content : new String[]{"一", "二", "三"}) {
            assertThat(post(commentsPath(), body(content, null), cookie, true).statusCode()).isEqualTo(201);
            Thread.sleep(3);
        }
        var oldest = json.readTree(get(commentsPath() + "?size=2", null).body());
        assertThat(oldest.get("totalElements").asLong()).isEqualTo(3);
        assertThat(oldest.get("totalPages").asInt()).isEqualTo(2);
        assertThat(oldest.get("items").size()).isEqualTo(2);
        assertThat(oldest.get("items").get(0).get("content").asText()).isEqualTo("一");

        var newest = json.readTree(get(commentsPath() + "?sort=NEWEST&size=1", null).body());
        assertThat(newest.get("items").get(0).get("content").asText()).isEqualTo("三");

        assertThat(get(commentsPath() + "?sort=WRONG", null).statusCode()).isEqualTo(400);
        assertThat(get(commentsPath() + "?size=101", null).statusCode()).isEqualTo(400);
        assertThat(get(commentsPath() + "?page=-1", null).statusCode()).isEqualTo(400);
    }

    @Test
    void limitsInlineRepliesToTwentyAndReportsTotal() throws Exception {
        var top = post(commentsPath(), body("顶层", null), cookie, true);
        var topId = UUID.fromString(json.readTree(top.body()).get("comment").get("id").asText());
        for (int i = 0; i < 21; i++) {
            assertThat(post(commentsPath(), body("回复" + i, topId), cookie, true).statusCode()).isEqualTo(201);
        }
        var list = json.readTree(get(commentsPath(), null).body());
        assertThat(list.get("items").get(0).get("replyCount").asLong()).isEqualTo(21);
        assertThat(list.get("items").get(0).get("replies").size()).isEqualTo(20);

        var replies = json.readTree(get("/api/comments/" + topId + "/replies?size=100", null).body());
        assertThat(replies.get("totalElements").asLong()).isEqualTo(21);
        assertThat(replies.get("items").get(20).get("content").asText()).isEqualTo("回复20");
    }

    @Test
    void validatesContentAndParentRules() throws Exception {
        assertThat(post(commentsPath(), body("   ", null), cookie, true).statusCode()).isEqualTo(400);
        assertThat(post(commentsPath(), body("x".repeat(1001), null), cookie, true).statusCode()).isEqualTo(400);
        assertThat(post(commentsPath(), "{\"content\":\"x\",\"extra\":1}", cookie, true).statusCode()).isEqualTo(400);
        assertThat(post(commentsPath(), body("x", UUID.randomUUID()), cookie, true).statusCode()).isEqualTo(400);
        assertThat(json.readTree(post(commentsPath(), body("x", UUID.randomUUID()), cookie, true).body())
                .get("code").asText()).isEqualTo("COMMENT_PARENT_INVALID");

        var otherVersion = versions.saveAndFlush(new SoftwareVersion(seriesId, "2.0", "WINDOWS", null, null, userId)).getId();
        var otherTop = post("/api/versions/" + otherVersion + "/comments", body("另一个版本", null), cookie, true);
        var otherTopId = UUID.fromString(json.readTree(otherTop.body()).get("comment").get("id").asText());
        assertThat(post(commentsPath(), body("跨版本", otherTopId), cookie, true).statusCode()).isEqualTo(400);

        var top = post(commentsPath(), body("顶层", null), cookie, true);
        var topId = UUID.fromString(json.readTree(top.body()).get("comment").get("id").asText());
        var reply = post(commentsPath(), body("回复", topId), cookie, true);
        var replyId = UUID.fromString(json.readTree(reply.body()).get("comment").get("id").asText());
        assertThat(post(commentsPath(), body("回复的回复", replyId), cookie, true).statusCode()).isEqualTo(400);

        var missing = post("/api/versions/" + UUID.randomUUID() + "/comments", body("x", null), cookie, true);
        assertThat(missing.statusCode()).isEqualTo(404);
        assertThat(json.readTree(missing.body()).get("code").asText()).isEqualTo("VERSION_NOT_FOUND");
    }

    @Test
    void deletesOwnCommentsAndCascadesTopLevelReplies() throws Exception {
        var other = users.saveAndFlush(new User("other_commenter", "unused-test-hash", null));
        var otherCookie = "museum_access_token=" + tokens.issue(other.getId()).value();

        var top = post(commentsPath(), body("顶层", null), cookie, true);
        var topId = UUID.fromString(json.readTree(top.body()).get("comment").get("id").asText());
        var reply = post(commentsPath(), body("回复", topId), cookie, true);
        var replyId = UUID.fromString(json.readTree(reply.body()).get("comment").get("id").asText());

        var forbidden = delete("/api/comments/" + topId, otherCookie, true);
        assertThat(forbidden.statusCode()).isEqualTo(403);
        assertThat(json.readTree(forbidden.body()).get("code").asText()).isEqualTo("NOT_RESOURCE_OWNER");

        assertThat(delete("/api/comments/" + replyId, cookie, true).statusCode()).isEqualTo(204);
        assertThat(comments.count()).isEqualTo(1);

        assertThat(delete("/api/comments/" + topId, cookie, true).statusCode()).isEqualTo(204);
        assertThat(comments.count()).isZero();
        assertThat(delete("/api/comments/" + topId, cookie, true).statusCode()).isEqualTo(404);
    }

    @Test
    void protectsWritesAndAllowsPublicReadWithBrokenCookie() throws Exception {
        assertThat(post(commentsPath(), body("x", null), null, true).statusCode()).isEqualTo(401);
        assertThat(post(commentsPath(), body("x", null), "museum_access_token=broken", true).statusCode()).isEqualTo(401);
        assertThat(post(commentsPath(), body("x", null), cookie, false).statusCode()).isEqualTo(403);
        assertThat(delete("/api/comments/" + UUID.randomUUID(), null, true).statusCode()).isEqualTo(401);
        assertThat(get(commentsPath(), "museum_access_token=broken").statusCode()).isEqualTo(200);

        var preflight = client.send(request(commentsPath()).header("Origin", "http://127.0.0.1:5173")
                .header("Access-Control-Request-Method", "POST")
                .header("Access-Control-Request-Headers", "content-type,x-app-request")
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.ofString());
        assertThat(preflight.statusCode()).isEqualTo(200);
    }

    @Test
    void returns404ForMissingOrReplyCommentsAnd400ForInvalidIds() throws Exception {
        assertThat(get("/api/comments/" + UUID.randomUUID() + "/replies", null).statusCode()).isEqualTo(404);
        assertThat(get("/api/comments/not-a-uuid/replies", null).statusCode()).isEqualTo(400);
        assertThat(delete("/api/comments/" + UUID.randomUUID(), cookie, true).statusCode()).isEqualTo(404);

        var top = post(commentsPath(), body("顶层", null), cookie, true);
        var topId = UUID.fromString(json.readTree(top.body()).get("comment").get("id").asText());
        var reply = post(commentsPath(), body("回复", topId), cookie, true);
        var replyId = json.readTree(reply.body()).get("comment").get("id").asText();
        assertThat(get("/api/comments/" + replyId + "/replies", null).statusCode()).isEqualTo(404);
    }
}
