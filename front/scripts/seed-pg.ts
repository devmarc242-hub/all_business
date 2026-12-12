// Applique database/seeds-pg/*.sql (PostgreSQL / Supabase).
// Usage : npm run seed:pg [-- nom_de_base]
//
// Les seeds sont convertis depuis database/seeds par scripts/mysql-to-pg.mjs.
// Ils sont idempotents (INSERT ... ON CONFLICT DO NOTHING).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { dbPoolConfig, loadEnv } from './db-connection-pg.js';
import { splitPgStatements } from './pg-sql.js';

loadEnv();

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const targetDb = process.argv[2] || undefined;

/** Ordre d'application : référentiels d'abord, démonstration ensuite. */
const ORDER = [
  'roles.seed.sql',
  'permissions.seed.sql',
  'role-permissions.seed.sql',
  'catalog.seed.sql',
  'settings.seed.sql',
  'development-users.seed.sql',
];

async function main(): Promise<void> {
  const client = new pg.Client(dbPoolConfig(targetDb));
  await client.connect();

  const dir = path.join(root, 'database', 'seeds-pg');
  const all = fs.readdirSync(dir).filter((f) => f.endsWith('.sql'));
  const files = [...ORDER.filter((f) => all.includes(f)), ...all.filter((f) => !ORDER.includes(f)).sort()];

  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    const statements = splitPgStatements(sql);
    await client.query('BEGIN');
    try {
      for (const stmt of statements) await client.query(stmt);
      await client.query('COMMIT');
      console.log(`✓ seed ${file} (${statements.length} instructions)`);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`ÉCHEC du seed ${file}`);
      throw err;
    }
  }

  await client.end();
  console.log('Seeds PostgreSQL appliqués.');
}

main().catch((err: unknown) => {
  console.error('ERREUR SEED:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
