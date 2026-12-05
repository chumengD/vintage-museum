# 邮箱验证码接口

已实现注册用邮箱验证码。验证码只用于确认注册邮箱归属，不用于登录；登录仍使用 username + password。

相关文档：[注册接口](register-api.md)、[登录接口](auth-api.md)、[总览与约定](api-overview.md)。

## POST /api/auth/email-verification/request

向指定邮箱发送 6 位数字验证码。不需要登录。

必要请求头：

```http
Content-Type: application/json
Origin: http://localhost:5173
X-App-Request: museum-web
```

请求体：

```json
{
  "email": "Museum@Example.com"
}
```

- email 必填，去首尾空白并转为小写后校验基本格式，最多 254 个字符。
- 无论邮箱是否已注册，成功都返回 202，避免账号枚举。
- 同一邮箱 60 秒内只能申请一次；在冷却期内再次申请返回 429，`details.retryAfterSeconds` 给出剩余秒数。
- 同一直接连接 IP 每分钟最多 10 次请求；超限返回 429 `EMAIL_CODE_RATE_LIMITED`，并带 `Retry-After`。
- 新验证码生成后，该邮箱之前未使用的验证码立即失效。
- 验证码 10 分钟有效，最多校验 5 次；达到上限后需要重新申请。
- 邮件发送失败不会把 SMTP 错误暴露给客户端；服务端记录日志，接口仍返回 202。

成功返回 `202 Accepted`，示例：

```json
{
  "expiresInSeconds": 600,
  "resendAfterSeconds": 60
}
```

响应包含 `Cache-Control: no-store` 和 `Pragma: no-cache`。

开发环境默认使用日志邮件发送器：验证码写入服务端日志；当 `museum.mail.enabled=false` 且 `museum.mail.dev-echo-code=true` 时，响应还会包含：

```json
{
  "expiresInSeconds": 600,
  "resendAfterSeconds": 60,
  "devCode": "123456"
}
```

`devCode` 只用于本机开发。生产配置必须设置 `museum.mail.enabled=true` 并配置 SMTP，此时响应不含 `devCode`，验证码只通过邮件发送。

## 错误

| 状态码 | code | 含义 |
| --- | --- | --- |
| 400 | VALIDATION_ERROR | 邮箱缺失或格式不合法、JSON 不合法或包含额外字段 |
| 403 | REQUEST_FORBIDDEN | Origin 不在白名单、缺失或自定义头不正确 |
| 415 | UNSUPPORTED_MEDIA_TYPE | 请求不是 application/json |
| 429 | EMAIL_CODE_RATE_LIMITED | 同一邮箱冷却中或同一 IP 超过限速，按 `Retry-After` 等待 |
| 500 | INTERNAL_ERROR | 服务异常，使用 requestId 排查 |

错误响应沿用 `{code, message, requestId, fieldErrors}` 格式，包含 `X-Request-Id` 与 `Cache-Control: no-store`。

## 数据与安全

- V11 新增 `email_verification_codes`：邮箱规范化值、用途（当前只有 `REGISTER`）、验证码 HMAC-SHA256 摘要、尝试次数、创建/过期/消费时间。
- 数据库不保存验证码明文；比较摘要时使用恒定时间比较。
- 验证码一次性使用，消费通过条件更新完成；并发使用同一验证码只有一次成功。
- 申请新码时在同一事务内作废旧码并插入新码，避免旧码继续可用。
- 默认请求限速按直接连接 IP 计数，单实例内存，重启重置；不采信 `X-Forwarded-For`。
- 注册成功后不签发 JWT；验证码只证明邮箱归属，不建立登录状态。
- 生产环境通过以下环境变量配置 SMTP：

```text
MUSEUM_MAIL_ENABLED=true
MUSEUM_SMTP_HOST=smtp.example.com
MUSEUM_SMTP_PORT=587
MUSEUM_SMTP_USERNAME=...
MUSEUM_SMTP_PASSWORD=...
MUSEUM_MAIL_FROM=no-reply@example.com
MUSEUM_EMAIL_CODE_SECRET=<至少 32 字节随机值>
```

`museum.mail.dev-echo-code` 在生产必须保持 false。公开部署必须使用 HTTPS；验证码邮件正文不包含用户密码或其他敏感资料。

## 验证

在 IDEA 中打开 `api/email-verification.http`，先请求验证码，再把返回的 `devCode`（或日志中的验证码）填入 `api/register.http` 的 `code` 字段。

自动测试覆盖：验证码发送、开发回显开关、同邮箱冷却、不同邮箱不受影响、IP 限速、错误码、过期码、复用码、新码废旧码、5 次尝试上限、注册成功后邮箱已验证。
