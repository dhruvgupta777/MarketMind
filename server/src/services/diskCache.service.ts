import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const CACHE_ROOT = path.resolve(currentDir, '../../.cache');

interface DiskCacheEnvelope<T> {
  cachedAt: number;
  expiresAt: number | null;
  data: T;
}

function sanitizeFileName(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export async function readDiskCache<T>(namespace: string, key: string): Promise<T | null> {
  try {
    const filePath = path.join(CACHE_ROOT, namespace, `${sanitizeFileName(key)}.json`);
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as DiskCacheEnvelope<T>;
    if (parsed.expiresAt !== null && Date.now() >= parsed.expiresAt) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export async function writeDiskCache<T>(
  namespace: string,
  key: string,
  data: T,
  ttlSeconds: number | null = 43200,
): Promise<void> {
  try {
    const dir = path.join(CACHE_ROOT, namespace);
    await fs.mkdir(dir, { recursive: true });
    const filePath = path.join(dir, `${sanitizeFileName(key)}.json`);
    const payload: DiskCacheEnvelope<T> = {
      cachedAt: Date.now(),
      expiresAt: ttlSeconds !== null && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
      data,
    };
    await fs.writeFile(filePath, JSON.stringify(payload), 'utf8');
  } catch {
    // Disk cache is best-effort; never fail live requests on cache write errors.
  }
}
