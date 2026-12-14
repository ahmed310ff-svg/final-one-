-- Existing database: apply once before deploying these code changes.
-- Accounts previously hard-deleted cannot safely be restored; this column only supports future soft deletion.
ALTER TABLE users ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0;
