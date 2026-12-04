import { Router } from 'express';
import { requireAdmin } from '../auth.js';

const router = Router();

// We'll store gallery in a JSON file for simplicity
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const GALLERY_FILE = join(__dirname, '../data/gallery.json');

function readGallery() {
  if (!existsSync(GALLERY_FILE)) return [];
  try { return JSON.parse(readFileSync(GALLERY_FILE, 'utf8')); }
  catch { return []; }
}

function writeGallery(data) {
  writeFileSync(GALLERY_FILE, JSON.stringify(data, null, 2));
}

// GET /api/gallery — public
router.get('/', (_req, res) => {
  res.json(readGallery());
});

// POST /api/gallery — admin only, add image by URL
router.post('/', requireAdmin, (req, res) => {
  const { src, alt, description, category } = req.body;
  if (!src || !alt) return res.status(400).json({ message: 'src and alt are required.' });
  const gallery = readGallery();
  const item = { id: Date.now().toString(), src, alt, description: description || '', category: category || 'trek', createdAt: new Date().toISOString() };
  gallery.unshift(item);
  writeGallery(gallery);
  res.status(201).json(item);
});

// DELETE /api/gallery/:id — admin only
router.delete('/:id', requireAdmin, (req, res) => {
  const gallery = readGallery();
  const filtered = gallery.filter(item => item.id !== req.params.id);
  if (filtered.length === gallery.length) return res.status(404).json({ message: 'Image not found.' });
  writeGallery(filtered);
  res.status(204).end();
});

export default router;
