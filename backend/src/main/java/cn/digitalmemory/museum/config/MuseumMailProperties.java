package cn.digitalmemory.museum.config;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties("museum.mail")
public record MuseumMailProperties(boolean enabled, @NotBlank String from, @NotBlank String fromName,
                                   boolean devEchoCode) {
}
