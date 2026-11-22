package cn.digitalmemory.museum.favorite;

import cn.digitalmemory.museum.auth.JwtTokenService;
import cn.digitalmemory.museum.favorite.Favorite.TargetType;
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
        properties = "spring.datasource.url=jdbc:h2:mem:favorite-test;DB_CLOSE_DELAY=-1")
class FavoriteTests {
    @Value("${local.server.port}") int port;
    @Autowired FavoriteRepository favorites;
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
        favorites.deleteAll();
        versions.deleteAll();
        series.deleteAll();
        users.deleteAll();
        var user = users.saveAndFlush(new User("favorite_tester", "unused-test-hash", null));
        userId = user.getId();
        cookie = "museum_access_token=" + tokens.issue(userId).value();
        seriesId = series.saveAndFlush(new SoftwareSeries("QQ", "历史资料", "INSTANT_MESSAGING",
                Set.of("WINDOWS"), null, userId)).getId();
        versionId = versions.saveAndFlush(new SoftwareVersion(seriesId, "1.0", "WINDOWS", null, null, userId)).getId();
    }

    @AfterEach
    void close() { client.close(); }

    String base() { return "http://127.0.0.1:" + port; }
    HttpRequest.Builder request(String path) { return HttpRequest.newBuilder(URI.create(base() + path)); }

    HttpResponse<String> put(String path, String credential, boolean protect) throws Exception {
        var builder = request(path);
        if (credential != null) builder.header("Cookie", credential);
        if (protect) builder.header("Origin", "http://127.0.0.1:5173").header("X-App-Request", "museum-web");
        return client.send(builder.PUT(HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.ofString());
    }

    HttpResponse<String> delete(String path, String credential, boolean protect) throws Exception {
        var builder = request(path);
        if (credential != null) builder.header("Cookie", credential);
        if (protect) builder.header("Origin", "http://127.0.0.1:5173").header("X-App-Request", "museum-web");
        return client.send(builder.DELETE().build(), HttpResponse.BodyHandlers.ofString());
    }

    HttpResponse<String> get(String path, String credential) throws Exception {
        var builder = request(path);
        if (credential != null) builder.header("Cookie", credential);
        return client.send(builder.GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void favoritesSeriesAndVersionIdempotentlyAndShowsCounts() throws Exception {
        assertThat(put("/api/series/" + seriesId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
        assertThat(put("/api/series/" + seriesId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
        assertThat(favorites.count()).isEqualTo(1);
        assertThat(favorites.existsByUserIdAndTargetTypeAndTargetId(userId, TargetType.SERIES, seriesId)).isTrue();

        var detail = json.readTree(get("/api/series/" + seriesId, cookie).body()).get("series");
        assertThat(detail.get("versionCount").asLong()).isEqualTo(1);
        assertThat(detail.get("favoriteCount").asLong()).isEqualTo(1);
        assertThat(detail.get("favoritedByMe").asBoolean()).isTrue();
        assertThat(get("/api/series/" + seriesId, null).statusCode()).isEqualTo(200);
        assertThat(json.readTree(get("/api/series/" + seriesId, null).body())
                .get("series").get("favoritedByMe").asBoolean()).isFalse();
        assertThat(json.readTree(get("/api/series/" + seriesId, null).body())
                .get("series").get("favoriteCount").asLong()).isEqualTo(1);

        assertThat(put("/api/versions/" + versionId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
        var version = json.readTree(get("/api/versions/" + versionId, cookie).body()).get("version");
        assertThat(version.get("commentCount").asLong()).isZero();
        assertThat(version.get("favoriteCount").asLong()).isEqualTo(1);
        assertThat(version.get("favoritedByMe").asBoolean()).isTrue();

        var list = json.readTree(get("/api/series?size=10", cookie).body());
        assertThat(list.get("items").get(0).get("favoriteCount").asLong()).isEqualTo(1);
        assertThat(list.get("items").get(0).get("favoritedByMe").asBoolean()).isTrue();

        assertThat(delete("/api/series/" + seriesId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
        assertThat(delete("/api/series/" + seriesId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
        assertThat(favorites.existsByUserIdAndTargetTypeAndTargetId(userId, TargetType.SERIES, seriesId)).isFalse();
        assertThat(delete("/api/versions/" + versionId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
        assertThat(favorites.count()).isZero();
    }

    @Test
    void listsFavoritesByTargetWithSearchAndPagination() throws Exception {
        var secondSeriesId = series.saveAndFlush(new SoftwareSeries("微信", "移动通讯", "INSTANT_MESSAGING",
                Set.of("ANDROID"), null, userId)).getId();
        var secondVersionId = versions.saveAndFlush(
                new SoftwareVersion(secondSeriesId, "2.0", "ANDROID", null, null, userId)).getId();

        assertThat(put("/api/series/" + seriesId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
        Thread.sleep(3);
        assertThat(put("/api/series/" + secondSeriesId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
        assertThat(put("/api/versions/" + versionId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
        Thread.sleep(3);
        assertThat(put("/api/versions/" + secondVersionId + "/favorite", cookie, true).statusCode()).isEqualTo(204);

        var firstPage = json.readTree(get("/api/me/favorites?target=SERIES&size=1&page=0", cookie).body());
        assertThat(firstPage.get("totalElements").asLong()).isEqualTo(2);
        assertThat(firstPage.get("totalPages").asInt()).isEqualTo(2);
        assertThat(firstPage.get("items").size()).isEqualTo(1);
        assertThat(firstPage.get("items").get(0).get("targetType").asText()).isEqualTo("SERIES");
        assertThat(firstPage.get("items").get(0).get("series").get("id").asText()).isEqualTo(secondSeriesId.toString());

        var filtered = json.readTree(get("/api/me/favorites?target=SERIES&q=qq", cookie).body());
        assertThat(filtered.get("totalElements").asLong()).isEqualTo(1);
        assertThat(filtered.get("items").get(0).get("series").get("id").asText()).isEqualTo(seriesId.toString());
        assertThat(json.readTree(get("/api/me/favorites?target=SERIES&q=QQ", cookie).body())
                .get("totalElements").asLong()).isEqualTo(1);
        assertThat(json.readTree(get("/api/me/favorites?target=SERIES&q=%E4%B8%8D%E5%AD%98%E5%9C%A8", cookie).body())
                .get("totalElements").asLong()).isZero();
        assertThat(get("/api/me/favorites?target=SERIES&q=100%25", cookie).statusCode()).isEqualTo(200);

        var versionItems = json.readTree(get("/api/me/favorites?target=VERSION", cookie).body());
        assertThat(versionItems.get("totalElements").asLong()).isEqualTo(2);
        assertThat(versionItems.get("items").get(0).get("targetType").asText()).isEqualTo("VERSION");
        assertThat(versionItems.get("items").get(0).get("version").get("id").asText()).isEqualTo(secondVersionId.toString());
        assertThat(versionItems.get("items").get(0).get("series").get("name").asText()).isEqualTo("微信");

        assertThat(get("/api/me/favorites?target=SERIES&size=101", cookie).statusCode()).isEqualTo(400);
        assertThat(get("/api/me/favorites?target=SERIES&q=" + "x".repeat(101), cookie).statusCode()).isEqualTo(400);
        assertThat(get("/api/me/favorites", cookie).statusCode()).isEqualTo(400);
        assertThat(get("/api/me/favorites?target=OTHER", cookie).statusCode()).isEqualTo(400);
        var response = get("/api/me/favorites?target=SERIES", cookie);
        assertThat(response.headers().firstValue("Cache-Control")).contains("no-store");
        assertThat(response.headers().allValues("Vary")).anyMatch(value -> value.contains("Cookie"));
    }

    @Test
    void returns404ForMissingTargetsAndDeletesIdempotently() throws Exception {
        assertThat(put("/api/series/" + UUID.randomUUID() + "/favorite", cookie, true).statusCode()).isEqualTo(404);
        assertThat(put("/api/versions/" + UUID.randomUUID() + "/favorite", cookie, true).statusCode()).isEqualTo(404);
        assertThat(delete("/api/series/" + UUID.randomUUID() + "/favorite", cookie, true).statusCode()).isEqualTo(404);
        assertThat(delete("/api/versions/" + UUID.randomUUID() + "/favorite", cookie, true).statusCode()).isEqualTo(404);
        assertThat(delete("/api/series/" + seriesId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
        assertThat(delete("/api/versions/" + versionId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
    }

    @Test
    void protectsWritesAndFavoriteList() throws Exception {
        assertThat(put("/api/series/" + seriesId + "/favorite", null, true).statusCode()).isEqualTo(401);
        assertThat(put("/api/series/" + seriesId + "/favorite", "museum_access_token=broken", true).statusCode()).isEqualTo(401);
        assertThat(put("/api/series/" + seriesId + "/favorite", cookie, false).statusCode()).isEqualTo(403);
        assertThat(delete("/api/series/" + seriesId + "/favorite", cookie, false).statusCode()).isEqualTo(403);
        assertThat(get("/api/me/favorites?target=SERIES", null).statusCode()).isEqualTo(401);
        assertThat(get("/api/me/favorites?target=SERIES", "museum_access_token=broken").statusCode()).isEqualTo(401);

        var preflight = client.send(request("/api/series/" + seriesId + "/favorite")
                .header("Origin", "http://127.0.0.1:5173")
                .header("Access-Control-Request-Method", "DELETE")
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.ofString());
        assertThat(preflight.statusCode()).isEqualTo(200);
    }

    @Test
    void favoriteCountIsVisibleWithoutLogin() throws Exception {
        assertThat(put("/api/series/" + seriesId + "/favorite", cookie, true).statusCode()).isEqualTo(204);
        var anonymous = json.readTree(get("/api/series/" + seriesId, null).body()).get("series");
        assertThat(anonymous.get("favoriteCount").asLong()).isEqualTo(1);
        assertThat(anonymous.get("favoritedByMe").asBoolean()).isFalse();
    }
}
