import fs from 'node:fs';
import path from 'node:path';
import { execute, queryOne } from '../../config/database.js';
import { AppError } from '../errors/app-error.js';

let ready: Promise<void> | null = null;
function ensureTable(): Promise<void> {
  if (!ready) {
    ready = execute(
      null,
      `CREATE TABLE IF NOT EXISTS stored_file_contents (
        file_id BIGINT PRIMARY KEY REFERENCES stored_files(id) ON DELETE CASCADE,
        data BYTEA NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
    )
      .then(() => undefined)
      .catch((err) => {
        ready = null;
        throw err;
      });
  }
  return ready;
}

export async function saveStoredFileContent(publicId: string, diskPath: string): Promise<void> {
  try {
    await ensureTable();
    const data = await fs.promises.readFile(diskPath);
    await execute(
      null,
      `INSERT INTO stored_file_contents (file_id, data)
       SELECT id, ? FROM stored_files WHERE public_id = ?
       ON CONFLICT (file_id) DO UPDATE SET data = EXCLUDED.data`,
      [data, publicId],
    );
  } catch (err) {
    // Repli disque conservé : l'upload reste disponible sur l'instance courante,
    // mais l'échec est journalisé pour pouvoir être diagnostiqué sur Render.
    console.error('[file-storage] échec de la copie persistante', publicId, err instanceof Error ? err.message : err);
  }
}

export async function readStoredFileContent(publicId?: string | null): Promise<Buffer | null> {
  if (!publicId) return null;
  try {
    await ensureTable();
    const row = await queryOne<{ data: Buffer | Uint8Array | string }>(
      `SELECT c.data
       FROM stored_file_contents c
       JOIN stored_files f ON f.id = c.file_id
       WHERE f.public_id = ?`,
      [publicId],
    );
    if (!row?.data) return null;
    return Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data as any);
  } catch (err) {
    console.error('[file-storage] échec de la lecture persistante', publicId, err instanceof Error ? err.message : err);
    return null;
  }
}

export async function loadStoredFile(publicId: string | null | undefined, storagePath: string): Promise<Buffer> {
  let pid = publicId ?? null;
  if (!pid) {
    try {
      const row = await queryOne<{ public_id: string }>(
        'SELECT public_id FROM stored_files WHERE storage_path = ?',
        [storagePath],
      );
      pid = row?.public_id ?? null;
    } catch {
      pid = null;
    }
  }
  const db = await readStoredFileContent(pid);
  if (db) return db;
  const fullPath = path.resolve(process.cwd(), process.env.STORAGE_DIR ?? './storage', storagePath);
  try {
    return await fs.promises.readFile(fullPath);
  } catch {
    throw AppError.notFound('Fichier introuvable');
  }
}