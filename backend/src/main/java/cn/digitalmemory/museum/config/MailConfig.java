package cn.digitalmemory.museum.config;

import cn.digitalmemory.museum.auth.LoggingVerificationMailer;
import cn.digitalmemory.museum.auth.SmtpVerificationMailer;
import cn.digitalmemory.museum.auth.VerificationMailer;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;

@Configuration
public class MailConfig {
    @Bean
    VerificationMailer verificationMailer(MuseumMailProperties properties, ObjectProvider<JavaMailSender> senders) {
        if (!properties.enabled()) {
            return new LoggingVerificationMailer();
        }
        var sender = senders.getIfAvailable();
        if (sender == null) {
            throw new IllegalStateException("museum.mail.enabled=true 但 spring.mail.host 未配置");
        }
        if (sender instanceof JavaMailSenderImpl impl
                && (impl.getHost() == null || impl.getHost().isBlank())) {
            throw new IllegalStateException("museum.mail.enabled=true 但 spring.mail.host 未配置");
        }
        return new SmtpVerificationMailer(sender, properties);
    }
}
