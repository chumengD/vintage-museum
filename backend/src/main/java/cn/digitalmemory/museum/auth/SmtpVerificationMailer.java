package cn.digitalmemory.museum.auth;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import cn.digitalmemory.museum.config.MuseumMailProperties;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;

public class SmtpVerificationMailer implements VerificationMailer {
    private final JavaMailSender sender;
    private final MuseumMailProperties properties;

    public SmtpVerificationMailer(JavaMailSender sender, MuseumMailProperties properties) {
        this.sender = sender;
        this.properties = properties;
    }

    @Override
    public void sendRegistrationCode(String email, String code, Duration ttl) {
        try {
            MimeMessage message = sender.createMimeMessage();
            var helper = new MimeMessageHelper(message, false, StandardCharsets.UTF_8.name());
            helper.setFrom(properties.from(), properties.fromName());
            helper.setTo(email);
            helper.setSubject("【数字记忆博物馆】邮箱验证码");
            helper.setText("你的验证码是 " + code + "，" + ttl.toSeconds() + " 秒内有效。"
                    + "若非本人操作，请忽略这封邮件。", false);
            sender.send(message);
        } catch (MessagingException | UnsupportedEncodingException exception) {
            throw new MailPreparationException("邮箱验证码邮件发送失败", exception);
        }
    }
}
