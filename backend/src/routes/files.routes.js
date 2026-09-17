import { Router } from 'express';
import multer from 'multer';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const router = Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../../uploads');
const metaFilePath = path.join(uploadsDir, '.metadata.json');

await fs.mkdir(uploadsDir, { recursive: true });

async function loadMetadata() {
  try {
    const raw = await fs.readFile(metaFilePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function saveMetadata(meta) {
  try {
    await fs.writeFile(metaFilePath, JSON.stringify(meta, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save file metadata:', err);
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const base = path
      .basename(file.originalname || 'file', ext)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 60) || 'file';

    cb(null, `${Date.now()}-${base}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024,
  },
});

function toPublicFile(fileName, stats, req, meta = {}) {
  const fileMeta = meta[fileName] || {};
  const isAiNote =
    fileMeta.folder === 'AI Generated Notes' ||
    fileName.toLowerCase().includes('alex') ||
    fileName.toLowerCase().includes('ai-notes') ||
    fileName.toLowerCase().includes('ai_notes') ||
    (fileMeta.originalName && fileMeta.originalName.toLowerCase().includes('alex'));

  return {
    name: fileName,
    originalName: fileMeta.originalName || fileName,
    title: fileMeta.title || fileMeta.originalName || fileName,
    folder: fileMeta.folder || (isAiNote ? 'AI Generated Notes' : 'My Uploads'),
    category: isAiNote ? 'ai-note' : 'upload',
    size: stats.size,
    uploadedAt: fileMeta.uploadedAt || stats.birthtime?.toISOString?.() || new Date(stats.mtime).toISOString(),
    url: `${req.protocol}://${req.get('host')}/uploads/${encodeURIComponent(fileName)}`,
  };
}

// GET /api/files (with optional ?folder= query)
router.get('/files', async (req, res) => {
  const items = await fs.readdir(uploadsDir);
  const meta = await loadMetadata();

  const files = await Promise.all(
    items
      .filter((name) => !name.startsWith('.'))
      .map(async (name) => {
        const fullPath = path.join(uploadsDir, name);
        try {
          const stats = await fs.stat(fullPath);
          return stats.isFile() ? toPublicFile(name, stats, req, meta) : null;
        } catch {
          return null;
        }
      }),
  );

  let validFiles = files.filter(Boolean);
  if (req.query.folder) {
    validFiles = validFiles.filter(
      (f) => f.folder.toLowerCase() === String(req.query.folder).toLowerCase(),
    );
  }

  validFiles.sort((a, b) => (a?.uploadedAt < b?.uploadedAt ? 1 : -1));

  return res.json({ files: validFiles });
});

// POST /api/files/upload (supports folder parameter)
router.post('/files/upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded. Use field name "file".' });
  }

  const isAiNote =
    req.body.folder === 'AI Generated Notes' ||
    req.file.originalname?.startsWith('AI_Notes') ||
    req.file.originalname?.toLowerCase().includes('alex');

  const folder = req.body.folder || (isAiNote ? 'AI Generated Notes' : 'My Uploads');
  const title = req.body.title || req.file.originalname;

  const meta = await loadMetadata();
  meta[req.file.filename] = {
    originalName: req.file.originalname,
    title,
    folder,
    uploadedAt: new Date().toISOString(),
  };
  await saveMetadata(meta);

  const response = {
    name: req.file.filename,
    originalName: req.file.originalname,
    title,
    folder,
    size: req.file.size,
    uploadedAt: meta[req.file.filename].uploadedAt,
    url: `${req.protocol}://${req.get('host')}/uploads/${encodeURIComponent(req.file.filename)}`,
  };

  return res.status(201).json({ file: response });
});

// POST /api/files/save-ai-note (save generated note directly)
router.post('/files/save-ai-note', async (req, res) => {
  const { title = 'Alex Lesson Notes', markdown = '', pdfBase64 = '', folder = 'AI Generated Notes' } = req.body;

  try {
    const safeTitle = (title || 'lesson-notes')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 50);

    let filename = '';
    let fileSize = 0;

    if (pdfBase64) {
      filename = `${Date.now()}-ai-notes-${safeTitle}.pdf`;
      const filePath = path.join(uploadsDir, filename);
      const cleanBase64 = pdfBase64.replace(/^data:application\/pdf;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      await fs.writeFile(filePath, buffer);
      fileSize = buffer.length;
    } else {
      filename = `${Date.now()}-ai-notes-${safeTitle}.md`;
      const filePath = path.join(uploadsDir, filename);
      const buffer = Buffer.from(markdown, 'utf-8');
      await fs.writeFile(filePath, buffer);
      fileSize = buffer.length;
    }

    const meta = await loadMetadata();
    const uploadedAt = new Date().toISOString();
    meta[filename] = {
      originalName: `${title}.pdf`,
      title,
      folder: 'AI Generated Notes',
      uploadedAt,
    };
    await saveMetadata(meta);

    const file = {
      name: filename,
      originalName: `${title}.pdf`,
      title,
      folder: 'AI Generated Notes',
      size: fileSize,
      uploadedAt,
      url: `${req.protocol}://${req.get('host')}/uploads/${encodeURIComponent(filename)}`,
    };

    return res.status(201).json({ ok: true, file });
  } catch (err) {
    console.error('Error saving AI note:', err);
    return res.status(500).json({ message: 'Failed to save AI note.' });
  }
});

// DELETE /api/files/:filename
router.delete('/files/:filename', async (req, res) => {
  const { filename } = req.params;
  const safeFilename = path.basename(filename);
  const filePath = path.join(uploadsDir, safeFilename);

  try {
    await fs.unlink(filePath);
    const meta = await loadMetadata();
    if (meta[safeFilename]) {
      delete meta[safeFilename];
      await saveMetadata(meta);
    }
    return res.json({ ok: true, message: 'File deleted successfully' });
  } catch (err) {
    return res.status(404).json({ message: 'File not found or could not be deleted' });
  }
});

export default router;
