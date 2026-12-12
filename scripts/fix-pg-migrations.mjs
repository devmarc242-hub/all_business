#!/usr/bin/env node
/**
 * Répare les fautes de conversion MySQL → PostgreSQL dans
 * front/database/migrations-pg/*.sql.
 *
 * Ces fautes ont été trouvées en exécutant réellement le schéma sur PostgreSQL.
 * Le script est idempotent : on peut le relancer sans risque.
 *
 * Usage : node scripts/fix-pg-migrations.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'front', 'database', 'migrations-pg');

/** Corrections valables pour tous les fichiers. */
const GLOBAL_RULES = [
  // « ADD ADD CONSTRAINT » : mot ajouté deux fois par le convertisseur.
  [/ADD\s+ADD\s+CONSTRAINT/gi, 'ADD CONSTRAINT'],
  // PostgreSQL refuse NOT NULL dans TYPE : il faut une action séparée.
  [
    /ALTER COLUMN (\w+) TYPE (VARCHAR\(\d+\))\s+NOT NULL\s+DEFAULT\s+('(?:[^']|'')*')/gi,
    'ALTER COLUMN $1 TYPE $2, ALTER COLUMN $1 SET DEFAULT $3, ALTER COLUMN $1 SET NOT NULL',
  ],
  [
    /ALTER COLUMN (\w+) SET NOT NULL DEFAULT ('(?:[^']|'')*')/gi,
    'ALTER COLUMN $1 SET DEFAULT $2, ALTER COLUMN $1 SET NOT NULL',
  ],
  [
    /ALTER COLUMN (\w+) TYPE ((?:VARCHAR|CHAR|TEXT|INT|BIGINT|SMALLINT|VARCHAR\(\d+\))(?:\([^)]*\))?)\s+NOT NULL/gi,
    'ALTER COLUMN $1 TYPE $2, ALTER COLUMN $1 SET NOT NULL',
  ],
  // COMMENT en ligne n'existe pas en PostgreSQL (c'est COMMENT ON ... IS).
  [/\s+COMMENT '(?:[^']|'')*'/gi, ''],
];

/** Corrections propres à un fichier : [fichier, recherche, remplacement]. */
const FILE_RULES = [
  // La colonne s'appelle « usage » (mot réservé) : le convertisseur a écrit « col ».
  ['0011_create_finance.sql', 'CHECK (col IN (', 'CHECK ("usage" IN ('],
  // Le type « json » est utilisé par les insertions de paramètres.
  [
    '0014_create_settings_audit.sql',
    "('string', 'number', 'boolean', 'JSONB')",
    "('string', 'number', 'boolean', 'json', 'JSONB')",
  ],
  // DROP TRIGGER exige la table en PostgreSQL.
  [
    '0039_allow_audit_delete.sql',
    'DROP TRIGGER IF EXISTS trg_audit_no_delete;',
    'DROP TRIGGER IF EXISTS trg_audit_no_delete ON audit_logs;',
  ],
  // « details » est un JSONB : LIKE demande une conversion en texte.
  ['0051_purge_denied_operations.sql', 'details LIKE', 'details::text LIKE'],
  // La clé primaire ne peut être retirée qu'après les clés étrangères filles.
  [
    '0072_provider_profile_id_primary_key.sql',
    '    ALTER TABLE provider_profiles DROP CONSTRAINT IF EXISTS provider_profiles_pkey;',
    [
      '    -- Les tables filles doivent d’abord perdre leur clé étrangère vers user_id.',
      '    ALTER TABLE provider_specialties DROP CONSTRAINT IF EXISTS fk_ps_provider;',
      '    ALTER TABLE provider_service_areas DROP CONSTRAINT IF EXISTS fk_psa_provider;',
      '    ALTER TABLE provider_profiles DROP CONSTRAINT IF EXISTS provider_profiles_pkey;',
    ].join('\n'),
  ],
];

let changed = 0;
const files = fs.readdirSync(DIR).filter((name) => name.endsWith('.sql')).sort();

for (const name of files) {
  const file = path.join(DIR, name);
  const before = fs.readFileSync(file, 'utf8');
  let text = before;

  for (const [pattern, replacement] of GLOBAL_RULES) text = text.replace(pattern, replacement);

  for (const [target, search, replacement] of FILE_RULES) {
    if (target !== name) continue;
    if (replacement.includes('fk_ps_provider') && text.includes('d’abord perdre leur clé étrangère vers user_id')) {
      continue; // déjà appliqué
    }
    text = text.replace(search, replacement);
  }

  // Un DROP CONSTRAINT placé APRÈS l'ADD de la même contrainte la supprimait
  // pour de bon. On le retire : scripts/build-supabase-sql.mjs le replace
  // correctement, juste avant la redéfinition.
  const lines = text.split('\n');
  const added = new Map();
  lines.forEach((line, index) => {
    const m = /ADD CONSTRAINT (\w+)/.exec(line);
    if (m) added.set(m[1], index);
  });
  const kept = lines.filter((line, index) => {
    const m = /^ALTER TABLE \w+ DROP CONSTRAINT IF EXISTS (\w+);\s*$/.exec(line);
    if (!m) return true;
    const addIndex = added.get(m[1]);
    return addIndex === undefined || addIndex > index;
  });
  text = kept.join('\n');

  if (text !== before) {
    fs.writeFileSync(file, text);
    changed++;
    console.log(`corrigé : ${name}`);
  }
}

console.log(`\n${changed} fichier(s) corrigé(s) sur ${files.length}.`);
