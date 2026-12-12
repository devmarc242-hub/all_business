-- 046 : interface du responsable des opérations.
-- 1) Circuit de validation : action « return » (retour à l'agent pour correction),
--    distincte du rejet définitif.
-- 2) Réclamations : priorité de traitement exploitable par les opérations.
-- 3) Habilitations : traitement des réclamations par le responsable des opérations.
ALTER TABLE request_workflow_steps
  ALTER COLUMN action TYPE VARCHAR(20), ALTER COLUMN action SET NOT NULL;

ALTER TABLE request_workflow_steps ADD CONSTRAINT ck_request_workflow_steps_action CHECK (action IN ('transmit', 'validate', 'reject', 'return'));


ALTER TABLE support_tickets
  ADD COLUMN priority VARCHAR(20) NOT NULL DEFAULT 'normal';

ALTER TABLE support_tickets DROP CONSTRAINT IF EXISTS ck_support_tickets_priority;

ALTER TABLE support_tickets ADD CONSTRAINT ck_support_tickets_priority CHECK (priority IN ('low', 'normal', 'high', 'urgent'));

CREATE INDEX IF NOT EXISTS idx_tickets_priority ON support_tickets (priority);

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN ('ticket.handle','ticket.create')
WHERE r.code = 'ops_manager'
ON CONFLICT DO NOTHING;
