-- 049 : circuit complet de signature des ordres de mission.
-- Agent (signature du dossier) → opérations (vérification + signature finale)
-- → responsable financier (validation). Chaque étape est horodatée et
-- nominative ; le PDF conserve toutes les signatures déjà apposées.
ALTER TABLE mission_orders
  ADD COLUMN ops_verified_at TIMESTAMPTZ NULL,
  ADD COLUMN ops_signer_name VARCHAR(160) NULL,
  ADD COLUMN ops_signed_at TIMESTAMPTZ NULL,
  ADD COLUMN returned_for_correction_at TIMESTAMPTZ NULL,
  ADD COLUMN correction_reason VARCHAR(500) NULL,
  ADD COLUMN finance_submitted_at TIMESTAMPTZ NULL,
  ADD COLUMN finance_validator_name VARCHAR(160) NULL,
  ADD COLUMN finance_validated_at TIMESTAMPTZ NULL,
  ADD COLUMN finance_decision VARCHAR(20) NULL,
  ADD COLUMN finance_reason VARCHAR(500) NULL;

ALTER TABLE mission_orders DROP CONSTRAINT IF EXISTS ck_mission_orders_finance_decision;

ALTER TABLE mission_orders ADD CONSTRAINT ck_mission_orders_finance_decision CHECK (finance_decision IN ('approved', 'rejected'));
