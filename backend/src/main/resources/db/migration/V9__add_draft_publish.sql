-- 草稿/发布：状态、首次发布时间、发布唯一键与 V12 最小字段集。
-- 历史数据全部视为已发布；草稿对象不写 published_*，因此唯一索引允许多个 NULL。

ALTER TABLE software_series ADD COLUMN status VARCHAR(16) DEFAULT 'PUBLISHED' NOT NULL;
ALTER TABLE software_series ADD COLUMN published_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE software_series ADD COLUMN published_normalized_name VARCHAR(200);
UPDATE software_series
SET published_at = created_at,
    published_normalized_name = normalized_name;
ALTER TABLE software_series ALTER COLUMN description DROP NOT NULL;
ALTER TABLE software_series ALTER COLUMN category DROP NOT NULL;
ALTER TABLE software_series DROP CONSTRAINT uk_series_normalized_name;
CREATE UNIQUE INDEX uk_series_published_name ON software_series(published_normalized_name);
CREATE INDEX idx_series_status_created ON software_series(status, created_at, id);
CREATE INDEX idx_series_creator_status_updated ON software_series(created_by, status, updated_at, id);

ALTER TABLE software_versions ADD COLUMN status VARCHAR(16) DEFAULT 'PUBLISHED' NOT NULL;
ALTER TABLE software_versions ADD COLUMN published_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE software_versions ADD COLUMN published_normalized_number VARCHAR(200);
ALTER TABLE software_versions ADD COLUMN number_status VARCHAR(16) DEFAULT 'EXACT' NOT NULL;
ALTER TABLE software_versions ADD COLUMN number_text VARCHAR(100);
ALTER TABLE software_versions ADD COLUMN date_status VARCHAR(16) DEFAULT 'EXACT' NOT NULL;
ALTER TABLE software_versions ADD COLUMN release_date_text VARCHAR(100);
ALTER TABLE software_versions ADD COLUMN icon_choice VARCHAR(16) DEFAULT 'INHERIT' NOT NULL;
ALTER TABLE software_versions ADD COLUMN screenshots_omitted BOOLEAN DEFAULT FALSE NOT NULL;
UPDATE software_versions
SET published_at = created_at,
    published_normalized_number = normalized_number;
UPDATE software_versions
SET date_status = 'UNKNOWN'
WHERE release_date IS NULL;
ALTER TABLE software_versions ALTER COLUMN version_number DROP NOT NULL;
ALTER TABLE software_versions ALTER COLUMN normalized_number DROP NOT NULL;
ALTER TABLE software_versions DROP CONSTRAINT uk_versions_series_platform_number;
CREATE UNIQUE INDEX uk_versions_published_number
    ON software_versions(series_id, platform, published_normalized_number);
CREATE INDEX idx_versions_series_status_created
    ON software_versions(series_id, status, created_at, id);
CREATE INDEX idx_versions_creator_status_updated
    ON software_versions(created_by, status, updated_at, id);
