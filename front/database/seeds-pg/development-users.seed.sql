INSERT INTO users (public_id, account_type, first_name, last_name, business_name, email, phone, phone_verified_at, email_verified_at, password_hash, status)
VALUES
('U-DEV-ADMIN', 'internal', 'Admin', 'Principal', NULL, 'admin@allbusiness.dev', '+242000000001', NOW(), NOW(), @pwd, 'active'),
('U-DEV-KYC',   'internal', 'Koffi', 'KYC',      NULL, 'kyc@allbusiness.dev',  '+242000000003', NOW(), NOW(), @pwd, 'active'),
('U-DEV-FIN',   'internal', 'Aline', 'Finance',  NULL, 'finance@allbusiness.dev', '+242000000004', NOW(), NOW(), @pwd, 'active'),
('U-DEV-CLIENT','individual','Chloé','Mukendi',  NULL, 'client@allbusiness.dev', '+242000000006', NOW(), NOW(), @pwd, 'active'),
('U-DEV-PROV',  'provider', 'Papy',  'Nzaba',    'Atelier Papy', 'provider@allbusiness.dev', '+242000000007', NOW(), NOW(), @pwd, 'active'),
('U-DEV-VEND',  'vendeur',  'Madingou', 'Boutique', 'Boutique Madingou', 'dev.vendeur@allbusiness.dev', '+242000000008', NOW(), NOW(), @pwd, 'active')
ON CONFLICT DO NOTHING;

-- Harmonisation idempotente : si les comptes existaient déjà avec un autre mot de passe de dev,
-- on ramène la plateforme de test au mot de passe commun unique (consigne de session).
-- On cible aussi l'e-mail : un compte créé avant ce seed peut avoir un public_id aléatoire
-- (INSERT IGNORE l'a alors ignoré), et resterait sinon inaccessible avec le mot de passe dev.
UPDATE users SET password_hash = @pwd
WHERE public_id IN ('U-DEV-ADMIN','U-DEV-KYC','U-DEV-FIN','U-DEV-CLIENT','U-DEV-PROV','U-DEV-VEND')
   OR email IN ('admin@allbusiness.dev','kyc@allbusiness.dev','finance@allbusiness.dev',
                'client@allbusiness.dev','provider@allbusiness.dev','dev.vendeur@allbusiness.dev');

-- Rôles internes (29/10 : admin_it fusionné dans l'admin, comptable retiré du cumul financier)
INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r
WHERE u.public_id = 'U-DEV-ADMIN' AND r.code = 'admin'
ON CONFLICT DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r
WHERE u.public_id = 'U-DEV-KYC' AND r.code = 'agent_kyc'
ON CONFLICT DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r
WHERE u.public_id = 'U-DEV-FIN' AND r.code = 'agent_finance'
ON CONFLICT DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r
WHERE u.public_id = 'U-DEV-CLIENT' AND r.code = 'client'
ON CONFLICT DO NOTHING;

-- Démonstration : compte prestataire, KYC validé (règle R1 satisfaite)
INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r
WHERE u.public_id = 'U-DEV-PROV' AND r.code = 'provider'
ON CONFLICT DO NOTHING;

-- Démonstration : compte vendeur (§5.1 — publications produits) : il sert à tester
-- l'espace vendeur de bout en bout (tableau de bord, profil, zones, mes produits).
-- Identifiants de démonstration : dev.vendeur@allbusiness.dev / allbusiness
-- (mot de passe commun de dev, voir §6 du README).
INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id FROM users u JOIN roles r
WHERE (u.public_id = 'U-DEV-VEND' OR u.email = 'dev.vendeur@allbusiness.dev')
  AND r.code = 'vendeur'
ON CONFLICT DO NOTHING;

INSERT INTO provider_profiles (user_id, legal_name, bio, status)
SELECT id, 'Atelier Papy — plomberie & électricité', 'Prestataire de démonstration', 'active'
FROM users WHERE public_id = 'U-DEV-PROV'
ON CONFLICT DO NOTHING;

INSERT INTO provider_specialties (provider_id, category_id)
SELECT p.id, c.id FROM provider_profiles p JOIN service_categories c
WHERE p.user_id = (SELECT id FROM users WHERE public_id = 'U-DEV-PROV')
  AND c.slug IN ('electricite','plomberie')
ON CONFLICT DO NOTHING;

INSERT INTO provider_service_areas (provider_id, area_name)
SELECT p.id, a.area FROM provider_profiles p
CROSS JOIN (SELECT 'Brazzaville — Moungali' AS area UNION SELECT 'Brazzaville — Poto-Poto') a
WHERE p.user_id = (SELECT id FROM users WHERE public_id = 'U-DEV-PROV')
ON CONFLICT DO NOTHING;

INSERT INTO kyc_cases (public_id, user_id, case_type, status, current_version, decided_at, decided_by)
SELECT 'KYC-DEV-PROV', id, 'provider', 'approved', 1, NOW(), (SELECT id FROM users WHERE public_id = 'U-DEV-KYC')
FROM users WHERE public_id = 'U-DEV-PROV'
ON CONFLICT DO NOTHING;
