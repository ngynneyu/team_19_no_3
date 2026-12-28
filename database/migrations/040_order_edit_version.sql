-- Existing databases only. Check SHOW COLUMNS FROM orders LIKE 'edit_version' first.
-- Apply once before deploying No13. Fresh databases get this column from 03.
ALTER TABLE orders ADD COLUMN edit_version BIGINT UNSIGNED NOT NULL DEFAULT 0 AFTER note;
