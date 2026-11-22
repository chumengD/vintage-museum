CREATE TABLE favorites (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES app_users(id),
    target_type VARCHAR(16) NOT NULL,
    target_id UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_favorites_user_target UNIQUE (user_id, target_type, target_id),
    CONSTRAINT ck_favorites_target_type CHECK (target_type IN ('SERIES', 'VERSION'))
);
CREATE INDEX idx_favorites_target ON favorites(target_type, target_id);
CREATE INDEX idx_favorites_user_created ON favorites(user_id, target_type, created_at);
