-- 028 : sous-catégorie du catalogue sur les publications produits (30/10).
-- Le vendeur choisit un secteur puis une sous-catégorie ; la sous-catégorie est
-- enregistrée sur le produit lui-même (service_categories INT, premier OU second niveau).
ALTER TABLE products
  ADD COLUMN category_id INT NULL,,
  ADD CONSTRAINT fk_products_category
    FOREIGN KEY (category_id) REFERENCES service_categories(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_products_category ON products (category_id);
