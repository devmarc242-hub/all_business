-- 021 : la table stored_files accepte la photo de profil (étape 1, §5.1).
ALTER TABLE stored_files
  ALTER COLUMN purpose TYPE VARCHAR(20), ALTER COLUMN purpose SET NOT NULL;

ALTER TABLE stored_files ADD CONSTRAINT ck_stored_files_purpose CHECK (purpose IN ('kyc', 'mission_evidence', 'payment_proof', 'receipt', 'avatar', 'other'));

