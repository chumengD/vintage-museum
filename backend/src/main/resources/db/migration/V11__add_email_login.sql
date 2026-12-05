-- 邮箱注册：只对已验证邮箱写入 email_normalized 并保证唯一；
-- 老账号的两列保持 NULL，不强制造假或回填。
ALTER TABLE app_users ADD COLUMN email_normalized VARCHAR(254);
ALTER TABLE app_users ADD COLUMN email_verified_at TIMESTAMP WITH TIME ZONE;

CREATE UNIQUE INDEX uk_app_users_email_normalized ON app_users (email_normalized);

CREATE TABLE email_verification_codes (
    id UUID PRIMARY KEY,
    email_normalized VARCHAR(254) NOT NULL,
    purpose VARCHAR(16) NOT NULL,
    code_hash VARCHAR(64) NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    consumed_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT ck_email_verification_codes_purpose CHECK (purpose IN ('REGISTER')),
    CONSTRAINT ck_email_verification_codes_attempts CHECK (attempts >= 0)
);

CREATE INDEX idx_email_verification_codes_lookup
    ON email_verification_codes (email_normalized, purpose, created_at);
CREATE INDEX idx_email_verification_codes_expires
    ON email_verification_codes (expires_at);
