import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = (kind) => path.resolve(process.env[kind === 'private' ? 'PRIVATE_UPLOAD_DIR' : 'PUBLIC_MEDIA_DIR'] || (kind === 'private' ? './private-uploads' : './uploads'));

export async function storeImage(buffer, kind = 'public', { maxWidth = 1800 } = {}) {
  const dir = root(kind);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const name = `${randomUUID()}.webp`;
  const output = await sharp(buffer, { limitInputPixels: 25_000_000 }).rotate().resize({ width: maxWidth, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  await writeFile(path.join(dir, name), output, { flag: 'wx', mode: kind === 'private' ? 0o600 : 0o644 });
  return { name, content_type: 'image/webp', size: output.length };
}

export async function storePdf(buffer) {
  if (buffer.length > 5 * 1024 * 1024 || buffer.subarray(0, 5).toString() !== '%PDF-') throw new Error('Upload a valid PDF smaller than 5 MB.');
  const dir = root('private'); await mkdir(dir, { recursive: true, mode: 0o700 });
  const name = `${randomUUID()}.pdf`; await writeFile(path.join(dir, name), buffer, { flag: 'wx', mode: 0o600 });
  return { name, content_type: 'application/pdf', size: buffer.length };
}

export async function readStoredFile(name, kind = 'private') {
  if (!/^[a-f0-9-]{36}\.(webp|pdf)$/.test(name || '')) throw new Error('Invalid file reference.');
  return readFile(path.join(root(kind), name));
}

export async function removeStoredFile(name, kind = 'private') {
  try { await unlink(path.join(root(kind), name)); } catch (error) { if (error.code !== 'ENOENT') throw error; }
}

export const uploadRoot = root;
