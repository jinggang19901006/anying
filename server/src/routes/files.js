const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { uploadBufferToOss, uploadDataUrlImage, generateObjectKey, hasOss, parseDataUrlImage } = require('../services/oss');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function generateId() {
  return crypto.randomUUID();
}

function ensureUploadsDir(subdir) {
  const safe = String(subdir || '').replace(/[^a-zA-Z0-9/_-]/g, '_').replace(/\/{2,}/g, '/').replace(/^\/+/, '').replace(/\/+$/, '');
  const dir = path.join(__dirname, '../../uploads', safe);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return { dir, safe };
}

function saveBufferLocal(buffer, ext, prefix) {
  const { dir, safe } = ensureUploadsDir(prefix);
  const e = String(ext || 'png').replace(/[^a-zA-Z0-9]/g, '') || 'png';
  const filename = `${Date.now()}_${generateId()}.${e}`;
  fs.writeFileSync(path.join(dir, filename), buffer);
  return `/uploads/${safe ? `${safe}/` : ''}${filename}`;
}

router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    const prefix = (req.body && req.body.prefix) ? String(req.body.prefix) : 'misc';

    if (req.file && req.file.buffer) {
      const original = req.file.originalname || '';
      const ext = original.includes('.') ? original.split('.').pop() : 'png';
      if (hasOss()) {
        const key = generateObjectKey(prefix, ext);
        const url = await uploadBufferToOss(req.file.buffer, { key, mime: req.file.mimetype });
        return res.json({ success: true, url });
      }
      const url = saveBufferLocal(req.file.buffer, ext, prefix);
      return res.json({ success: true, url });
    }

    const dataUrl = req.body && req.body.data_url ? String(req.body.data_url) : '';
    if (dataUrl) {
      if (hasOss()) {
        const url = await uploadDataUrlImage(dataUrl, prefix);
        if (!url) return res.status(400).json({ error: '图片格式不正确' });
        return res.json({ success: true, url });
      }
      const parsed = parseDataUrlImage(dataUrl);
      if (!parsed) return res.status(400).json({ error: '图片格式不正确' });
      const url = saveBufferLocal(parsed.buf, parsed.ext, prefix);
      return res.json({ success: true, url });
    }

    return res.status(400).json({ error: '未提供文件' });
  } catch (e) {
    return res.status(500).json({ error: e?.message || String(e) });
  }
});

module.exports = router;
