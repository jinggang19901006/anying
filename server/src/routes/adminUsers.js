const express = require('express');
const db = require('../config/database');
const requireAdmin = require('../middleware/requireAdmin');
const { hashPassword } = require('../services/password');

const router = express.Router();

router.put('/users/:id/password', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { new_password } = req.body || {};
  const newPw = new_password && String(new_password).trim() ? String(new_password) : '';
  if (!newPw || newPw.length < 6) return res.status(400).json({ error: '新密码至少6位' });

  const hashed = hashPassword(newPw);
  db.run('UPDATE profiles SET password = ? WHERE id = ?', [hashed, id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: '用户不存在' });
    res.json({ success: true });
  });
});

router.delete('/users/:id', requireAdmin, (req, res) => {
  const { id } = req.params;

  db.get('SELECT id, phone, role FROM profiles WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: '用户不存在' });
    if (row.role === 'admin') return res.status(400).json({ error: '管理员账号不可删除' });

    db.get('SELECT COUNT(1) as cnt FROM orders WHERE user_id = ?', [id], (err, ordersRow) => {
      if (err) return res.status(500).json({ error: err.message });
      const ordersCnt = Number(ordersRow?.cnt || 0);
      if (ordersCnt > 0) return res.status(400).json({ error: '该用户存在订单，无法删除' });

      db.get(
        'SELECT COUNT(1) as cnt FROM profiles WHERE inviter_id = ? OR placement_parent_id = ?',
        [id, id],
        (err, refsRow) => {
          if (err) return res.status(500).json({ error: err.message });
          const refsCnt = Number(refsRow?.cnt || 0);
          if (refsCnt > 0) return res.status(400).json({ error: '该用户存在下级/公排关联，无法删除' });

          db.serialize(() => {
            db.run('DELETE FROM placement_logs WHERE user_id = ?', [id], () => {});
            if (row.phone) db.run('DELETE FROM verification_codes WHERE phone = ?', [row.phone], () => {});
            db.run('DELETE FROM profiles WHERE id = ?', [id], function(err) {
              if (err) return res.status(500).json({ error: err.message });
              if (this.changes === 0) return res.status(404).json({ error: '用户不存在' });
              return res.json({ success: true });
            });
          });
        }
      );
    });
  });
});

router.put('/users/:id/points', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { points_balance, delta } = req.body || {};

  if (points_balance === undefined && delta === undefined) {
    return res.status(400).json({ error: '请提供 points_balance 或 delta' });
  }

  db.get('SELECT id, points_balance FROM profiles WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: '用户不存在' });

    let next = Number(row.points_balance || 0);
    if (points_balance !== undefined) {
      const v = Number(points_balance);
      if (!Number.isFinite(v)) return res.status(400).json({ error: '积分值不合法' });
      next = v;
    } else {
      const d = Number(delta);
      if (!Number.isFinite(d)) return res.status(400).json({ error: '积分增量不合法' });
      next = Number(next + d);
    }
    if (next < 0) next = 0;

    db.run('UPDATE profiles SET points_balance = ? WHERE id = ?', [next, id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: '用户不存在' });
      return res.json({ success: true, points_balance: next });
    });
  });
});

module.exports = router;
