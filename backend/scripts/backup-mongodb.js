import 'dotenv/config';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import logger from '../logger.js';

const execFileAsync = promisify(execFile);
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI must be configured before running a backup.');

const outputDir = resolve(process.env.MONGODB_BACKUP_DIR || './backups');
const retentionDays = Number(process.env.MONGODB_BACKUP_RETENTION_DAYS || 14);
if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 3650) {
  throw new Error('MONGODB_BACKUP_RETENTION_DAYS must be an integer from 1 to 3650.');
}

await mkdir(outputDir, { recursive: true });
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const finalPath = join(outputDir, `apex-himalaya-${timestamp}.archive.gz`);
const temporaryPath = `${finalPath}.partial`;
const dumpCommand = process.env.MONGODUMP_PATH || 'mongodump';

try {
  await execFileAsync(dumpCommand, ['--uri', uri, `--archive=${temporaryPath}`, '--gzip'], { maxBuffer: 10 * 1024 * 1024 });
  if ((await stat(temporaryPath)).size === 0) throw new Error('mongodump returned an empty backup archive.');
  await rename(temporaryPath, finalPath);
} catch {
  await rm(temporaryPath, { force: true });
  // The original command error may include the credential-bearing MongoDB URI.
  throw new Error('MongoDB backup failed. Check MONGODUMP_PATH and database access.');
}

const expiry = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
const entries = await readdir(outputDir, { withFileTypes: true });
for (const entry of entries) {
  if (!entry.isFile() || !/^apex-himalaya-.*\.archive\.gz$/.test(entry.name)) continue;
  const entryPath = resolve(outputDir, entry.name);
  if (dirname(entryPath) !== outputDir) continue;
  const info = await stat(entryPath);
  if (info.mtimeMs < expiry) await rm(entryPath);
}

logger.info({ backupPath: finalPath }, 'MongoDB backup created');
