CREATE TABLE version_comments (
    id UUID PRIMARY KEY,
    version_id UUID NOT NULL REFERENCES software_versions(id),
    parent_id UUID,
    author_id UUID NOT NULL REFERENCES app_users(id),
    content VARCHAR(1000) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_comments_version_parent_created
    ON version_comments(version_id, parent_id, created_at, id);
