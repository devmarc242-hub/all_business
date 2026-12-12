-- 020 : fiche utilisateur enrichie pour l'ÉTAPE 1 (interfaces acteurs) :
--  · avatar_url    : photo de profil stockée dans l'espace privé (jamais public, §17.5) ;
--  · theme         : préférence d'affichage clair/sombre (§5.1 — préférences utilisateur) ;
--  · identifier     : clé exacte saisie par l'utilisateur au login/register (e-mail ou numéro).
--  · pending_email : adresse cible d'un changement d'adresse e-mail en attente de code (§5.2).
ALTER TABLE users
  ADD COLUMN identifier VARCHAR(190) NULL,
  ADD COLUMN avatar_url VARCHAR(255) NULL,
  ADD COLUMN theme VARCHAR(20) NULL,
  ADD COLUMN pending_email VARCHAR(190) NULL;

ALTER TABLE users DROP CONSTRAINT IF EXISTS ck_users_theme;

ALTER TABLE users ADD CONSTRAINT ck_users_theme CHECK (theme IN ('light', 'dark', 'system'));
