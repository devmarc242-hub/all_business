-- 017 : reçus — l'immutabilité doit rester compatible avec l'annulation TRACÉE.
-- (version PostgreSQL — écrite à la main)
-- Une seule transition est autorisée : issued → cancelled, avec motif, date et
-- auteur obligatoires, sans aucun autre champ modifié. Le retour en arrière est
-- impossible. Les deux triggers MySQL (trg_receipt_no_update et
-- trg_receipt_status_guard) sont réunis ici dans une seule fonction.

DROP TRIGGER IF EXISTS trg_receipt_no_update ON receipts;
DROP TRIGGER IF EXISTS trg_receipt_status_guard ON receipts;

CREATE OR REPLACE FUNCTION ab_receipt_guard() RETURNS trigger AS $$
BEGIN
  -- 1) Seule une annulation complète et tracée est acceptée.
  IF OLD.status = 'issued'
     AND NEW.status = 'cancelled'
     AND NEW.cancelled_at IS NOT NULL
     AND NEW.cancel_reason IS NOT NULL AND length(NEW.cancel_reason) > 0
     AND NEW.cancelled_by IS NOT NULL
     AND NEW.reference = OLD.reference
     AND NEW.type = OLD.type
     AND NEW.content = OLD.content
     AND NEW.issued_at = OLD.issued_at
     AND NEW.issued_by = OLD.issued_by
  THEN
    RETURN NEW;
  END IF;

  -- 2) Un reçu annulé ne peut pas redevenir « émis » : il reste annulé.
  IF OLD.status = 'cancelled' AND NEW.status = 'cancelled' THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'receipts est en ecriture seule : seule une annulation tracee (issued -> cancelled, motif obligatoire) est acceptee';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_receipt_no_update BEFORE UPDATE ON receipts
  FOR EACH ROW EXECUTE FUNCTION ab_receipt_guard();
