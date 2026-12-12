-- 062 : la table stored_files accepte le logo de l'entreprise (paramètres admin).
ALTER TABLE stored_files
  ALTER COLUMN purpose TYPE VARCHAR(20), ALTER COLUMN purpose SET NOT NULL;

ALTER TABLE stored_files ADD CONSTRAINT ck_stored_files_purpose CHECK (purpose IN ('kyc', 'mission_evidence', 'payment_proof', 'receipt', 'avatar', 'company_logo', 'other'));

