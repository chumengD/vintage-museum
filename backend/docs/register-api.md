# 注册接口

已实现邮箱注册：注册前必须先向邮箱发送 6 位验证码，注册时提交该验证码。登录仍使用 username + password，见 [登录接口说明](auth-api.md)；验证码接口见 [邮箱验证码接口说明](email-verification-api.md)。

## 请求

`POST /api/auth/register`，不需要登录。

必要请求头：

```http
Content-Type: application/json
Origin: http://localhost:5173
X-App-Request: museum-web
```

请求体：

```json
{
  "username": "Museum_01",
  "password": "1234",
  "email": "Museum@Example.com",
  "code": "123456"
}
```

- 用户名：去首尾空白后校验 2～32 位 ASCII 英文字母、数字、下划线，再以小写保存；登录复用同一规则。
- 密码：4～64 个 Unicode 码点，中文、空格、表情均可；不去空格、不改大小写、不截断。
- email：必填，校验基本邮箱格式，最多 254 个字符；去首尾空白并转为小写后保存。邮箱不区分大小写，注册成功后返回规范化后的地址。
- code：必填，6 位数字，必须与最近一次发往该邮箱、尚未消费且未过期的验证码一致；有效期 10 分钟，每个验证码只能使用一次。
- 验证码由 `POST /api/auth/email-verification/request` 发送。同一邮箱 60 秒内只能申请一次；重新申请会使旧验证码失效。
- 确认密码在前端检查，不传给后端。缺失 username/password/email/code、非法 JSON、额外字段（包括 id、status）返回 400。
- 前端按实际来源发送请求。默认白名单包含 localhost 和 127.0.0.1 的 5173、3000、8080 端口。
- 在 IDEA Run Configuration 的环境变量中设置 `MUSEUM_ALLOWED_ORIGINS` 可以覆盖白名单，多个来源用逗号分隔，不能使用通配符。
- 浏览器会自动发送 Origin；Postman、IDEA HTTP Client 等工具必须显式填写。
- 跨域预检允许 POST、Content-Type、X-App-Request。

## 成功

`201 Created`，示例：

```json
{
  "user": {
    "id": "6d680949-6726-4885-82cd-4bbf18abfb5e",
    "username": "museum_01",
    "email": "museum@example.com"
  }
}
```

响应包含 `Cache-Control: no-store`，不包含密码、哈希或 JWT，不设置或删除登录 Cookie。
注册成功即表示邮箱已通过验证码确认归属，但注册不会自动登录；前端显示注册成功后跳转登录页，由用户通过 `POST /api/auth/login` 登录。

## 错误

```json
{
  "code": "VALIDATION_ERROR",
  "message": "请检查输入字段",
  "requestId": "随机请求标识",
  "fieldErrors": {
    "password": "密码须为 4～64 个字符"
  }
}
```

错误响应包含 `X-Request-Id`。fieldErrors 在非字段错误时为空对象，不回显提交的密码或验证码。

| 状态码 | code | 含义 |
| --- | --- | --- |
| 400 | VALIDATION_ERROR | 字段不合法、JSON 不合法或包含额外字段 |
| 400 | VERIFICATION_CODE_INVALID | 验证码错误、已过期、已被使用或尝试次数过多 |
| 403 | REQUEST_FORBIDDEN | Origin 不在白名单、缺失或自定义头不正确 |
| 409 | USERNAME_ALREADY_EXISTS | 用户名已被注册，包括大小写不同的同名账号 |
| 409 | EMAIL_ALREADY_EXISTS | 该邮箱已被其他账号验证使用，包括大小写不同的同一邮箱 |
| 415 | UNSUPPORTED_MEDIA_TYPE | 请求不是 application/json |
| 429 | REGISTER_RATE_LIMITED | 超过注册限速，按 Retry-After 秒数等待 |
| 500 | INTERNAL_ERROR | 服务异常，使用 requestId 排查 |

如果来源或请求头不合法，会优先返回 403；来源合法但已经达到限速时，优先返回 429。
来源被拒绝时浏览器可能只显示跨域错误，这是不向该来源开放响应的预期行为。

## 数据与安全

- app_users 保存 UUID、唯一用户名、Argon2id 密码哈希、规范化邮箱、邮箱验证时间、状态、创建/更新时间。
- 新注册账号的 `email` 存规范化小写地址，`email_normalized` 用于唯一约束，`email_verified_at` 记录验证码通过时间。
- 已验证邮箱全局唯一；并发注册同一邮箱时由数据库唯一约束保证只有一条成功，冲突转换为 409。
- 历史账号的旧 email 不自动回填、不视为已验证；本次不提供老账号补验证入口，邮箱登录留待后续阶段。
- 验证码只存 HMAC-SHA256 摘要，不存明文；有效期 10 分钟，一次性使用，错误尝试最多 5 次，重新申请使旧码失效。
- 已有数据库通过 V11 迁移增加邮箱规范化列、验证时间列与 `email_verification_codes` 表；旧用户邮箱保持原值。不修改已执行的迁移脚本，不需要删库。
- Flyway 首次启动自动建表，之后校验版本；JPA 只验证表结构，不自动改表。
- 并发创建同名账号时，数据库唯一约束确保只有一条记录；冲突转换为 409。
- Argon2id 参数：16 字节随机盐、32 字节哈希、19 MiB 内存、2 次迭代、并行度 1。注册和登录共享 PasswordEncoder。
- 默认同一直接连接 IP 每分钟最多 10 次注册 POST 请求；验证码请求另有独立限速。单实例内存计数，重启重置。
- 不采信客户端的 X-Forwarded-For。反向代理部署前需要专门配置可信代理。
- 来源检查、自定义头、严格 CORS 防护注册 POST；Spring Security 只对公开 auth POST 豁免默认 CSRF token 检查。
- 公开部署仍需 HTTPS，并通过环境变量配置 SMTP 与独立部署密钥。

## 验证

先运行 `api/email-verification.http` 获取验证码，再运行 `api/register.http`。
开发配置在响应中回显 `devCode` 并写入日志；生产配置不返回验证码，只通过邮件发送。
首次请求返回 201，再次使用同一邮箱返回 409。

自动测试包含验证码请求/冷却/过期/复用/尝试上限、邮箱规范化与唯一性、用户名与密码边界、Unicode 密码、密码哈希和随机盐、重复和并发注册、非法 JSON/字段、来源/预检、429 限速等。
测试数据库与本地文件数据库隔离，不创建或清除开发用户。
