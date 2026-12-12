-- 02 — DONNÉES DE BASE (référentiels)
-- ALL BUSINESS — plateforme de mise en relation économique (Congo-Brazzaville)
-- Fichier généré par scripts/build-supabase-sql.mjs. Ne pas modifier à la main.
--
-- À exécuter après 01_schema.sql.
-- Rôles, permissions, catalogue des secteurs et paramètres par défaut.
-- Aucun compte utilisateur : les comptes se créent par l’inscription.
-- Voir SUPABASE.md pour nommer le premier administrateur.
-- ===== roles.seed.sql =====
-- Seed : rôles (§4 du cahier des charges — revu le 03/11)
-- Purge idempotente des rôles supprimés sur instruction (bases déjà initialisées) :
-- visiteur public, comptable, administrateur informatique (fusionné dans l'admin),
-- direction, auditeur autorisé.
-- RÉTABLIS le 03/11 (décision utilisateur) : responsable des opérations (§4.9) et
-- responsable financier / second valideur (§4.11) — la chaîne de gestion des missions
-- repasse d'un acteur au suivant, et la double validation (R4) retrouve un second
-- valideur distinct du créateur.
DELETE FROM user_roles ur USING roles r
WHERE r.id = ur.role_id
  AND r.code IN ('public_visitor','accountant','admin_it','direction','auditor');

DELETE FROM role_permissions rp USING roles r
WHERE r.id = rp.role_id
  AND r.code IN ('public_visitor','accountant','admin_it','direction','auditor');

DELETE FROM roles
WHERE code IN ('public_visitor','accountant','admin_it','direction','auditor');

INSERT INTO roles (code, label, description, is_internal) VALUES
('client', 'Client particulier', 'Demande des services, suit ses missions et règle les sommes prévues', 0),
('client_company', 'Client entreprise', 'Demande des services pour le compte d une organisation', 0),
('client_tier', 'Client tiers', 'Profil tiers — inactif tant que ses règles ne sont pas précisées (§4.4)', 0),
('provider', 'Prestataire', 'Présente ses compétences, reçoit et exécute les missions', 0),
('vendeur', 'Vendeur', 'Propose et vend ses produits sur la plateforme', 0),
('agent_call', 'Agent du centre d appels', 'Enregistre, oriente et suit les demandes (§4.6)', 1),
('supervisor_call', 'Superviseur du centre d appels', 'Contrôle la qualité et le traitement des demandes', 1),
('agent_kyc', 'Agent KYC', 'Vérifie identité et documents', 1),
('agent_finance', 'Agent financier / caissier', 'Enregistre les opérations financières', 1),
('ops_manager', 'Responsable des opérations', 'Pilote le traitement des demandes et des missions : affectation, ordre de mission, suivi (§4.9)', 1),
('finance_validator', 'Responsable financier / second valideur', 'Contrôle et valide les opérations sensibles au-delà du seuil — jamais créateur de l opération (§4.11, R4)', 1),
('admin', 'Administrateur principal', 'Comptes internes, rôles, paramètres, exploitation informatique et validations financières', 1)
ON CONFLICT DO NOTHING;

-- ===== permissions.seed.sql =====
-- Seed : permissions unitaires (§5.3 — action précise : consulter, créer, modifier, valider, exporter, annuler)
INSERT INTO permissions (code, description) VALUES
('request.create', 'Créer une demande de service'),
('request.view_own', 'Consulter ses propres demandes'),
('request.view_all', 'Consulter toutes les demandes'),
('request.assign', 'Affecter une demande à un agent'),
('request.update', 'Modifier l état d une prise en charge'),
('mission.view_own', 'Consulter ses propres missions'),
('mission.view_all', 'Consulter toutes les missions'),
('mission.create_order', 'Créer un ordre de mission'),
('mission.send_order', 'Envoyer un ordre de mission'),
('mission.accept', 'Accepter une mission (prestataire)'),
('mission.decline', 'Refuser une mission avec motif'),
('mission.start', 'Signaler le démarrage'),
('mission.evidence', 'Ajouter des preuves d exécution'),
('mission.end', 'Signaler la fin de la prestation'),
('mission.confirm', 'Confirmer l exécution (client)'),
('mission.close', 'Clôturer une mission'),
('mission.hold', 'Mettre une mission en attente'),
('mission.cancel', 'Annuler une mission'),
('mission.manage_template', 'Renseigner et modifier le modèle d ordre de mission'),
('kyc.submit', 'Soumettre un dossier KYC'),
('kyc.view_own', 'Consulter son dossier KYC'),
('kyc.view_queue', 'Consulter la file des dossiers'),
('kyc.review', 'Examiner et décider d un dossier KYC'),
('catalog.view', 'Consulter le catalogue'),
('catalog.admin', 'Administrer secteurs et sous-secteurs'),
('provider.view_own', 'Consulter son profil prestataire'),
('provider.manage_own', 'Gérer son profil prestataire'),
('provider.view_all', 'Consulter tous les profils prestataires'),
('provider.search', 'Rechercher un prestataire dans l annuaire'),
('product.manage_own', 'Publier et gérer ses produits'),
('product.view_all', 'Consulter toutes les publications produits'),
('product.review', 'Approuver ou rejeter les publications soumises à validation'),
('sale.record', 'Enregistrer une vente issue de la mise en relation'),
('sale.view_own', 'Consulter ses ventes et commissions'),
('sale.view_all', 'Consulter toutes les ventes et commissions'),
('ad.manage_own', 'Créer et suivre ses publicités'),
('ad.view_all', 'Consulter toutes les demandes de publicité'),
('ad.review', 'Approuver, publier ou rejeter une publicité'),
('payment.view_own', 'Consulter ses paiements'),
('payment.view_all', 'Consulter tous les paiements'),
('payment.register', 'Enregistrer un paiement'),
('payment.confirm', 'Confirmer un paiement'),
('payment.validate', 'Valider ou rejeter une opération sensible'),
('payment.refund', 'Préparer un remboursement'),
('payout.view_own', 'Consulter ses propres reversements'),
('payout.view_all', 'Consulter les reversements'),
('payout.prepare', 'Préparer un reversement'),
('payout.validate', 'Valider un reversement'),
('commission.view', 'Consulter les commissions'),
('commission.manage', 'Gérer le barème officiel des commissions'),
('finance.accounts', 'Consulter les comptes de trésorerie'),
('finance.journal', 'Consulter le journal des écritures'),
('finance.balances', 'Consulter les soldes'),
('finance.transfer', 'Préparer dépôts et retraits'),
('finance.reconcile', 'Effectuer un rapprochement'),
('receipt.view_own', 'Consulter ses reçus'),
('receipt.view_all', 'Consulter tous les reçus'),
('receipt.cancel', 'Annuler un reçu'),
('receipt.verify', 'Vérifier publiquement une référence'),
('message.participate', 'Répondre à une conversation accessible'),
('message.moderate', 'Supprimer un message d''une conversation suivie'),
('ticket.create', 'Déposer une réclamation'),
('ticket.handle', 'Traiter les réclamations'),
('dashboard.operational', 'Tableau de bord opérationnel'),
('dashboard.financial', 'Tableau de bord financier'),
('export.run', 'Exporter les listes autorisées'),
('settings.manage', 'Gérer les paramètres métier'),
('users.manage', 'Créer et gérer les comptes internes'),
('roles.assign', 'Attribuer les rôles'),
('audit.view', 'Consulter les journaux d audit'),
('notification.manage', 'Consulter et rejouer les notifications')
ON CONFLICT DO NOTHING;

-- ===== role-permissions.seed.sql =====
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

-- ===== settings.seed.sql =====
-- Seed : paramètres centralisés (§16, §3.7) — toute valeur modifiable est journalisée.
-- Aucun secret ici (les clés opérateur vivent dans les variables d environnement, §9.7).
INSERT INTO settings ("key", value, value_type, description) VALUES
('company.name', 'ALL BUSINESS', 'string', 'Nom de l entreprise figurant sur les reçus'),
('company.email', 'contact@allbusiness.cg', 'string', 'Adresse de contact'),
('company.phone', '+242 00 000 00 00', 'string', 'Téléphone de contact'),
('company.address', 'Brazzaville, Congo-Brazzaville', 'string', 'Adresse'),
('company.currency', 'XAF', 'string', 'Devise (FCFA)'),
('company.timezone', 'Africa/Brazzaville', 'string', 'Fuseau horaire'),
('company.locale', 'fr', 'string', 'Langue'),
('commission_rate_pct', '5', 'number', 'Taux de commission par défaut (%) — charge prestataire'),
('dual_validation_threshold', '500000', 'number', 'Seuil de double validation (FCFA)'),
('deposit_required_pct', '30', 'number', 'Pourcentage d acompte par défaut avant démarrage (%)'),
('closure_delay_hours', '72', 'number', 'Délai avant clôture après silence du client (heures)'),
('payment.methods.enabled', '["mtn_momo","airtel_money","bank_transfer","cash"]', 'json', 'Moyens de paiement activés'),
('notification.channels', '{"otp":"log","email":"log","sms":"log","in_app":true}', 'json', 'Canaux réellement configurés'),
('otp.expiry_minutes', '10', 'number', 'Durée de validité des codes OTP'),
('kyc.provider_documents', '["identity_document","photo","professional_info"]', 'json', 'Pièces exigées prestataire'),
('kyc.company_documents', '["identity_document","rccm","niu","company_proof"]', 'json', 'Pièces exigées entreprise'),
('receipt.footer', 'Ce reçu est généré électroniquement par ALL BUSINESS.', 'string', 'Mention figurant sur les reçus'),
('provider.eligibility.require_kyc', 'true', 'boolean', 'KYC validé requis avant affectation (règle R1)'),
('ads.pricing', '[{"days":1,"amountFcfa":2000,"label":"1 jour"},{"days":7,"amountFcfa":10000,"label":"1 semaine"},{"days":14,"amountFcfa":18000,"label":"2 semaines"},{"days":30,"amountFcfa":30000,"label":"1 mois"}]', 'json', 'Tarifs et durées de diffusion des publicités'),
('mtn_money_number', '', 'string', 'Numéro officiel MTN Money d ALL BUSINESS utilisé pour les paiements clients'),
('airtel_money_number', '', 'string', 'Numéro officiel Airtel Money d ALL BUSINESS utilisé pour les paiements clients'),
('payment_instructions', 'Envoyez le montant à l''un des numéros officiels ALL BUSINESS (MTN Money ou Airtel Money), puis transmettez la preuve de paiement avec sa référence.', 'string', 'Instructions de paiement communiquées au client')
ON CONFLICT DO NOTHING;

-- Comptes de trésorerie réellement utilisés (§12.2)
INSERT INTO financial_accounts (code, name, kind, currency, opening_balance, opening_date) VALUES
('CASH', 'Caisse', 'cash', 'XAF', 0, CURRENT_DATE),
('BANK', 'Compte bancaire', 'bank', 'XAF', 0, CURRENT_DATE),
('MTN', 'MTN Mobile Money', 'mtn_momo', 'XAF', 0, CURRENT_DATE),
('AIRTEL', 'Airtel Money', 'airtel_money', 'XAF', 0, CURRENT_DATE)
ON CONFLICT DO NOTHING;

-- Plan comptable MINIMAL provisoire — à valider par le comptable désigné (§12.3, is_provisional=1)
INSERT INTO chart_of_accounts (code, label, kind, "usage", is_provisional) VALUES
('5800', 'Caisse principale', 'asset', 'treasury', 1),
('5810', 'Banque', 'asset', 'treasury', 1),
('5820', 'MTN Mobile Money', 'asset', 'treasury', 1),
('5830', 'Airtel Money', 'asset', 'treasury', 1),
('4110', 'Clients', 'asset', 'receivable', 1),
('4210', 'Prestataires à payer', 'liability', 'payable', 1),
('4410', 'Commission ALL BUSINESS due', 'income', 'commission', 1),
('7110', 'Commissions acquises', 'income', 'revenue', 1),
('4450', 'Remboursements clients', 'expense', 'other', 1),
('1090', 'Opérations externes de trésorerie', 'asset', 'other', 1)
ON CONFLICT DO NOTHING;

-- Compte SYSTEME : identité d'exécution des processus (webhooks, clôtures).
-- Sans rôle ni permission : il ne peut rien faire par lui-même.
INSERT INTO users (public_id, account_type, first_name, last_name, password_hash, status, email_verified_at, phone_verified_at)
VALUES ('SYSTEM', 'internal', 'Processus', 'ALL BUSINESS',
        '$2a$10$systemserviceaccounthashnotusableforlogin000000000000000000000000000000000000000',
        'active', NOW(), NOW())
ON CONFLICT DO NOTHING;
