-- Existing installations only. Run once before deploying the updated API.
ALTER TABLE users ADD COLUMN session_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER status;
