CREATE TABLE content_revisions (
    id UUID PRIMARY KEY,
    target_type VARCHAR(16) NOT NULL,
    target_id UUID NOT NULL,
    revision_no INT NOT NULL,
    editor_id UUID NOT NULL REFERENCES app_users(id),
    changes TEXT NOT NULL,
    note VARCHAR(200),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uk_revisions_target_no UNIQUE (target_type, target_id, revision_no),
    CONSTRAINT ck_revisions_target_type CHECK (target_type IN ('SERIES', 'VERSION'))
);
CREATE INDEX idx_revisions_target ON content_revisions(target_type, target_id, revision_no);
CREATE INDEX idx_revisions_editor ON content_revisions(editor_id);
