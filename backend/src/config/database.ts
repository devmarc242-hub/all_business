import pg from 'pg';
import { env, dbName, isTest } from './env.js';

/**
 * Accès base de données — PostgreSQL (Supabase, Neon, Render Postgres…).
 *
 * Le projet reste livrable en MySQL (`front/database/migrations/`). En
 * PostgreSQL, les migrations sont dans `front/database/migrations-pg/`.
 *
 * Le code applicatif a été écrit pour MySQL. Plutôt que de réécrire 39 fichiers
 * de SQL, `toPg()` traduit à l'exécution les différences de dialecte :
 *
 *   ?                    -> $1, $2, …
 *   `identifiant`        -> "identifiant"
 *   LIKE                 -> ILIKE            (MySQL compare sans la casse)
 *   INSERT IGNORE INTO   -> INSERT … ON CONFLICT DO NOTHING
 *   GROUP_CONCAT(…)      -> STRING_AGG(…)
 *   DATE_FORMAT(…)       -> to_char(…)
 *   DATE_ADD / DATE_SUB  -> +/- make_interval(…)
 *   INTERVAL n DAY       -> INTERVAL 'n days'
 *   DATEDIFF(a, b)       -> a::date - b::date
 *   CURDATE()            -> CURRENT_DATE
 *   JSON_OBJECT(…)       -> jsonb_build_object(…)
 *   JSON_MERGE_PATCH(…)  -> fusion jsonb (||)
 *   JSON_REMOVE(…)       -> suppression de clé jsonb (#-)
 *
 * `execute()` ajoute `RETURNING *` aux écritures et renvoie le même en-tête que
 * mysql2 (`insertId`, `affectedRows`) : les services n'ont pas à changer.
 */

// Montants en BIGINT et DECIMAL : renvoyés en nombre JS (1 FCFA < 2^53).
pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

/**
 * Connexion de transaction compatible avec l'usage MySQL du projet :
 * `const [rows] = await conn.query(sql, params)` continue de fonctionner.
 */
export class QueryConnection {
  constructor(readonly raw: pg.PoolClient) {}

  // Type volontairement souple, comme mysql2 : le code déstructure
  // `const [rows] = await conn.query(...)` partout dans les services.
  async query(sql: string, params: unknown[] = []): Promise<any> {
    // Comme `execute()`, une écriture sans RETURNING ne renvoie pas l'identifiant
    // créé. On l'ajoute ici pour que `rows[0].id` et `rows.insertId` fonctionnent
    // dans les transactions, exactement comme avec mysql2.
    let text = toPg(sql);
    const isWrite = /^\s*(INSERT|UPDATE|DELETE)\b/i.test(sql);
    const withReturning = isWrite && !/\bRETURNING\b/i.test(text) && !/;\s*$/.test(text.trim());
    if (withReturning) text = `${text.replace(/;\s*$/, '')} RETURNING *`;
    const prepared = prepareParams(text, params);
    const res = await this.raw.query(prepared.text, prepared.params);
    const rows = res.rows as unknown[] & { insertId?: number; affectedRows?: number };
    rows.insertId = (res.rows[0] as { id?: number } | undefined)?.id ?? 0;
    rows.affectedRows = res.rowCount ?? res.rows.length;
    return [rows, res.fields];
  }
}

export type PoolClient = pg.PoolClient;
export type PoolConnection = QueryConnection;
export type RowDataPacket = Record<string, unknown>;

function connectionConfig(): pg.PoolConfig {
  const ssl = env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined;
  // En test, on vise TOUJOURS la base dédiée : jamais la base de production.
  if (env.DATABASE_URL.trim()) {
    let connectionString = env.DATABASE_URL.trim();
    if (isTest) {
      const parsed = new URL(connectionString);
      parsed.pathname = `/${env.TEST_DB_NAME}`;
      connectionString = parsed.toString();
    }
    return {
      connectionString,
      ssl,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
    };
  }
  return {
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: isTest ? env.TEST_DB_NAME : dbName,
    ssl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
  };
}

const pgPool: pg.Pool = new pg.Pool(connectionConfig());

pgPool.on('error', (err) => {
  // Une connexion inactive peut être coupée par l'hébergeur : on journalise
  // sans arrêter le processus (le pool en recrée une au prochain appel).
  console.error('postgres.pool-error', err.message);
});

/**
 * Façade identique à celle de mysql2 :
 *   const [rows] = await pool.query(sql, params)
 *   await pool.execute(sql, params)
 *   await pool.end()
 * Toutes les requêtes passent par `toPg()` (traduction du dialecte).
 */
export interface DbPool {
  query<T = any>(sql: string, params?: unknown[]): Promise<[T, unknown]>;
  execute(sql: string, params?: unknown[]): Promise<ResultSetHeader>;
  connect(): Promise<pg.PoolClient>;
  end(): Promise<void>;
}

export const pool: DbPool = {
  async query<T = any>(sql: string, params: unknown[] = []): Promise<[T, unknown]> {
    const prepared = prepareSql(sql, params);
    const res = await pgPool.query(prepared.text, prepared.params);
    return [res.rows as T, res.fields];
  },
  async execute(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
    const isWrite = /^\s*(INSERT|UPDATE|DELETE)\b/i.test(sql);
    let text = toPg(sql);
    // RETURNING doit suivre un éventuel ON CONFLICT ajouté par toPg().
    if (isWrite && !/\bRETURNING\b/i.test(text) && !/;\s*$/.test(sql.trim())) {
      text = `${text.replace(/;\s*$/, '')} RETURNING *`;
    }
    const prepared = prepareParams(text, params);
    const res = await pgPool.query(prepared.text, prepared.params);
    const first = res.rows?.[0] as { id?: number } | undefined;
    return { insertId: typeof first?.id === 'number' ? first.id : 0, affectedRows: res.rowCount ?? res.rows.length };
  },
  connect(): Promise<pg.PoolClient> {
    return pgPool.connect();
  },
  end(): Promise<void> {
    return pgPool.end();
  },
};

/** Index de la parenthèse fermant celle ouverte en `open`, hors chaînes. */
function matchingParen(sql: string, open: number): number {
  let depth = 0;
  let inStr = false;
  for (let i = open; i < sql.length; i += 1) {
    const c = sql[i];
    if (inStr) {
      if (c === "'" && sql[i + 1] === "'") i += 1;
      else if (c === "'") inStr = false;
      continue;
    }
    if (c === "'") {
      inStr = true;
      continue;
    }
    if (c === '(') depth += 1;
    else if (c === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Coupe sur un séparateur situé hors parenthèses et hors chaînes. */
function splitTopLevel(text: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inStr = false;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (inStr) {
      if (c === "'" && text[i + 1] === "'") i += 1;
      else if (c === "'") inStr = false;
      continue;
    }
    if (c === "'") {
      inStr = true;
      continue;
    }
    if (c === '(') depth += 1;
    else if (c === ')') depth -= 1;
    else if (depth === 0 && text.slice(i, i + separator.length).toUpperCase() === separator.toUpperCase()) {
      parts.push(text.slice(start, i));
      i += separator.length - 1;
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

/** Remplace chaque appel `nom(...)` par le résultat de `transform(arguments)`. */
function mapCalls(sql: string, name: string, transform: (args: string) => string | null): string {
  let out = '';
  let i = 0;
  let inStr = false;
  const pattern = new RegExp(`^${name}\\s*\\(`, 'i');

  while (i < sql.length) {
    const c = sql[i];
    if (inStr) {
      out += c;
      if (c === "'" && sql[i + 1] === "'") {
        out += "'";
        i += 2;
        continue;
      }
      if (c === "'") inStr = false;
      i += 1;
      continue;
    }
    if (c === "'") {
      inStr = true;
      out += c;
      i += 1;
      continue;
    }
    const m = pattern.exec(sql.slice(i));
    if (m && (i === 0 || !/[A-Za-z_0-9]/.test(sql[i - 1]))) {
      const open = i + m[0].length - 1;
      const close = matchingParen(sql, open);
      if (close < 0) {
        out += c;
        i += 1;
        continue;
      }
      const args = sql.slice(open + 1, close);
      const replaced = transform(args);
      if (replaced === null) {
        out += sql.slice(i, close + 1);
      } else {
        out += replaced;
      }
      i = close + 1;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

const UNIT_TO_PG: Record<string, string> = {
  DAY: 'days',
  HOUR: 'hours',
  MINUTE: 'mins',
  MINUTES: 'mins',
  MONTH: 'months',
  YEAR: 'years',
  SECOND: 'secs',
};

/** `INTERVAL 30 DAY` ou `INTERVAL ? DAY` -> intervalle PostgreSQL. */
function convertInterval(expr: string): string | null {
  const m = /^\s*INTERVAL\s+('?\d+'?|\?)\s+(DAY|HOUR|MINUTE|MINUTES|MONTH|YEAR|SECOND)\s*$/i.exec(expr);
  if (!m) return null;
  const unit = UNIT_TO_PG[m[2].toUpperCase()] ?? 'days';
  if (m[1] === '?') return `make_interval(${unit} => ?)`;
  return `INTERVAL '${m[1].replace(/'/g, '')} ${unit === 'mins' ? 'minutes' : unit === 'secs' ? 'seconds' : unit}'`;
}

function convertDateFormat(args: string): string | null {
  const parts = splitTopLevel(args, ',');
  if (parts.length !== 2) return null;
  const [, fmtRaw] = parts;
  const m = /^\s*'([^']*)'\s*$/.exec(fmtRaw);
  if (!m) return null;
  const pgFmt = m[1]
    .replace(/%Y/g, 'YYYY')
    .replace(/%m/g, 'MM')
    .replace(/%d/g, 'DD')
    .replace(/%H/g, 'HH24')
    .replace(/%i/g, 'MI')
    .replace(/%s/g, 'SS');
  return `to_char(${parts[0]}, '${pgFmt}')`;
}

function convertGroupConcat(args: string): string | null {
  // GROUP_CONCAT([DISTINCT] expr [ORDER BY …] [SEPARATOR 'x'])
  const withSeparator = splitTopLevel(args, 'SEPARATOR');
  const left = withSeparator.length > 1 ? withSeparator.slice(0, -1).join('SEPARATOR') : args;
  const separator = withSeparator.length > 1 ? withSeparator[withSeparator.length - 1].trim() : "','";

  const orderIdx = left.toUpperCase().indexOf('ORDER BY');
  let expr = orderIdx >= 0 ? left.slice(0, orderIdx) : left;
  const order = orderIdx >= 0 ? left.slice(orderIdx + 'ORDER BY'.length).trim() : '';

  expr = expr.trim();
  let distinct = '';
  if (/^DISTINCT\b/i.test(expr)) {
    distinct = 'DISTINCT ';
    expr = expr.replace(/^DISTINCT\s+/i, '');
  }
  const orderClause = order ? ` ORDER BY ${order}` : '';
  return `STRING_AGG(${distinct}${expr}, ${separator}${orderClause})`;
}

function convertDateArithmetic(sign: '+' | '-'): (args: string) => string | null {
  return (args) => {
    const parts = splitTopLevel(args, ',');
    if (parts.length !== 2) return null;
    const interval = convertInterval(parts[1]);
    if (!interval) return null;
    return `(${parts[0]} ${sign} ${interval})`;
  };
}

/** Applique les traductions qui ne dépendent pas des chaînes littérales. */
function applyFunctionRewrites(sql: string): string {
  let s = sql;

  // NOW() + INTERVAL ? MINUTE  (le paramètre passe en make_interval)
  s = s.replace(
    /\bNOW\s*\(\s*\)\s*([+-])\s*INTERVAL\s+(\?|\d+)\s+(DAY|HOUR|MINUTE|MINUTES|MONTH|YEAR|SECOND)\b/gi,
    (_m, sign: string, n: string, unit: string) => {
      const pgUnit = UNIT_TO_PG[unit.toUpperCase()] ?? 'days';
      if (n === '?') return `(NOW() ${sign} make_interval(${pgUnit} => ?))`;
      const label = pgUnit === 'mins' ? 'minutes' : pgUnit === 'secs' ? 'seconds' : pgUnit;
      return `(NOW() ${sign} INTERVAL '${n} ${label}')`;
    },
  );

  s = mapCalls(s, 'DATE_FORMAT', convertDateFormat);
  s = mapCalls(s, 'GROUP_CONCAT', convertGroupConcat);
  s = mapCalls(s, 'DATE_ADD', convertDateArithmetic('+'));
  s = mapCalls(s, 'DATE_SUB', convertDateArithmetic('-'));

  s = mapCalls(s, 'DATEDIFF', (args) => {
    const parts = splitTopLevel(args, ',');
    if (parts.length !== 2) return null;
    return `((${parts[0]})::date - (${parts[1]})::date)`;
  });

  s = s.replace(/\bCURDATE\s*\(\s*\)/gi, 'CURRENT_DATE');

  // INTERVAL littéral restant
  s = s.replace(/\bINTERVAL\s+(\d+)\s+(DAY|HOUR|MINUTE|MINUTES|MONTH|YEAR|SECOND)\b/gi, (m, n, unit: string) => {
    const pgUnit = UNIT_TO_PG[unit.toUpperCase()] ?? 'days';
    const label = pgUnit === 'mins' ? 'minutes' : pgUnit === 'secs' ? 'seconds' : pgUnit;
    return `INTERVAL '${n} ${label}'`;
  });

  // JSON
  s = mapCalls(s, 'JSON_OBJECT', (args) => `jsonb_build_object(${args})`);
  s = mapCalls(s, 'JSON_ARRAY', (args) => `jsonb_build_array(${args})`);
  s = mapCalls(s, 'JSON_EXTRACT', (args) => {
    const parts = splitTopLevel(args, ',');
    if (parts.length !== 2) return null;
    const path = /^\s*'\$\.([A-Za-z_][A-Za-z_0-9]*(?:\.[A-Za-z_][A-Za-z_0-9]*)*)'\s*$/.exec(parts[1]);
    if (path) return `(${parts[0]} #> '{${path[1].split('.').join(',')}}')`;
    return `(${parts[0]} -> ${parts[1]})`;
  });
  s = mapCalls(s, 'JSON_UNQUOTE', (args) => {
    const inner = args.trim();
    const extracted = /^\((.+)\s+#>\s+('\{[^']*\}')\)$/.exec(inner);
    if (extracted) return `(${extracted[1]} #>> ${extracted[2]})`;
    return `((${inner}) #>> '{}')`;
  });
  s = mapCalls(s, 'JSON_MERGE_PATCH', (args) => {
    const parts = splitTopLevel(args, ',');
    if (parts.length !== 2) return null;
    return `(COALESCE(${parts[0]}, '{}'::jsonb) || COALESCE(${parts[1]}, '{}'::jsonb))`;
  });
  s = mapCalls(s, 'JSON_REMOVE', (args) => {
    const parts = splitTopLevel(args, ',');
    if (parts.length !== 2) return null;
    const path = /^\s*'\$\.([A-Za-z_0-9]+)'\s*$/.exec(parts[1]);
    if (!path) return null;
    return `(COALESCE(${parts[0]}, '{}'::jsonb) #- '{${path[1]}}')`;
  });
  s = mapCalls(s, 'IFNULL', (args) => `COALESCE(${args})`);

  return s;
}

/**
 * Traduit une requête écrite pour MySQL en syntaxe PostgreSQL.
 * Les remplacements d'identifiants et de mots-clés évitent les chaînes '...'.
 */
export function toPg(sql: string): string {
  // INSERT IGNORE -> ON CONFLICT DO NOTHING
  let source = sql;
  let ignoreConflict = false;
  const ignoreMatch = /^\s*INSERT\s+IGNORE\s+INTO\b/i.exec(source);
  if (ignoreMatch) {
    ignoreConflict = true;
    source = source.replace(/^\s*INSERT\s+IGNORE\s+INTO\b/i, 'INSERT INTO');
  }

  let withFunctions = applyFunctionRewrites(source);

  let out = '';
  let buf = '';
  let inStr = false;
  let n = 0;

  const flush = (): void => {
    if (!buf) return;
    out += buf
      .replace(/`/g, '"')
      .replace(/\bNOT\s+LIKE\b/gi, 'NOT ILIKE')
      .replace(/\bLIKE\b/gi, 'ILIKE');
    buf = '';
  };

  for (let i = 0; i < withFunctions.length; i += 1) {
    const c = withFunctions[i];
    if (inStr) {
      out += c;
      if (c === "'" && withFunctions[i + 1] === "'") {
        out += "'";
        i += 1;
      } else if (c === "'") {
        inStr = false;
      }
      continue;
    }
    if (c === "'") {
      flush();
      inStr = true;
      out += c;
      continue;
    }
    if (c === '?') {
      flush();
      n += 1;
      out += `$${n}`;
      continue;
    }
    buf += c;
  }
  flush();

  if (ignoreConflict && !/\bON\s+CONFLICT\b/i.test(out)) {
    out = `${out.replace(/;\s*$/, '')} ON CONFLICT DO NOTHING`;
  }
  return out;
}

/**
 * Remplace `IN ($n)` par `= ANY($n)` quand le paramètre est un tableau JS.
 * MySQL développe `IN (?)` avec un tableau ; PostgreSQL attend `= ANY($1)`
 * avec un paramètre de type tableau (ou une liste de placeholders).
 */
function prepareParams(text: string, params: unknown[]): { text: string; params: unknown[] } {
  if (!params.some(Array.isArray)) return { text, params };
  const expanded = text.replace(/\bIN\s*\(\s*\$(\d+)\s*\)/gi, (match, n: string) => {
    const value = params[Number(n) - 1];
    return Array.isArray(value) ? `= ANY($${n})` : match;
  });
  return { text: expanded, params };
}

function prepareSql(sql: string, params: unknown[] = []): { text: string; params: unknown[] } {
  return prepareParams(toPg(sql), params);
}

export async function query<T = any>(sql: string, params: unknown[] = []): Promise<T> {
  const prepared = prepareSql(sql, params);
  const res = await pgPool.query(prepared.text, prepared.params);
  return res.rows as T;
}

export async function queryOne<T = any>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T[]>(sql, params);
  return (rows[0] as T) ?? null;
}

/** Exécute une fonction dans une transaction PostgreSQL. */
export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.connect();
  const wrapped = new QueryConnection(conn);
  try {
    await conn.query('BEGIN');
    const result = await fn(wrapped);
    await conn.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await conn.query('ROLLBACK');
    } catch {
      /* la connexion peut déjà être fermée */
    }
    throw err;
  } finally {
    conn.release();
  }
}

/** Requête avec verrouillage SELECT ... FOR UPDATE dans une transaction. */
export async function selectForUpdate<T = any>(
  conn: PoolConnection,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const [rows] = await conn.query(sql, params);
  return rows as T[];
}

export interface ResultSetHeader {
  insertId: number;
  affectedRows: number;
}

/**
 * Écriture (INSERT / UPDATE / DELETE) avec en-tête compatible mysql2.
 * `RETURNING *` donne l'identifiant créé et le nombre de lignes touchées.
 */
export async function execute(
  conn: PoolConnection | null,
  sql: string,
  params: unknown[] = [],
): Promise<ResultSetHeader> {
  const runner = conn ? conn.raw : pgPool;
  const isWrite = /^\s*(INSERT|UPDATE|DELETE)\b/i.test(sql);
  let text = toPg(sql);
  if (isWrite && !/\bRETURNING\b/i.test(text) && !/;\s*$/.test(sql.trim())) {
    text = `${text.replace(/;\s*$/, '')} RETURNING *`;
  }
  const prepared = prepareParams(text, params);
  const res = await runner.query(prepared.text, prepared.params);
  const first = res.rows?.[0] as { id?: number } | undefined;
  return {
    insertId: typeof first?.id === 'number' ? first.id : 0,
    affectedRows: res.rowCount ?? res.rows.length,
  };
}
