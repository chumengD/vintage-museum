package cn.digitalmemory.museum.postgres;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import cn.digitalmemory.museum.user.User;
import cn.digitalmemory.museum.user.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 真实 PostgreSQL 17 冒烟测试：默认跳过，构建不需要本机数据库。
 *
 * 显式开启（目标库必须是专用的 museum_test，不要指向开发库 museum）：
 * <pre>
 * $env:MUSEUM_TEST_PG_URL='jdbc:postgresql://127.0.0.1:5432/museum_test'
 * $env:MUSEUM_TEST_PG_USERNAME='museum_app'
 * $env:MUSEUM_TEST_PG_PASSWORD='museum-dev-only'
 * mvn -Dmaven.repo.local=.maven/repository test -Dtest=PostgresSchemaTests
 * </pre>
 *
 * 上下文启动本身即是断言：Flyway 在 PostgreSQL 上重放 V1–V10，Hibernate 用
 * PostgreSQL 方言执行 ddl-auto=validate，任何 UUID/Instant/长度映射不一致都会启动失败。
 */
@EnabledIfEnvironmentVariable(named = "MUSEUM_TEST_PG_URL", matches = ".+")
@ActiveProfiles("test")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE, properties = {
        "spring.datasource.url=${MUSEUM_TEST_PG_URL}",
        "spring.datasource.username=${MUSEUM_TEST_PG_USERNAME:museum_app}",
        "spring.datasource.password=${MUSEUM_TEST_PG_PASSWORD:}",
        "spring.datasource.driver-class-name=org.postgresql.Driver"
})
class PostgresSchemaTests {
    private static final int MIGRATION_COUNT = 11;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EntityManager entityManager;

    @Test
    void flywayReplayedEveryMigration() {
        List<Map<String, Object>> history = jdbcTemplate.queryForList(
                "SELECT version, success FROM flyway_schema_history ORDER BY installed_rank");

        assertThat(history).hasSize(MIGRATION_COUNT);
        assertThat(history).extracting(row -> row.get("version"))
                .containsExactly("1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11");
        assertThat(history).extracting(row -> row.get("success")).containsOnly(true);
    }

    @Test
    void schemaUsesPostgresUuidAndTimestamptz() {
        assertThat(columnType("app_users", "id")).isEqualTo("uuid");
        assertThat(columnType("app_users", "created_at")).isEqualTo("timestamp with time zone");
        assertThat(columnType("software_series", "id")).isEqualTo("uuid");
        assertThat(columnType("version_screenshots", "version_id")).isEqualTo("uuid");
        assertThat(columnType("app_users", "display_name")).isEqualTo("character varying");
        assertThat(columnType("app_users", "bio")).isEqualTo("character varying");
        assertThat(columnType("app_users", "avatar_storage_key")).isEqualTo("character varying");
        assertThat(columnType("app_users", "email_normalized")).isEqualTo("character varying");
        assertThat(columnType("app_users", "email_verified_at")).isEqualTo("timestamp with time zone");
        assertThat(columnType("email_verification_codes", "email_normalized")).isEqualTo("character varying");
        assertThat(columnType("email_verification_codes", "code_hash")).isEqualTo("character varying");
        assertThat(columnType("email_verification_codes", "expires_at")).isEqualTo("timestamp with time zone");
        assertThat(jdbcTemplate.queryForObject(
                "SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname = ?",
                String.class, "uk_app_users_email_normalized")).isEqualTo("uk_app_users_email_normalized");
    }

    @Test
    void uuidAndInstantSurviveARoundTrip() {
        String username = "pg_smoke_" + UUID.randomUUID().toString().substring(0, 8);
        Instant before = Instant.now();

        User saved = userRepository.saveAndFlush(new User(username, "not-a-real-hash", null));
        entityManager.clear();

        User loaded = userRepository.findById(saved.getId()).orElseThrow();
        assertThat(loaded.getId()).isEqualTo(saved.getId());
        assertThat(loaded.getUsername()).isEqualTo(username);
        assertThat(loaded.getStatus()).isEqualTo(User.Status.ACTIVE);
        // Instant ↔ timestamptz 往返，允许的偏差只来自 PG 的微秒精度。
        assertThat(Duration.between(before, loaded.getCreatedAt()).abs())
                .isLessThan(Duration.ofSeconds(5));

        userRepository.deleteById(saved.getId());
        userRepository.flush();
        assertThat(userRepository.findById(saved.getId())).isEmpty();
    }

    private String columnType(String table, String column) {
        return jdbcTemplate.queryForObject(
                "SELECT data_type FROM information_schema.columns "
                        + "WHERE table_schema = 'public' AND table_name = ? AND column_name = ?",
                String.class, table, column);
    }
}
