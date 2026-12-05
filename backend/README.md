# 中国互联网数字记忆博物馆后端

技术栈：Spring Boot 4.1.2、Java 21、Maven、Spring Security、JPA、PostgreSQL 17。
已实现用户表和注册接口，密码使用 Argon2id 保存，数据库由 Flyway 初始化。
已实现 username + password 登录、JWT Cookie 认证、查询当前用户及退出；邮箱注册需要验证码确认归属，登录仍只使用 username，不发送验证码。
已新增软件系列创建、可选小图标上传、公开分页列表及详情查询；接口约定见 [系列接口说明](docs/series-api.md)，IDEA 示例见 `api/series.http`。
已实现系列下添加版本、按平台分页浏览及版本详情，详见 [版本接口说明](docs/version-api.md) 和 `api/version.http`。
已实现版本截图单张上传、多张关联、公开分页列表与图片读取，详见 [截图接口说明](docs/screenshot-api.md) 和 `api/screenshot.http`。
已实现版本评论与回复、系列/版本收藏与「我的收藏」，详见 [评论接口说明](docs/comments-api.md) 与 [收藏接口说明](docs/favorites-api.md)。
已实现系列/版本编辑、删除、修改历史与贡献者，详见 [编辑与修改历史](docs/editing-api.md)。
已实现个人资料编辑、头像上传/读取/删除、公开贡献者档案与统计、公开/本人贡献列表，详见 [个人资料接口](docs/profile-api.md) 与 [个人主页业务逻辑](docs/profile-page.md)。
已实现草稿与发布（V9，含发布所需最小字段）：草稿仅属主可见、草稿箱、系列/版本发布五项校验、影子唯一键与公开查询状态过滤，详见 [草稿与发布](docs/drafts-api.md)。
已实现邮箱注册验证码（V11）：先请求 6 位验证码，再提交 username/password/email/code 注册；邮箱验证后唯一，登录仍使用 username。详见 [注册接口](docs/register-api.md) 与 [邮箱验证码接口](docs/email-verification-api.md)。

已设计但尚未实现的能力（只有文档，没有代码）：标签/来源/版本图标、修改密码与找回密码、服务端搜索与统计。先从 [接口设计总览](docs/api-overview.md) 读约定与权限矩阵，再按模块查看 [标签与来源](docs/tags-source-icon-api.md)、[密码](docs/password-api.md)、[搜索与统计](docs/search-stats-api.md)。

## 在 IntelliJ IDEA 中运行

1. 打开本目录的 `pom.xml`，作为 Maven 项目导入并等待依赖下载完成。
2. 在 Project Structure 中将 Project SDK 设为 JDK 21，Maven Runner 也使用 JDK 21。
3. 运行 `cn.digitalmemory.museum.MuseumApplication` 的 `main` 方法。
4. 工作目录设为项目根目录，控制台显示 `Started MuseumApplication` 即启动成功。
5. 默认监听 `127.0.0.1:8080`，点击 IDEA 的停止按钮结束运行。

默认使用 `dev` 配置，仅用于本机开发。没有网页首页；直接在地址栏访问受保护路径仍会返回 401。
注册使用 `POST /api/auth/register`，需先通过 `POST /api/auth/email-verification/request` 获取验证码；可在 IDEA 中依次打开 `api/email-verification.http` 与 `api/register.http` 执行，完整约定见 [注册接口说明](docs/register-api.md) 与 [邮箱验证码接口](docs/email-verification-api.md)。
登录全流程可打开 `api/auth.http` 按顺序执行，详见 [登录接口说明](docs/auth-api.md)。
在 IDEA 中重新加载 Maven 依赖，停止旧进程后再运行启动类。Flyway 会自动建表，但首次启动前需要先创建 PostgreSQL 角色与数据库。
运行时数据库是本机 PostgreSQL 17（默认 `jdbc:postgresql://127.0.0.1:5432/museum`）。首次使用先确认 `postgresql-x64-17` 服务在运行，并在本目录执行一次建库脚本（需要 postgres 超级用户密码）：

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -f scripts/init-postgres.sql
```

脚本幂等创建应用账号 `museum_app`（开发演示口令 `museum-dev-only`）、开发库 `museum` 和冒烟测试库 `museum_test`，并检查数据库编码必须为 UTF8。
连接信息可用 `MUSEUM_DB_URL` / `MUSEUM_DB_USERNAME` / `MUSEUM_DB_PASSWORD` 覆盖；公开部署必须使用强口令和独立部署配置，此开发配置不用于公开服务。
开发环境首次启动会自动在 `data/jwt-secret.key` 保存随机 JWT 密钥；重启沿用，不要删除或提交。
用户头像默认保存在 `data/uploads/avatars/`，可用 `MUSEUM_AVATARS_DIR`（或 `museum.storage.avatars`）覆盖；头像由服务端统一重编码为 PNG。
开发环境默认不连 SMTP，验证码写入日志并在响应中回显 `devCode`；生产必须设置 `MUSEUM_MAIL_ENABLED=true`、`MUSEUM_SMTP_HOST`/`MUSEUM_SMTP_PORT`/`MUSEUM_SMTP_USERNAME`/`MUSEUM_SMTP_PASSWORD`、`MUSEUM_MAIL_FROM` 与 `MUSEUM_EMAIL_CODE_SECRET`，并保持 `museum.mail.dev-echo-code=false`。
不需要手动配置开发密钥。部署时应启用独立配置，并通过 `MUSEUM_JWT_SECRET` 提供 Base64 编码的安全随机密钥。

## 命令行

在项目根目录执行（系统已安装 Maven 3.6.3+ 和 JDK 21）：

```text
mvn clean verify
mvn spring-boot:run
```

或构建后运行：

```text
java -jar target/museum-backend-0.0.1-SNAPSHOT.jar
```

自动化测试默认使用 H2 内存数据库，不读取或修改开发数据库。
另有一组默认跳过的真实 PostgreSQL 冒烟测试，只有显式提供连接时才运行（目标库必须是专用的 `museum_test`）：

```text
$env:MUSEUM_TEST_PG_URL='jdbc:postgresql://127.0.0.1:5432/museum_test'
$env:MUSEUM_TEST_PG_USERNAME='museum_app'
$env:MUSEUM_TEST_PG_PASSWORD='museum-dev-only'
mvn -Dmaven.repo.local=.maven/repository test -Dtest=PostgresSchemaTests
```

该测试会在 PostgreSQL 上重放全部 Flyway 迁移、让 Hibernate 执行 `validate`，并验证 UUID 与 `timestamp with time zone` 的读写往返。

本次建立项目时，为避免修改全局 Maven 缓存，依赖下载到项目的 `.maven/repository/`。
如需复用这份缓存，可执行：

```text
mvn -Dmaven.repo.local=.maven/repository verify
mvn -Dmaven.repo.local=.maven/repository spring-boot:run
```

项目骨架已通过构建、数据库及启动检查，用户已确认能够在 IDEA 启动。
119 项自动测试通过（另有 3 项 PostgreSQL 用例在未设置 MUSEUM_TEST_PG_URL 时跳过），覆盖邮箱验证码（发送、冷却、过期、复用、尝试上限、开发回显）、注册、邮箱及数据库升级、登录、JWT 校验、Cookie 退出、统一 API 写请求防护（Origin、X-App-Request、CSRF 豁免、公开 GET 可选认证）、系列与图标、版本及截图上传、图片限制、失败清理、评论与回复、收藏与我的收藏、编辑/删除/修订/贡献者、个人资料与头像、公开档案与统计、公开/本人贡献列表、草稿与发布（可见性、草稿箱、五项校验、发布后公开）及公开浏览，使用隔离数据库和测试上传目录。
另在真实 PostgreSQL 17 上验证：显式提供 `MUSEUM_TEST_PG_URL` 后，`PostgresSchemaTests` 的 3 项用例通过（重放全部 11 个 Flyway 迁移（V1–V11）、Hibernate `validate`、UUID 与 `timestamp with time zone` 往返、V10/V11 列类型）；用打包后的 jar 连接 `museum` 库完成注册 201、登录 200、`/api/auth/me` 200、创建系列/版本/截图各 201、读取截图图片 200。
重启该 jar 后 Flyway 输出 `Schema "public" is up to date. No migration necessary.`，原账号登录与系列列表仍返回 200，确认迁移可重复执行且数据持久保存。冒烟测试账号、系列与上传文件位于隔离库和 `target/smoke/`，不进版本库。

## 账号规则

- 用户名：2～32 位，英文字母、数字、下划线；去除首尾空格并转小写后校验，数据库唯一。
- 密码：4～64 个 Unicode 码点；不去空格、不改大小写、不截断；注册和登录使用同一编码器。
- 邮箱：注册时必填，需先收取 6 位验证码；去空白并转小写，校验基本格式及最长 254 字符，已验证邮箱全局唯一。登录仍只使用 username，不需要验证码。历史账号的旧邮箱不自动回填、不视为已验证。
- 注册成功后手动登录，不自动签发 JWT。
- 登录采用 30 分钟 JWT + HttpOnly Cookie，不做 refresh token，过期重新登录。退出只清除当前浏览器 Cookie，已复制的 JWT 到期前仍可能使用；重复登录及单纯修改密码不会自动撤销旧 JWT。设计中的改密接口会递增 `token_version` 使旧 JWT 立即失效，见 [密码接口说明](docs/password-api.md)。

注册成功不自动登录。通过注册接口创建测试账号；项目不包含默认业务用户。
登录后 GET /api/auth/me 返回当前用户；退出后浏览器不再携带 Cookie，该请求返回 401。
