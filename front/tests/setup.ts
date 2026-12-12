// Setup des tests d'intégration : base all_business_test recréée à chaque exécution.
// Les tests tournent contre un PostgreSQL réel (Supertest + Vitest), jamais contre un mock.
// Les migrations et les seeds appliqués sont ceux du déploiement (migrations-pg + seeds-pg).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const TSX_CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', 'tsx', 'dist', 'cli.mjs');
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

function runTsx(script: string, db: string): void {
  // Appel direct du binaire tsx via node : fonctionne partout, sans shell intermédiaire.
  execFileSync(process.execPath, [TSX_CLI, script, db], { cwd: root, stdio: 'pipe' });
}

function loadEnvFile(p: string): void {
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}
loadEnvFile(path.resolve(root, '..', 'backend', '.env'));
loadEnvFile(path.join(root, '.env'));

process.env.NODE_ENV = 'test';
process.env.OTP_CHANNEL = 'log';
process.env.MAIL_CHANNEL = 'log';
process.env.SMS_CHANNEL = 'log';
// Secrets webhook de test : mêmes règles HMAC que la production mais connues de la suite.
// `||` plutôt que `??=` : un .env peut définir la variable à chaîne vide, à remplacer aussi.
process.env.MTN_WEBHOOK_SECRET = process.env.MTN_WEBHOOK_SECRET || 'test-mtn-webhook-secret-0123456789';
process.env.AIRTEL_WEBHOOK_SECRET = process.env.AIRTEL_WEBHOOK_SECRET || 'test-airtel-webhook-secret-0987654321';
// Messagerie SentDM : AUCUN appel réseau en test — mode journalisation
// (canal non configuré) + webhook signé avec une clé HMAC connue de la suite.
process.env.SENT_DM_API_KEY = '';
process.env.SENT_DM_TEMPLATE_NAME = '';
process.env.SENT_DM_WEBHOOK_SECRET =
  process.env.SENT_DM_WEBHOOK_SECRET || `whsec_${Buffer.from('test-sentdm-secret-0123456789').toString('base64')}`;

const testDb = process.env.TEST_DB_NAME || 'all_business_test';

/** Connexion d'administration : base « postgres », sans la base de test. */
function adminConfig(): pg.ClientConfig {
  const ssl = process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined;
  const url = (process.env.DATABASE_URL ?? '').trim();
  if (url) {
    const parsed = new URL(url);
    parsed.pathname = '/postgres';
    return { connectionString: parsed.toString(), ssl };
  }
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD ?? '',
    database: 'postgres',
    ssl,
  };
}

export async function setupTestDatabase(): Promise<void> {
  const client = new pg.Client(adminConfig());
  await client.connect();
  // Coupe les connexions restantes puis recrée la base de test.
  await client.query(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
      WHERE datname = $1 AND pid <> pg_backend_pid()`,
    [testDb],
  );
  await client.query(`DROP DATABASE IF EXISTS "${testDb}"`);
  await client.query(`CREATE DATABASE "${testDb}"`);
  await client.end();

  // Réutilise les scripts officiels : les tests valident le MÊME schéma que la prod.
  runTsx('scripts/migrate-pg.ts', testDb);
  runTsx('scripts/seed-pg.ts', testDb);
}

export async function teardownTestDatabase(): Promise<void> {
  const { pool } = await import('../../backend/src/config/database.js');
  await pool.end();
}

/** Nettoyage entre les suites : tables opérationnelles remises à zéro, référentiel conservé. */
export async function truncateOperational(): Promise<void> {
  const { pool } = await import('../../backend/src/config/database.js');
  const tables = [
    'payments', 'payment_validations', 'payment_provider_events', 'payment_schedules',
    'commissions', 'payouts', 'refunds', 'journal_lines', 'journal_entries',
    'receipts', 'receipt_cancellations', 'missions', 'mission_orders', 'mission_status_history',
    'mission_evidences', 'mission_dependencies', 'service_requests', 'request_status_history',
    'kyc_cases', 'kyc_documents', 'kyc_case_events', 'stored_files',
    'support_tickets', 'conversations', 'conversation_participants', 'messages',
    'notifications', 'notification_attempts', 'audit_logs', 'reconciliations', 'finance_transfers',
    'users', 'user_roles', 'sessions', 'otp_codes', 'login_attempts', 'provider_profiles',
    'provider_specialties', 'provider_service_areas', 'sequence_counters',
  ];
  // TRUNCATE ... CASCADE remplace SET FOREIGN_KEY_CHECKS = 0 de MySQL.
  // `users` est tronquée en même temps : l'identité des séquences est réinitialisée.
  await pool.query(`TRUNCATE TABLE ${tables.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`);
}
