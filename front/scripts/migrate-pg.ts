// Applique database/migrations-pg/*.sql dans l'ordre (PostgreSQL / Supabase).
// Usage : npm run migrate:pg [-- nom_de_base]
//
// Les fichiers sont exécutés un par un dans une transaction : une migration
// ratée n'en laisse pas une moitié appliquée. La table schema_migrations
// enregistre les fichiers déjà passés (relancer ne fait rien de plus).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { dbPoolConfig, loadEnv } from './db-connection-pg.js';
import { splitPgStatements } from './pg-sql.js';

loadEnv();

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const targetDb = process.argv[2] || undefined;

async function main(): Promise<void> {
  const client = new pg.Client(dbPoolConfig(targetDb));
  await client.connect();

  const database = (await client.query('SELECT current_database() AS db')).rows[0].db as string;
  const schema = (await client.query('SELECT current_schema() AS s')).rows[0].s as string;
  console.log(`Connexion PostgreSQL : base "${database}", schéma "${schema}".`);

  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(190) NOT NULL PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);

  const dir = path.join(root, 'database', 'migrations-pg');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let applied = 0;

  for (const file of files) {
    const done = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [file]);
    if (done.rowCount && done.rowCount > 0) {
      console.log(`= ${file} (déjà appliquée)`);
      continue;
    }
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    const statements = splitPgStatements(sql);
    await client.query('BEGIN');
    try {
      for (const stmt of statements) await client.query(stmt);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      await client.query('COMMIT');
      applied += 1;
      console.log(`✓ ${file} (${statements.length} instructions)`);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`ÉCHEC sur ${file}`);
      throw err;
    }
  }

  const tables = await client.query(
    `SELECT count(*)::int AS n FROM information_schema.tables
      WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'`,
  );
  console.log(`\n${applied} migration(s) appliquée(s). ${tables.rows[0].n} tables dans le schéma "${schema}".`);
  await client.end();
}

main().catch((err: unknown) => {
  console.error('ERREUR MIGRATION:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
