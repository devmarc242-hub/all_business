#!/usr/bin/env node
/**
 * Assemble les fichiers SQL à coller dans l'éditeur SQL de Supabase.
 *
 *   supabase/01_schema.sql  — tables, index, contraintes, triggers, fonctions
 *   supabase/02_seed.sql    — rôles, permissions, catalogue, paramètres
 *
 * Sources : front/database/migrations-pg/*.sql et front/database/seeds-pg/*.sql
 * (générés par front/scripts/mysql-to-pg.mjs).
 *
 * Usage : node scripts/build-supabase-sql.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS = path.join(ROOT, 'front', 'database', 'migrations-pg');
const SEEDS = path.join(ROOT, 'front', 'database', 'seeds-pg');
const OUT = path.join(ROOT, 'supabase');

/** Ordre d'application des référentiels. */
const BASE_SEEDS = [
  'roles.seed.sql',
  'permissions.seed.sql',
  'role-permissions.seed.sql',
  'settings.seed.sql',
];

/**
 * Nettoyage du SQL. Ces trois règles suffisent : la conversion depuis MySQL
 * laisse des virgules et des points-virgules en double.
 */
function clean(sql) {
  let text = sql;
  let previous;
  do {
    previous = text;
    text = text
      .replace(/,\s*,/g, ',')     // virgule en double
      .replace(/,\s*\)/g, ')')    // virgule avant parenthèse fermante
      .replace(/;{2,}/g, ';');    // point-virgule en double
  } while (text !== previous);
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * PostgreSQL refuse d'ajouter une contrainte qui existe déjà. Quand deux
 * migrations redéfinissent la même contrainte, la seconde doit d'abord la
 * supprimer. On insère ce DROP devant chaque redéfinition.
 */
function dropRedefined(sql) {
  const re = /ALTER TABLE (\w+)([^;]*?)ADD CONSTRAINT (\w+)/g;
  const seen = new Set();
  let out = '';
  let last = 0;
  let match;

  while ((match = re.exec(sql)) !== null) {
    const [, table, , constraint] = match;
    const key = `${table}.${constraint}`;
    if (seen.has(key)) {
      out += sql.slice(last, match.index);
      out += `ALTER TABLE ${table} DROP CONSTRAINT IF EXISTS ${constraint};\n`;
      last = match.index;
    }
    seen.add(key);
  }
  return out + sql.slice(last);
}

function header(title, lines) {
  return [
    `-- ${title}`,
    '-- ALL BUSINESS — plateforme de mise en relation économique (Congo-Brazzaville)',
    '-- Fichier généré par scripts/build-supabase-sql.mjs. Ne pas modifier à la main.',
    '--',
    ...lines.map((line) => (line ? `-- ${line}` : '--')),
    '',
  ].join('\n');
}

function section(file) {
  return `-- ===== ${path.basename(file)} =====\n${clean(fs.readFileSync(file, 'utf8'))}`;
}

/** Référentiel des secteurs : nécessaire dès la migration 0029 (clé étrangère). */
const CATALOG = path.join(SEEDS, 'catalog.seed.sql');
const CATALOG_AFTER = '0005_create_catalog_providers.sql';

function main() {
  fs.mkdirSync(OUT, { recursive: true });

  const migrations = fs
    .readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith('.sql'))
    .sort();

  if (migrations.length === 0) throw new Error('Aucune migration dans ' + MIGRATIONS);

  fs.writeFileSync(
    path.join(OUT, '01_schema.sql'),
    header('01 — SCHÉMA COMPLET (PostgreSQL / Supabase)', [
      `${migrations.length} fichiers de migration.`,
      '',
      'À exécuter en premier : Supabase → SQL Editor → New query → Run.',
      'Crée les tables, index, contraintes, triggers et fonctions.',
      'Aucune donnée applicative : pas de compte de démonstration.',
    ]) +
      dropRedefined(
        migrations
          .map((name) => {
            const part = section(path.join(MIGRATIONS, name));
            if (name !== CATALOG_AFTER || !fs.existsSync(CATALOG)) return part;
            return `${part}\n\n-- ===== catalog.seed.sql (référentiel, inséré tôt) =====\n${clean(
              fs.readFileSync(CATALOG, 'utf8'),
            )}`;
          })
          .join('\n\n'),
      ) +
      '\n',
  );

  const seeds = BASE_SEEDS.filter((name) => fs.existsSync(path.join(SEEDS, name)));
  fs.writeFileSync(
    path.join(OUT, '02_seed.sql'),
    header('02 — DONNÉES DE BASE (référentiels)', [
      'À exécuter après 01_schema.sql.',
      'Rôles, permissions, catalogue des secteurs et paramètres par défaut.',
      'Aucun compte utilisateur : les comptes se créent par l’inscription.',
      'Voir SUPABASE.md pour nommer le premier administrateur.',
    ]) +
      seeds.map((name) => section(path.join(SEEDS, name))).join('\n\n') +
      '\n',
  );

  const schemaSize = fs.statSync(path.join(OUT, '01_schema.sql')).size;
  if (schemaSize < 1000) throw new Error('01_schema.sql est vide : écriture interrompue (disque plein ?)');

  console.log(`01_schema.sql : ${migrations.length} migrations, ${schemaSize} octets`);
  console.log(`02_seed.sql   : ${seeds.length} seeds`);
}

main();
