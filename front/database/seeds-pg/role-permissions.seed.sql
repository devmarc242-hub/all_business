-- Seed : association rôles ↔ permissions (§5.3)
-- Un rôle regroupe des permissions ; les permissions restent distinctes même en cas de cumul de rôles.
-- Client particulier / entreprise / tiers : uniquement SES dossiers.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('request.create','request.view_own','mission.view_own','mission.confirm','payment.view_own','receipt.view_own',
 'kyc.submit','kyc.view_own','ticket.create','message.participate','catalog.view','dashboard.operational',
 'provider.search')
WHERE r.code IN ('client','client_company')
ON CONFLICT DO NOTHING;

-- Vendeur : publie et gère SES produits, consulte le catalogue (§5.1 profil Vendeur).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('product.manage_own','catalog.view','dashboard.operational','request.create','message.participate',
 'ticket.create','receipt.view_own','payment.view_own','provider.search')
WHERE r.code = 'vendeur'
ON CONFLICT DO NOTHING;

-- Client tiers : aucun droit tant que ses règles ne sont pas précisées (§4.4).
-- Prestataire : éligibilité KYC appliquée par le backend (R1).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('catalog.view','provider.view_own','provider.manage_own','mission.view_own','mission.accept',
 'mission.decline','mission.start','mission.evidence','mission.end','payment.view_own',
 'receipt.view_own','commission.view','payout.view_own','kyc.submit','kyc.view_own','message.participate',
 'ticket.create','dashboard.operational')
WHERE r.code = 'provider'
ON CONFLICT DO NOTHING;

-- Agent du centre d'appels — fonctionnalités du §4.6, complétées par la consigne du
-- scénario 4 : il reçoit et traite la demande, puis PRÉPARE et ENVOIE l'ordre de
-- mission en fixant le montant du prestataire et la commission ALL BUSINESS (5→30 %).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('request.view_all','request.assign','request.update','message.participate',
 'ticket.create','ticket.handle','dashboard.operational','export.run','catalog.view',
 'mission.view_all','mission.create_order','mission.send_order',
 'provider.view_all','provider.search','kyc.view_queue','kyc.review')
WHERE r.code = 'agent_call'
ON CONFLICT DO NOTHING;

-- Superviseur : contrôle qualité + escalation (pas de droits financiers)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('request.view_all','request.assign','request.update','mission.view_all','mission.hold',
 'message.participate','ticket.handle','dashboard.operational','export.run','audit.view','catalog.view',
 'kyc.view_queue','kyc.review')
WHERE r.code = 'supervisor_call'
ON CONFLICT DO NOTHING;

-- Agent KYC : consultations sensibles journalisées
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('kyc.view_queue','kyc.review','catalog.view','request.view_all','message.participate',
 'dashboard.operational','export.run')
WHERE r.code = 'agent_kyc'
ON CONFLICT DO NOTHING;

-- Agent financier / caissier : enregistre, ne valide pas au-dessus du seuil
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('payment.view_all','payment.register','payment.confirm','payment.refund','payout.prepare',
 'payout.view_all','finance.accounts','finance.balances','finance.transfer','receipt.view_all',
 'commission.view','mission.view_all','dashboard.operational','dashboard.financial','export.run',
 'message.participate')
WHERE r.code = 'agent_finance'
ON CONFLICT DO NOTHING;

-- Administrateur principal (§4.13) : administration générale + fonctionnalités
-- informatiques ex-§4.14 + responsabilités des fonctions supprimées (opérations,
-- validation des opérations sensibles). Il NE PEUT PAS valider une opération qu'il a
-- lui-même enregistrée : la séparation des tâches reste appliquée côté service (R4).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('users.manage','roles.assign','settings.manage','audit.view','catalog.admin','kyc.view_queue',
 'kyc.review','request.view_all','request.assign','request.update','mission.view_all',
 'mission.create_order','mission.send_order','mission.hold','mission.cancel','mission.close',
 'mission.confirm','mission.manage_template','provider.view_all','provider.search','product.review',
 'sale.view_all','sale.record',
 'payment.view_all','payment.validate','payment.register','payment.confirm','payment.refund',
 'payout.view_all','payout.validate','payout.prepare','commission.view','receipt.view_all',
 'receipt.cancel','finance.accounts','finance.balances','finance.journal','finance.reconcile',
 'finance.transfer','dashboard.operational','dashboard.financial','export.run',
 'ticket.handle','message.participate','message.moderate','notification.manage')
WHERE r.code = 'admin'
ON CONFLICT DO NOTHING;

-- Responsable des opérations (§4.9) — RÉTABLI le 03/11 : pilote les demandes et les
-- missions, prépare et ENVOIE l'ordre de mission, suit retards, refus et clôtures.
-- AUCUN droit financier : il transmet les dossiers qui exigent une décision financière.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('request.view_all','request.assign','request.update','mission.view_all',
 'mission.create_order','mission.send_order','mission.hold','mission.cancel','mission.close',
 'mission.confirm','mission.manage_template','provider.view_all','provider.search','catalog.view',
 'dashboard.operational','export.run','message.participate','message.moderate')
WHERE r.code = 'ops_manager'
ON CONFLICT DO NOTHING;

-- Responsable financier / second valideur (§4.11) — RÉTABLI le 03/11 : examine et
-- valide (ou rejette avec motif) les opérations au-dessus du seuil. Il ne les ENREGISTRE
-- jamais : la séparation créateur / valideur (R4) est donc structurellement respectée.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN
('payment.view_all','payment.validate','payout.view_all','payout.validate',
 'commission.view','commission.manage','sale.view_all','receipt.view_all','finance.accounts','finance.balances',
 'finance.journal','finance.reconcile','mission.view_all',
 'dashboard.financial','export.run','message.participate')
WHERE r.code = 'finance_validator'
ON CONFLICT DO NOTHING;

-- Retrait de la publicité des espaces clients (bases déjà initialisées).
DELETE FROM role_permissions rp USING roles r, permissions p
WHERE r.id = rp.role_id
  AND p.id = rp.permission_id
  AND r.code IN ('client', 'client_company')
  AND p.code = 'ad.manage_own';

-- Publicité / Espace promotion : fonctionnalité du VENDEUR (consigne du 06/11).
-- Le vendeur demande l'accès ; l'agent compétent (ad.review) l'accorde ou le refuse.
-- Les clients particuliers et entreprises n'ont plus cette fonctionnalité.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN ('ad.manage_own', 'sale.record', 'sale.view_own')
WHERE r.code = 'vendeur'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
ON p.code IN ('ad.view_all','ad.review','ad.manage_own')
WHERE r.code = 'admin'
ON CONFLICT DO NOTHING;
