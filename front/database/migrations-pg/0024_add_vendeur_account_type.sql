-- 024 : acteur VENDEUR (vignette « Vendeur » de la page de présentation — améliorations 28/10).
--  · account_type : nouveau type de compte « vendeur » (vente de produits sur la plateforme) ;
--  · rôle associé `vendeur` ajouté par database/seeds/roles.seed.sql (INSERT IGNORE, seed rejouable).
-- Le reste du parcours vendeur (permissions, pages dédiées) sera câblé à l'étape 5 du plan.
ALTER TABLE users
  ALTER COLUMN account_type TYPE VARCHAR(20), ALTER COLUMN account_type SET DEFAULT 'individual', ALTER COLUMN account_type SET NOT NULL;

ALTER TABLE users ADD CONSTRAINT ck_users_account_type CHECK (account_type IN ('individual', 'company', 'third_party', 'provider', 'internal', 'vendeur'));

