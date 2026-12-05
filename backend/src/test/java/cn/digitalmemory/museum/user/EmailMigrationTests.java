package cn.digitalmemory.museum.user;

import java.util.UUID;
import com.zaxxer.hikari.HikariDataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EmailMigrationTests {
    @Test
    void upgradesExistingUsersWithoutChangingTheirIdentityOrPassword() {
        try (var source = new HikariDataSource()) {
        source.setJdbcUrl("jdbc:h2:mem:email-migration-" + UUID.randomUUID());
        source.setUsername("sa");
        source.setPassword("");
        Flyway.configure().dataSource(source).target("1").load().migrate();
        var jdbc = new JdbcTemplate(source);
        var id = UUID.randomUUID();
        var duplicateId = UUID.randomUUID();
        jdbc.update("INSERT INTO app_users (id, username, password_hash, status, created_at, updated_at) "
                        + "VALUES (?, ?, ?, 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                id, "existing_user", "existing-password-hash");
        jdbc.update("INSERT INTO app_users (id, username, password_hash, status, created_at, updated_at) "
                        + "VALUES (?, ?, ?, 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                duplicateId, "duplicate_email_user", "existing-password-hash");

        Flyway.configure().dataSource(source).load().migrate();
        var user = jdbc.queryForMap("SELECT id, username, password_hash, email, email_normalized, email_verified_at "
                + "FROM app_users WHERE id = ?", id);
        assertThat(user.get("ID")).isEqualTo(id);
        assertThat(user.get("USERNAME")).isEqualTo("existing_user");
        assertThat(user.get("PASSWORD_HASH")).isEqualTo("existing-password-hash");
        assertThat(user.get("EMAIL")).isNull();
        assertThat(user.get("EMAIL_NORMALIZED")).isNull();
        assertThat(user.get("EMAIL_VERIFIED_AT")).isNull();
        jdbc.update("UPDATE app_users SET email = ?, email_normalized = ? WHERE id = ?",
                "person@example.com", "person@example.com", id);
        jdbc.update("UPDATE app_users SET email = ?, email_normalized = ? WHERE id = ?",
                "other@example.com", "other@example.com", duplicateId);
        assertThatThrownBy(() -> jdbc.update(
                "UPDATE app_users SET email_normalized = ? WHERE id = ?", "person@example.com", duplicateId))
                .isInstanceOf(DataIntegrityViolationException.class);
        Flyway.configure().dataSource(source).load().migrate();
        assertThat(jdbc.queryForObject("SELECT email FROM app_users WHERE id = ?", String.class, id))
                .isEqualTo("person@example.com");
        }
    }
}
