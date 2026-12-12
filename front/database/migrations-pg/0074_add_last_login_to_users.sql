-- 074 : last_login for inactivity detection
ALTER TABLE users ADD COLUMN last_login TIMESTAMPTZ NULL DEFAULT NULL;
