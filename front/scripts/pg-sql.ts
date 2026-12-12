/**
 * Découpe un script PostgreSQL en instructions exécutables.
 *
 * Gère les cas que le séparateur naïf « point-virgule » casse :
 *   - chaînes littérales '...' (avec '' échappé) ;
 *   - blocs dollar-quotés $$ ... $$ ou $tag$ ... $tag$ (fonctions PL/pgSQL) ;
 *   - commentaires de ligne -- ... .
 */
export function splitPgStatements(sql: string): string[] {
  const out: string[] = [];
  let cur = '';
  let i = 0;
  let inStr = false;
  let dollar: string | null = null;

  while (i < sql.length) {
    const c = sql[i];

    if (dollar) {
      if (sql.startsWith(dollar, i)) {
        cur += dollar;
        i += dollar.length;
        dollar = null;
        continue;
      }
      cur += c;
      i += 1;
      continue;
    }

    if (inStr) {
      cur += c;
      if (c === "'" && sql[i + 1] === "'") {
        cur += "'";
        i += 2;
        continue;
      }
      if (c === "'") inStr = false;
      i += 1;
      continue;
    }

    if (c === '-' && sql[i + 1] === '-') {
      const nl = sql.indexOf('\n', i);
      i = nl === -1 ? sql.length : nl + 1;
      cur += '\n';
      continue;
    }

    if (c === "'") {
      inStr = true;
      cur += c;
      i += 1;
      continue;
    }

    if (c === '$') {
      const m = /^\$[A-Za-z_0-9]*\$/.exec(sql.slice(i));
      if (m) {
        dollar = m[0];
        cur += dollar;
        i += dollar.length;
        continue;
      }
    }

    if (c === ';') {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
      i += 1;
      continue;
    }

    cur += c;
    i += 1;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
