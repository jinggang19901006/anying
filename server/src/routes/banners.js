const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const db = require('../config/database');
const { uploadDataUrlImage, parseDataUrlImage, resolveOssDisplayUrl } = require('../services/oss');

const router = express.Router();

function generateId() {
  return crypto.randomUUID();
}

function ensureUploadsDir() {
  const dir = path.join(__dirname, '../../uploads/banners');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function saveDataUrlLocal(dataUrl) {
  const parsed = parseDataUrlImage(dataUrl);
  if (!parsed) return null;
  const filename = `banner_${generateId()}.${parsed.ext || 'png'}`;
  const dir = ensureUploadsDir();
  fs.writeFileSync(path.join(dir, filename), parsed.buf);
  return `/uploads/banners/${filename}`;
}

router.get('/', (req, res) => {
  const showAll = req.query.show_all === 'true';
  const sql = showAll ? 'SELECT * FROM banners ORDER BY sort_order ASC, created_at DESC' : 'SELECT * FROM banners WHERE is_active = 1 ORDER BY sort_order ASC, created_at DESC';
  db.all(sql, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({
      banners: (rows || []).map((r) => ({
        ...r,
        image_url: resolveOssDisplayUrl(r.image_url),
      })),
    });
  });
});

router.post('/', async (req, res) => {
  const { title, image_url, link_url, sort_order, is_active } = req.body || {};
  const rawImage = image_url && String(image_url).trim() ? String(image_url).trim() : '';
  if (!rawImage) return res.status(400).json({ error: '图片不能为空' });

  try {
    const uploaded = await uploadDataUrlImage(rawImage, 'banners');
    const savedImage = uploaded || saveDataUrlLocal(rawImage) || rawImage;
    const id = generateId();
    db.run(
      `INSERT INTO banners (id, title, image_url, link_url, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        title && String(title).trim() ? String(title).trim() : null,
        savedImage,
        link_url && String(link_url).trim() ? String(link_url).trim() : null,
        Number.isFinite(Number(sort_order)) ? Number(sort_order) : 0,
        is_active === 0 || is_active === false ? 0 : 1,
      ],
      (err) => {
        if (err) return res.status(500).json({ error: err.message });
        db.get('SELECT * FROM banners WHERE id = ?', [id], (err, row) => {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ success: true, banner: row });
        });
      }
    );
  } catch (e) {
    res.status(500).json({ error: e?.message || String(e) });
  }
});

router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { title, image_url, link_url, sort_order, is_active } = req.body || {};

  db.get('SELECT * FROM banners WHERE id = ?', [id], async (err, existing) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!existing) return res.status(404).json({ error: 'Banner not found' });

    try {
      let savedImage = existing.image_url;
      if (image_url !== undefined) {
        const rawImage = image_url && String(image_url).trim() ? String(image_url).trim() : '';
        if (!rawImage) return res.status(400).json({ error: '图片不能为空' });
        const uploaded = await uploadDataUrlImage(rawImage, 'banners');
        savedImage = uploaded || saveDataUrlLocal(rawImage) || rawImage;
      }

      const updates = [];
      const params = [];

      if (title !== undefined) {
        updates.push('title = ?');
        params.push(title && String(title).trim() ? String(title).trim() : null);
      }
      if (image_url !== undefined) {
        updates.push('image_url = ?');
        params.push(savedImage);
      }
      if (link_url !== undefined) {
        updates.push('link_url = ?');
        params.push(link_url && String(link_url).trim() ? String(link_url).trim() : null);
      }
      if (sort_order !== undefined) {
        updates.push('sort_order = ?');
        params.push(Number.isFinite(Number(sort_order)) ? Number(sort_order) : 0);
      }
      if (is_active !== undefined) {
        updates.push('is_active = ?');
        params.push(is_active === 0 || is_active === false ? 0 : 1);
      }

      if (updates.length === 0) return res.json({ success: true, banner: existing });

      params.push(id);
      db.run(`UPDATE banners SET ${updates.join(', ')} WHERE id = ?`, params, (err) => {
        if (err) return res.status(500).json({ error: err.message });
        db.get('SELECT * FROM banners WHERE id = ?', [id], (err, row) => {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ success: true, banner: row });
        });
      });
    } catch (e) {
      res.status(500).json({ error: e?.message || String(e) });
    }
  });
});

router.delete('/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM banners WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Banner not found' });
    res.json({ success: true });
  });
});

module.exports = router;
