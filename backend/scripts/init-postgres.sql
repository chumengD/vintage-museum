-- 为「中国互联网数字记忆博物馆」后端创建本机 PostgreSQL 17 开发账号与数据库。
-- 幂等：重复执行会跳过已存在的角色/库。
--
-- 用法（在 backend/ 目录下，需要 postgres 超级用户密码）：
--   & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -h 127.0.0.1 -p 5432 -U postgres -f scripts/init-postgres.sql
--
-- 本机开发口令与 application-dev.yml 中 MUSEUM_DB_PASSWORD 的默认值一致（museum-dev-only）。
-- 生产环境必须改用强口令，并通过 MUSEUM_DB_URL / MUSEUM_DB_USERNAME / MUSEUM_DB_PASSWORD
-- 注入应用，不要沿用这里的演示值。
--
-- 生成的库：
--   museum       开发运行库（mvn spring-boot:run 默认连接）
--   museum_test  可选 PostgreSQL 冒烟测试库（PostgresSchemaTests 使用）

\set ON_ERROR_STOP on

-- 应用账号：只创建，不改已有角色口令。
SELECT 'CREATE ROLE museum_app LOGIN PASSWORD ''museum-dev-only'''
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'museum_app')
\gexec

-- 开发库。
SELECT 'CREATE DATABASE museum OWNER museum_app'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'museum')
\gexec

-- 冒烟测试库（PostgresSchemaTests 会在这上面重放迁移，不要指向开发库）。
SELECT 'CREATE DATABASE museum_test OWNER museum_app'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'museum_test')
\gexec

\echo 'server_encoding（必须为 UTF8，否则中文数据会乱码）:'
SHOW server_encoding;

\echo '数据库清单:'
SELECT datname AS database,
       pg_encoding_to_char(encoding) AS encoding,
       datcollate AS collate
FROM pg_database
WHERE datname IN ('museum', 'museum_test')
ORDER BY datname;
