-- 061 : paramètre centralisé du logo de l'entreprise (référence fichier stocké).
INSERT INTO settings ("key", value, value_type, description) VALUES
('company.logo', '', 'string', 'Logo de l''entreprise affiché dans la barre latérale (référence fichier stocké)')
ON CONFLICT DO NOTHING;
