-- 059 : espace administrateur — précisions du dossier de sanction.
-- Un avertissement ou une sanction conserve désormais le message adressé à
-- l'utilisateur, les conditions prononcées, la durée et la délégation au
-- responsable des opérations.
ALTER TABLE sanctions
  ADD COLUMN contact_message TEXT NULL,
  ADD COLUMN conditions_text TEXT NULL,
  ADD COLUMN duration_days INT NULL,
  ADD COLUMN ends_at TIMESTAMPTZ NULL,
  ADD COLUMN forwarded_to VARCHAR(40) NULL,
  ADD COLUMN forwarded_at TIMESTAMPTZ NULL;
