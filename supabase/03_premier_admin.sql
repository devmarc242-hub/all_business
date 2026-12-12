-- 03 — PREMIER ADMINISTRATEUR
-- À exécuter APRÈS 01_schema.sql et 02_seed.sql.
--
-- 1. Inscrivez un compte normal sur le site avec votre adresse e-mail.
-- 2. Remplacez l'adresse ci-dessous par CETTE adresse exacte (2 endroits).
-- 3. Collez ce fichier dans Supabase → SQL Editor → Run.
-- 4. Déconnectez-vous puis reconnectez-vous : le menu administrateur apparaît.
--
-- Le mot de passe reste celui choisi à l'inscription.

UPDATE users
   SET status = 'active',
       email_verified_at = COALESCE(email_verified_at, NOW())
 WHERE email = 'remplacez-moi@exemple.com';

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id
  FROM users u
  JOIN roles r ON r.code = 'admin'
 WHERE u.email = 'remplacez-moi@exemple.com'
ON CONFLICT DO NOTHING;

-- Contrôle : doit renvoyer une ligne avec les rôles du compte.
SELECT u.email, u.status, r.code AS role
  FROM users u
  LEFT JOIN user_roles ur ON ur.user_id = u.id
  LEFT JOIN roles r ON r.id = ur.role_id
 WHERE u.email = 'remplacez-moi@exemple.com';
