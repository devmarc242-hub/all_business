-- 056 : signature manuscrite (tracé) des ordres de mission + informations
-- professionnelles complémentaires du prestataire.
--
-- Le nom du signataire et l'horodatage existaient déjà (migration 036) ; on
-- conserve désormais également le TRACÉ de la signature (PNG en data URL) pour
-- que le document signé transmis au responsable des opérations soit consultable.
-- Les documents restent versionnés : une nouvelle version de l'ordre exige de
-- nouvelles signatures (les colonnes sont propres à chaque version).
ALTER TABLE mission_orders
  ADD COLUMN provider_signature_image TEXT NULL,
  ADD COLUMN ops_signature_image TEXT NULL;
