package cn.digitalmemory.museum.profile;

import cn.digitalmemory.museum.auth.JwtTokenService;
import cn.digitalmemory.museum.comment.CommentRepository;
import cn.digitalmemory.museum.comment.VersionComment;
import cn.digitalmemory.museum.favorite.Favorite;
import cn.digitalmemory.museum.favorite.Favorite.TargetType;
import cn.digitalmemory.museum.favorite.FavoriteRepository;
import cn.digitalmemory.museum.revision.ContentRevision;
import cn.digitalmemory.museum.revision.RevisionRepository;
import cn.digitalmemory.museum.revision.RevisionTargetType;
import cn.digitalmemory.museum.screenshot.ScreenshotRepository;
import cn.digitalmemory.museum.series.SeriesRepository;
import cn.digitalmemory.museum.series.SoftwareSeries;
import cn.digitalmemory.museum.user.User;
import cn.digitalmemory.museum.user.UserRepository;
import cn.digitalmemory.museum.version.SoftwareVersion;
import cn.digitalmemory.museum.version.VersionRepository;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.ObjectMapper;

import static org.assertj.core.api.Assertions.assertThat;

@ActiveProfiles("test")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:profile-test;DB_CLOSE_DELAY=-1",
        "museum.storage.avatars=./target/test-avatars"})
class ProfileTests {
    private static final Path AVATAR_DIRECTORY = Path.of("target/test-avatars");

    @Value("${local.server.port}")
    int port;

    @Autowired ScreenshotRepository screenshots;
    @Autowired CommentRepository comments;
    @Autowired FavoriteRepository favorites;
    @Autowired RevisionRepository revisions;
    @Autowired VersionRepository versions;
    @Autowired SeriesRepository series;
    @Autowired UserRepository users;
    @Autowired JwtTokenService tokens;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;

    HttpClient client;

    @BeforeEach
    void setup() throws Exception {
        client = HttpClient.newHttpClient();
        screenshots.deleteAll();
        comments.deleteAll();
        favorites.deleteAll();
        revisions.deleteAll();
        versions.deleteAll();
        series.deleteAll();
        users.deleteAll();
        Files.createDirectories(AVATAR_DIRECTORY);
        try (var files = Files.list(AVATAR_DIRECTORY)) {
            for (Path file : files.toList()) Files.deleteIfExists(file);
        }
    }

    @AfterEach
    void close() {
        client.close();
    }

    @Test
    void readsAndUpdatesOwnProfileWithPartialBodyAndFallbacks() throws Exception {
        User user = newUser("profile_owner");
        String credential = cookie(user);

        var me = get("/api/auth/me", credential);
        assertThat(me.statusCode()).isEqualTo(200);
        var meJson = json.readTree(me.body()).get("user");
        assertThat(meJson.get("id").asText()).isEqualTo(user.getId().toString());
        assertThat(meJson.get("username").asText()).isEqualTo("profile_owner");
        assertThat(meJson.get("email").asText()).isEqualTo("profile_owner@example.com");
        assertThat(meJson.get("displayName").isNull()).isTrue();
        assertThat(meJson.get("bio").isNull()).isTrue();
        assertThat(meJson.get("avatarUrl").isNull()).isTrue();
        assertThat(meJson.get("createdAt").asText()).isNotBlank();

        var updated = patch("/api/me/profile",
                "{\"displayName\":\"  老周  \",\"bio\":\"  记录\\n分享  \"}", credential);
        assertThat(updated.statusCode()).isEqualTo(200);
        var updatedUser = json.readTree(updated.body()).get("user");
        assertThat(updatedUser.get("displayName").asText()).isEqualTo("老周");
        assertThat(updatedUser.get("bio").asText()).isEqualTo("记录\n分享");
        assertThat(updatedUser.has("email")).isFalse();
        assertThat(users.findById(user.getId()).orElseThrow().getDisplayName()).isEqualTo("老周");

        var clearedBio = patch("/api/me/profile", "{\"bio\":null}", credential);
        assertThat(clearedBio.statusCode()).isEqualTo(200);
        assertThat(json.readTree(clearedBio.body()).get("user").get("bio").isNull()).isTrue();
        assertThat(json.readTree(clearedBio.body()).get("user").get("displayName").asText()).isEqualTo("老周");

        var clearedName = patch("/api/me/profile", "{\"displayName\":\"   \"}", credential);
        assertThat(clearedName.statusCode()).isEqualTo(200);
        assertThat(json.readTree(clearedName.body()).get("user").get("displayName").isNull()).isTrue();

        assertThat(patch("/api/me/profile", "{}", credential).statusCode()).isEqualTo(200);
        assertThat(patch("/api/me/profile", "{\"unknown\":1}", credential).statusCode()).isEqualTo(400);
        assertThat(patch("/api/me/profile", "{\"displayName\":123}", credential).statusCode()).isEqualTo(400);
        assertThat(patch("/api/me/profile", "{\"displayName\":\"" + "a".repeat(41) + "\"}", credential)
                .statusCode()).isEqualTo(400);
        assertThat(patch("/api/me/profile", "{\"bio\":\"" + "b".repeat(201) + "\"}", credential)
                .statusCode()).isEqualTo(400);
        assertThat(patch("/api/me/profile", "{\"displayName\":\"x\"}", null).statusCode()).isEqualTo(401);
    }

    @Test
    void uploadsReplacesReadsAndDeletesAvatar() throws Exception {
        User user = newUser("avatar_owner");
        String credential = cookie(user);

        var uploaded = upload(image("png", 3, 4), credential, true);
        assertThat(uploaded.statusCode()).isEqualTo(200);
        var avatarUrl = json.readTree(uploaded.body()).get("user").get("avatarUrl").asText();
        assertThat(avatarUrl).isEqualTo("/api/users/" + user.getId() + "/avatar");
        assertThat(avatarCount()).isEqualTo(1);

        var imageResponse = getBytes(avatarUrl);
        assertThat(imageResponse.statusCode()).isEqualTo(200);
        assertThat(imageResponse.headers().firstValue("Content-Type")).contains("image/png");
        assertThat(imageResponse.headers().firstValue("Cache-Control")).contains("no-store");
        assertThat(imageResponse.headers().firstValue("X-Content-Type-Options")).contains("nosniff");
        assertThat(ImageIO.read(new ByteArrayInputStream(imageResponse.body())).getWidth()).isEqualTo(3);
        assertThat(ImageIO.read(new ByteArrayInputStream(imageResponse.body())).getHeight()).isEqualTo(4);

        var replaced = upload(image("jpeg", 5, 6), credential, true);
        assertThat(replaced.statusCode()).isEqualTo(200);
        assertThat(avatarCount()).isEqualTo(1);
        var replacedImage = getBytes(avatarUrl);
        assertThat(ImageIO.read(new ByteArrayInputStream(replacedImage.body())).getWidth()).isEqualTo(5);

        var profile = json.readTree(get("/api/users/" + user.getId()).body()).get("user");
        assertThat(profile.get("avatarUrl").asText()).isEqualTo(avatarUrl);

        assertThat(deleteAvatar(credential).statusCode()).isEqualTo(204);
        assertThat(getBytes(avatarUrl).statusCode()).isEqualTo(404);
        assertThat(json.readTree(getBytes(avatarUrl).body()).get("code").asText()).isEqualTo("AVATAR_NOT_FOUND");
        assertThat(deleteAvatar(credential).statusCode()).isEqualTo(204);
        assertThat(json.readTree(get("/api/users/" + user.getId()).body()).get("user").get("avatarUrl").isNull())
                .isTrue();
    }

    @Test
    void rejectsInvalidAvatarInputsAndProtectsWrites() throws Exception {
        User user = newUser("avatar_validation");
        String credential = cookie(user);

        assertThat(upload(image("gif", 1, 1), credential, true).statusCode()).isEqualTo(400);
        assertThat(upload(image("png", 2049, 1), credential, true).statusCode()).isEqualTo(400);
        assertThat(upload(new byte[2 * 1024 * 1024 + 1], credential, true).statusCode()).isEqualTo(413);
        assertThat(upload(null, credential, true).statusCode()).isEqualTo(400);
        assertThat(upload(image("png", 1, 1), credential, false).statusCode()).isEqualTo(403);
        assertThat(upload(image("png", 1, 1), null, true).statusCode()).isEqualTo(401);
        assertThat(avatarCount()).isZero();
        assertThat(getBytes("/api/users/" + UUID.randomUUID() + "/avatar").statusCode()).isEqualTo(404);
        assertThat(json.readTree(getBytes("/api/users/" + UUID.randomUUID() + "/avatar").body())
                .get("code").asText()).isEqualTo("AVATAR_NOT_FOUND");
    }

    @Test
    void exposesPublicProfileAndStatsWithoutPrivateFields() throws Exception {
        User owner = newUser("stats_owner");
        User other = newUser("stats_other");
        SoftwareSeries record = newSeries("QQ", owner.getId());
        SoftwareVersion version = newVersion(record.getId(), "1.0", owner.getId());
        favorites.saveAndFlush(new Favorite(owner.getId(), TargetType.SERIES, record.getId()));
        favorites.saveAndFlush(new Favorite(owner.getId(), TargetType.VERSION, version.getId()));
        comments.saveAndFlush(new VersionComment(version.getId(), null, owner.getId(), "收藏了"));
        revisions.saveAndFlush(new ContentRevision(RevisionTargetType.SERIES, record.getId(), 2,
                owner.getId(), "[]", "编辑"));
        revisions.saveAndFlush(new ContentRevision(RevisionTargetType.VERSION, version.getId(), 2,
                owner.getId(), "[]", "编辑"));

        var response = get("/api/users/" + owner.getId());
        assertThat(response.statusCode()).isEqualTo(200);
        var body = json.readTree(response.body());
        var publicUser = body.get("user");
        assertThat(publicUser.get("username").asText()).isEqualTo("stats_owner");
        assertThat(publicUser.get("displayName").isNull()).isTrue();
        assertThat(publicUser.get("avatarUrl").isNull()).isTrue();
        assertThat(publicUser.has("email")).isFalse();
        var stats = body.get("stats");
        assertThat(stats.get("publishedVersions").asLong()).isEqualTo(1);
        assertThat(stats.get("createdSeries").asLong()).isEqualTo(1);
        assertThat(stats.get("favoriteSeries").asLong()).isEqualTo(1);
        assertThat(stats.get("favoriteVersions").asLong()).isEqualTo(1);
        assertThat(stats.get("comments").asLong()).isEqualTo(1);
        assertThat(stats.get("edits").asLong()).isEqualTo(2);

        assertThat(get("/api/users/" + UUID.randomUUID()).statusCode()).isEqualTo(404);
        jdbc.update("update app_users set status = 'DISABLED' where id = ?", other.getId());
        assertThat(get("/api/users/" + other.getId()).statusCode()).isEqualTo(404);
    }

    @Test
    void listsCreatedAndEditedContributionsWithRolesAndPaging() throws Exception {
        User owner = newUser("contrib_owner");
        User editor = newUser("contrib_editor");
        SoftwareSeries ownedSeries = newSeries("A 系列", owner.getId());
        SoftwareVersion ownedVersion = newVersion(ownedSeries.getId(), "1.0", owner.getId());
        SoftwareSeries editedSeries = newSeries("B 系列", editor.getId());

        revisions.saveAndFlush(new ContentRevision(RevisionTargetType.VERSION, ownedVersion.getId(), 2,
                editor.getId(), "[]", "修正版本"));
        revisions.saveAndFlush(new ContentRevision(RevisionTargetType.SERIES, editedSeries.getId(), 2,
                owner.getId(), "[]", "完善系列"));
        comments.saveAndFlush(new VersionComment(ownedVersion.getId(), null, owner.getId(), "整理完成"));

        var ownerVersions = get("/api/users/" + owner.getId() + "/contributions?type=VERSION");
        assertThat(ownerVersions.statusCode()).isEqualTo(200);
        var versionBody = json.readTree(ownerVersions.body());
        assertThat(versionBody.get("totalElements").asLong()).isEqualTo(1);
        var versionItem = versionBody.get("items").get(0);
        assertThat(versionItem.get("type").asText()).isEqualTo("VERSION");
        assertThat(versionItem.get("role").asText()).isEqualTo("CREATOR");
        assertThat(versionItem.get("draft").asBoolean()).isFalse();
        assertThat(versionItem.get("version").get("status").asText()).isEqualTo("PUBLISHED");
        assertThat(versionItem.get("version").get("id").asText()).isEqualTo(ownedVersion.getId().toString());
        assertThat(versionItem.get("series").get("id").asText()).isEqualTo(ownedSeries.getId().toString());

        var editorVersions = json.readTree(get("/api/users/" + editor.getId() + "/contributions?type=VERSION").body());
        assertThat(editorVersions.get("totalElements").asLong()).isEqualTo(1);
        assertThat(editorVersions.get("items").get(0).get("role").asText()).isEqualTo("EDITOR");

        var ownerSeries = json.readTree(get("/api/users/" + owner.getId() + "/contributions?type=SERIES").body());
        assertThat(ownerSeries.get("totalElements").asLong()).isEqualTo(2);
        assertThat(ownerSeries.get("items").get(0).get("series").get("id").asText())
                .isEqualTo(editedSeries.getId().toString());
        assertThat(ownerSeries.get("items").get(0).get("role").asText()).isEqualTo("EDITOR");
        assertThat(ownerSeries.get("items").get(1).get("series").get("id").asText())
                .isEqualTo(ownedSeries.getId().toString());
        assertThat(ownerSeries.get("items").get(1).get("role").asText()).isEqualTo("CREATOR");

        var secondPage = json.readTree(get("/api/users/" + owner.getId()
                + "/contributions?type=SERIES&size=1&page=1").body());
        assertThat(secondPage.get("items").size()).isEqualTo(1);
        assertThat(secondPage.get("totalPages").asInt()).isEqualTo(2);

        var commentsBody = json.readTree(get("/api/users/" + owner.getId() + "/contributions?type=COMMENT").body());
        assertThat(commentsBody.get("totalElements").asLong()).isEqualTo(1);
        assertThat(commentsBody.get("items").get(0).get("comment").get("content").asText()).isEqualTo("整理完成");
        assertThat(commentsBody.get("items").get(0).get("version").get("id").asText())
                .isEqualTo(ownedVersion.getId().toString());

        var mine = get("/api/me/contributions?type=VERSION", cookie(owner));
        assertThat(mine.statusCode()).isEqualTo(200);
        assertThat(json.readTree(mine.body()).get("items").get(0).get("draft").asBoolean()).isFalse();
        assertThat(get("/api/me/contributions?type=COMMENT", cookie(owner)).statusCode()).isEqualTo(400);
        assertThat(get("/api/me/contributions", null).statusCode()).isEqualTo(401);
        assertThat(get("/api/users/" + owner.getId() + "/contributions?type=OTHER").statusCode()).isEqualTo(400);
        assertThat(get("/api/users/" + owner.getId() + "/contributions?size=101").statusCode()).isEqualTo(400);
        assertThat(get("/api/users/" + UUID.randomUUID() + "/contributions").statusCode()).isEqualTo(404);
    }

    private User newUser(String username) {
        return users.saveAndFlush(new User(username, "test-hash", username + "@example.com"));
    }

    private String cookie(User user) {
        return "museum_access_token=" + tokens.issue(user.getId()).value();
    }

    private SoftwareSeries newSeries(String name, UUID owner) {
        return series.saveAndFlush(new SoftwareSeries(name, "简介", "OTHER", Set.of("WINDOWS"), null, owner));
    }

    private SoftwareVersion newVersion(UUID seriesId, String number, UUID owner) {
        return versions.saveAndFlush(new SoftwareVersion(seriesId, number, "WINDOWS", null, null, owner));
    }

    private byte[] image(String format, int width, int height) throws Exception {
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB), format, bytes);
        return bytes.toByteArray();
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
    }

    private HttpResponse<String> get(String path) throws Exception {
        return client.send(request(path).GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> get(String path, String credential) throws Exception {
        var request = request(path);
        if (credential != null) request.header("Cookie", credential);
        return client.send(request.GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<byte[]> getBytes(String path) throws Exception {
        return client.send(request(path).GET().build(), HttpResponse.BodyHandlers.ofByteArray());
    }

    private HttpResponse<String> patch(String path, String body, String credential) throws Exception {
        var request = request(path).header("Content-Type", "application/json")
                .header("Origin", "http://localhost:5173").header("X-App-Request", "museum-web");
        if (credential != null) request.header("Cookie", credential);
        return client.send(request.method("PATCH", HttpRequest.BodyPublishers.ofString(body)).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> deleteAvatar(String credential) throws Exception {
        return client.send(request("/api/me/avatar").header("Cookie", credential)
                .header("Origin", "http://localhost:5173").header("X-App-Request", "museum-web")
                .DELETE().build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> upload(byte[] image, String credential, boolean protect) throws Exception {
        var body = new ByteArrayOutputStream();
        if (image != null) {
            body.write("--avatar\r\nContent-Disposition: form-data; name=\"image\"; filename=\"avatar.png\"\r\n"
                    .concat("Content-Type: image/png\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            body.write(image);
            body.write("\r\n".getBytes(StandardCharsets.UTF_8));
        }
        body.write("--avatar--\r\n".getBytes(StandardCharsets.UTF_8));
        var request = request("/api/me/avatar")
                .header("Content-Type", "multipart/form-data; boundary=avatar");
        if (protect) request.header("Origin", "http://localhost:5173").header("X-App-Request", "museum-web");
        if (credential != null) request.header("Cookie", credential);
        return client.send(request.POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())).build(),
                HttpResponse.BodyHandlers.ofString());
    }

    private long avatarCount() throws Exception {
        try (var files = Files.list(AVATAR_DIRECTORY)) {
            return files.count();
        }
    }
}
