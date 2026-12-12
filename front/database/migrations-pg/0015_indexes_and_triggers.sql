-- 015 : compteurs de références, index complémentaires et triggers d'immutabilité
-- (version PostgreSQL — écrite à la main, cf. scripts/mysql-to-pg.mjs)

-- Compteurs de numérotation continus (références internes et reçus).
CREATE TABLE IF NOT EXISTS sequence_counters (
  "name" VARCHAR(40) NOT NULL,
  "last_value" BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY ("name")
);

-- Index complémentaires
CREATE INDEX IF NOT EXISTS idx_missions_client ON missions (client_user_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_created ON payments (created_at);
CREATE INDEX IF NOT EXISTS idx_schedules_status ON payment_schedules (mission_id, status);

-- ---------------------------------------------------------------------------
-- Immutabilité : les écritures validées et les reçus émis ne sont ni modifiables
-- ni supprimables silencieusement. Toute correction passe par une écriture
-- inverse / une annulation tracée gérée par le service finance.
-- MySQL utilisait SIGNAL SQLSTATE '45000' ; PostgreSQL lève une exception
-- depuis une fonction de trigger unique, réutilisée par tous les triggers.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION ab_forbid_write() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% : %', TG_TABLE_NAME, COALESCE(TG_ARGV[0], 'modification interdite');
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_je_no_update ON journal_entries;
CREATE TRIGGER trg_je_no_update BEFORE UPDATE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION ab_forbid_write('est en ecriture seule : creez une ecriture inverse liee');

DROP TRIGGER IF EXISTS trg_je_no_delete ON journal_entries;
CREATE TRIGGER trg_je_no_delete BEFORE DELETE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION ab_forbid_write('est en ecriture seule : suppression interdite');

DROP TRIGGER IF EXISTS trg_jl_no_update ON journal_lines;
CREATE TRIGGER trg_jl_no_update BEFORE UPDATE ON journal_lines
  FOR EACH ROW EXECUTE FUNCTION ab_forbid_write('est en ecriture seule : creez une ecriture inverse liee');

DROP TRIGGER IF EXISTS trg_jl_no_delete ON journal_lines;
CREATE TRIGGER trg_jl_no_delete BEFORE DELETE ON journal_lines
  FOR EACH ROW EXECUTE FUNCTION ab_forbid_write('est en ecriture seule : suppression interdite');

DROP TRIGGER IF EXISTS trg_receipt_no_update ON receipts;
CREATE TRIGGER trg_receipt_no_update BEFORE UPDATE ON receipts
  FOR EACH ROW EXECUTE FUNCTION ab_forbid_write('est en ecriture seule : utilisez l annulation ou le remplacement trace');

DROP TRIGGER IF EXISTS trg_receipt_no_delete ON receipts;
CREATE TRIGGER trg_receipt_no_delete BEFORE DELETE ON receipts
  FOR EACH ROW EXECUTE FUNCTION ab_forbid_write('est en ecriture seule : suppression interdite');

-- Les journaux d'audit sont append-only.
DROP TRIGGER IF EXISTS trg_audit_no_update ON audit_logs;
CREATE TRIGGER trg_audit_no_update BEFORE UPDATE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION ab_forbid_write('est en ecriture seule');

DROP TRIGGER IF EXISTS trg_audit_no_delete ON audit_logs;
CREATE TRIGGER trg_audit_no_delete BEFORE DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION ab_forbid_write('est en ecriture seule');
