package cn.digitalmemory.museum.auth;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

@TestConfiguration(proxyBeanMethods = false)
public class RecordingMailConfig {
    @Bean
    @Primary
    RecordingVerificationMailer recordingVerificationMailer() {
        return new RecordingVerificationMailer();
    }
}
