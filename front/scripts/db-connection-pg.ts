// Options de connexion PostgreSQL communes aux scripts (migrate-pg, seed-pg).
//
// Deux façons de se connecter :
//   1. DATABASE_URL  — chaîne fournie par Supabase / Neon / Render Postgres
//                      (ex. postgresql://postgres.xxx:motdepasse@aws-0-eu-west-1.pooler.supabase.com:5432/postgres)
//   2. DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME — variables séparées.
//
// Sur Supabase, la connexion exige TLS : mettre DB_SSL=true (ou sslmode=require
// dans l'URL). Le certificat managé n'est pas dans la chaîne locale, d'où
// `rejectUnauthorized: false`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Charge ../backend/.env puis front/.env (sans écraser l'environnement). */
export function loadEnv(): void {
  const files = [path.resolve(here, '..', '..', 'backend', '.env'), path.resolve(here, '..', '.env')];
  for (const file of files) {
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
    }
  }
}

export function dbSslEnabled(): boolean {
  return process.env.DB_SSL === 'true';
}

/** Configure pg : montants BIGINT et DECIMAL renvoyés en nombres JS. */
export function configurePgTypes(): void {
  pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));
  pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
}

/**
 * `overrideDatabase` permet de viser une base de test sans toucher au .env.
 */
export function dbPoolConfig(overrideDatabase?: string): pg.PoolConfig {
  configurePgTypes();
  const ssl = dbSslEnabled() ? { rejectUnauthorized: false } : undefined;
  const url = (process.env.DATABASE_URL ?? '').trim();
  if (url) {
    const config: pg.PoolConfig = { connectionString: url, ssl };
    if (overrideDatabase) {
      const parsed = new URL(url);
      parsed.pathname = `/${overrideDatabase}`;
      config.connectionString = parsed.toString();
    }
    return config;
  }
  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD ?? '',
    database: overrideDatabase || process.env.DB_NAME || 'postgres',
    ssl,
  };
}

/** Nom de la base par défaut des tests PostgreSQL. */
export const TEST_DB_NAME_PG = process.env.TEST_DB_NAME || 'all_business_test';
