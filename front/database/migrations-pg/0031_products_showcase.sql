-- 031 : vitrine des produits vendeurs (consigne du 06/11).
-- · image_url : visuel de l'annonce (fichier téléversé ou image du catalogue) ;
-- · promo_price_fcfa : prix promotionnel FACULTATIF, toujours inférieur au prix initial ;
-- · ownership : origine du bien déclarée par le vendeur —
--     personal (lui appartient), shop (boutique / activité commerciale),
--     other (autre bien qu'il est autorisé à commercialiser).
ALTER TABLE products
  ADD COLUMN image_url VARCHAR(500) NULL,
  ADD COLUMN promo_price_fcfa BIGINT NULL,
  ADD COLUMN ownership VARCHAR(20) NOT NULL DEFAULT 'shop';

ALTER TABLE products DROP CONSTRAINT IF EXISTS ck_products_ownership;

ALTER TABLE products ADD CONSTRAINT ck_products_ownership CHECK (ownership IN ('personal', 'shop', 'other'));
