package cn.digitalmemory.museum.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(String username, String password,
                              @NotBlank(message = "邮箱不能为空")
                              @Email(message = "邮箱格式不正确")
                              @Size(max = 254, message = "邮箱不能超过 254 个字符")
                              @Pattern(regexp = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", message = "邮箱格式不正确")
                              String email,
                              @NotBlank(message = "验证码不能为空")
                              @Pattern(regexp = "\\d{6}", message = "验证码必须为 6 位数字")
                              String code) {
    public RegisterRequest {
        email = email == null ? null : email.strip();
        code = code == null ? null : code.strip();
    }

    @Override
    public String toString() {
        return "RegisterRequest[username=" + username
                + ", password=<redacted>, email=<redacted>, code=<redacted>]";
    }
}
