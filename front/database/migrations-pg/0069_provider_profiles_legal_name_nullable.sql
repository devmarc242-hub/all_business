-- 069 : le profil prestataire peut être créé à l'inscription sans nom juridique (legal_name).
-- Le schéma initial (005) le déclarait déjà NULL, mais des bases existantes peuvent l'avoir
-- en NOT NULL (contrainte héritée), ce qui bloquait la création de compte prestataire.
ALTER TABLE provider_profiles ALTER COLUMN legal_name TYPE VARCHAR;

ALTER TABLE provider_profiles ALTER COLUMN legal_name DROP NOT NULL;
