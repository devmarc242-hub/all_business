-- Ajout du statut « deleted » pour la suppression définitive des comptes internes.
ALTER TABLE users
  ALTER COLUMN status TYPE VARCHAR(20), ALTER COLUMN status SET DEFAULT 'pending_verification', ALTER COLUMN status SET NOT NULL;

ALTER TABLE users ADD CONSTRAINT ck_users_status CHECK (status IN ('active', 'suspended', 'pending_verification', 'deleted'));

