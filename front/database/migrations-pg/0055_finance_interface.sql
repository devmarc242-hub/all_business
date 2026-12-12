-- 055 : interface du responsable financier.
-- 1) Le barème des commissions porte désormais la catégorie et le statut, pour
--    suivre l'arborescence secteur → catégorie → sous-catégorie.
-- 2) L'étape financière peut être marquée « en cours d'examen » sans faire
--    avancer le circuit.
-- 3) Un reversement conserve la date à laquelle son examen a commencé.
ALTER TABLE commission_rates
  ADD COLUMN category VARCHAR(120) NULL,
  ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'active';

ALTER TABLE commission_rates DROP CONSTRAINT IF EXISTS ck_commission_rates_status;

ALTER TABLE commission_rates ADD CONSTRAINT ck_commission_rates_status CHECK (status IN ('active', 'inactive'));

ALTER TABLE request_workflow_steps
  ALTER COLUMN action TYPE VARCHAR(20), ALTER COLUMN action SET NOT NULL;

ALTER TABLE request_workflow_steps ADD CONSTRAINT ck_request_workflow_steps_action CHECK (action IN ('transmit', 'validate', 'reject', 'return', 'examine'));


ALTER TABLE payouts
  ADD COLUMN examined_at TIMESTAMPTZ NULL;
