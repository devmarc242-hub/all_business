-- 027 : validation des publications vendeurs par l'administrateur principal (29/10).
-- Une publication déposée part en Vérification (pending_review) : l'administrateur
-- l'approuve (published) ou la rejette (rejected, motif tracé). Le vendeur ne
-- s'auto-publie plus ; les publications déjà en ligne restent inchangées.
ALTER TABLE products
  ALTER COLUMN status TYPE VARCHAR(20), ALTER COLUMN status SET DEFAULT 'pending_review', ALTER COLUMN status SET NOT NULL;

ALTER TABLE products ADD CONSTRAINT ck_products_status CHECK (status IN ('pending_review', 'published', 'rejected', 'draft', 'archived'));

