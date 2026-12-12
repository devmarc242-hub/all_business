-- 054 : permission de gestion du barème officiel des commissions.
INSERT INTO permissions (code, description)
VALUES ('commission.manage', 'Gérer le barème officiel des commissions')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code = 'commission.manage'
WHERE r.code IN ('finance_validator', 'admin')
ON CONFLICT DO NOTHING;
