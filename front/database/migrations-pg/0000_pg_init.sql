-- 000 : amorçage PostgreSQL (généré par scripts/mysql-to-pg.mjs).
-- Reproduit l'effet de « ON UPDATE CURRENT_TIMESTAMP » de MySQL.
CREATE OR REPLACE FUNCTION ab_touch_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
