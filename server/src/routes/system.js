const express = require('express');
const db = require('../config/database');
const { uploadDataUrlImage } = require('../services/oss');

const router = express.Router();

router.get('/merchant-qr', (req, res) => {
  db.get('SELECT value FROM system_settings WHERE id = ?', ['merchant_qr'], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ merchant_qr: row ? row.value : null });
  });
});

router.put('/merchant-qr', async (req, res) => {
  const { merchant_qr } = req.body || {};
  const raw = merchant_qr && String(merchant_qr).trim() ? String(merchant_qr).trim() : '';
  if (!raw) return res.status(400).json({ error: '商家收款码不能为空' });

  try {
    const uploaded = await uploadDataUrlImage(raw, 'merchant_qr');
    const saved = uploaded || raw;
    db.run(
      `INSERT INTO system_settings (id, value) VALUES (?, ?)
       ON CONFLICT(id) DO UPDATE SET value = excluded.value`,
      ['merchant_qr', saved],
      (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, merchant_qr: saved });
      }
    );
  } catch (e) {
    res.status(500).json({ error: e?.message || String(e) });
  }
});

router.get('/default-reward-user', (req, res) => {
  db.get('SELECT value FROM system_settings WHERE id = ?', ['default_reward_user_id'], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    const userId = row ? row.value : null;
    if (!userId) return res.json({ default_reward_user_id: null, user: null });
    db.get('SELECT id, phone, username, status, level, wechat_qr, alipay_qr FROM profiles WHERE id = ?', [userId], (err, user) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ default_reward_user_id: userId, user: user || null });
    });
  });
});

router.put('/default-reward-user', (req, res) => {
  const { default_reward_user_id } = req.body || {};
  const userId = default_reward_user_id && String(default_reward_user_id).trim() ? String(default_reward_user_id).trim() : '';
  if (!userId) return res.status(400).json({ error: '默认收款人不能为空' });

  db.get('SELECT id FROM profiles WHERE id = ?', [userId], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(400).json({ error: '默认收款人不存在' });
    db.run(
      `INSERT INTO system_settings (id, value) VALUES (?, ?)
       ON CONFLICT(id) DO UPDATE SET value = excluded.value`,
      ['default_reward_user_id', userId],
      (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, default_reward_user_id: userId });
      }
    );
  });
});

module.exports = router;
