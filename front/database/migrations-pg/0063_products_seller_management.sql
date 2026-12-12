-- 063 : gestion complète des produits par le vendeur (tableau de bord / Mes produits).
-- Champs réellement exploités par la fiche produit : marque facultative, stock,
-- seuil d'alerte, disponibilité, mode de livraison et galerie de photos.
-- La référence affichée est le public_id du produit (déjà unique) : aucune
-- duplication de colonne n'est nécessaire.
ALTER TABLE products
  ADD COLUMN brand VARCHAR(120) NULL,
  ADD COLUMN stock_quantity INT NOT NULL DEFAULT 0,
  ADD COLUMN low_stock_threshold INT NOT NULL DEFAULT 5,
  ADD COLUMN availability VARCHAR(20) NOT NULL DEFAULT 'in_stock',
  ADD COLUMN delivery_mode VARCHAR(20) NULL,
  ADD COLUMN delivery_details VARCHAR(500) NULL,
  ADD COLUMN gallery JSONB NULL;

ALTER TABLE products DROP CONSTRAINT IF EXISTS ck_products_availability;

ALTER TABLE products ADD CONSTRAINT ck_products_availability CHECK (availability IN ('in_stock', 'out_of_stock'));

ALTER TABLE products DROP CONSTRAINT IF EXISTS ck_products_delivery_mode;

ALTER TABLE products ADD CONSTRAINT ck_products_delivery_mode CHECK (delivery_mode IN ('home', 'pickup', 'both'));
