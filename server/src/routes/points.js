const express = require('express');
const crypto = require('crypto');
const db = require('../config/database');

const router = express.Router();

function generateId() {
  return crypto.randomUUID();
}

router.get('/records/:user_id', (req, res) => {
  const { user_id } = req.params;

  db.all(
    'SELECT pr.*, o.order_no FROM point_records pr LEFT JOIN orders o ON pr.order_id = o.id WHERE pr.user_id = ? ORDER BY pr.created_at DESC',
    [user_id],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ records: rows });
    }
  );
});

router.get('/settings', (req, res) => {
  db.get('SELECT * FROM system_settings WHERE id = ?', ['point_exchange_rate'], (err, setting) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({
      exchange_rate: setting ? parseFloat(setting.value) : 0.01
    });
  });
});

router.put('/settings', (req, res) => {
  const { exchange_rate } = req.body;
  const rate = Number(exchange_rate);
  if (!Number.isFinite(rate) || rate <= 0 || rate > 1) {
    return res.status(400).json({ error: '折算比例不合法' });
  }
  db.run(
    `INSERT INTO system_settings (id, value) VALUES (?, ?)
     ON CONFLICT(id) DO UPDATE SET value = excluded.value`,
    ['point_exchange_rate', String(rate)],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true, exchange_rate: rate });
    }
  );
});

router.post('/withdraw', (req, res) => {
  const { user_id, points } = req.body;

  if (!user_id || !points || points <= 0) {
    return res.status(400).json({ error: '参数无效' });
  }

  db.get('SELECT * FROM profiles WHERE id = ?', [user_id], (err, user) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!user) {
      return res.status(404).json({ error: '用户不存在' });
    }
    if (user.points_balance < points) {
      return res.status(400).json({ error: '积分余额不足' });
    }

    db.get('SELECT * FROM system_settings WHERE id = ?', ['point_exchange_rate'], (err, setting) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      const exchangeRate = setting ? parseFloat(setting.value) : 0.01;
      const amount = points * exchangeRate;
      const withdrawalId = generateId();

      const stmt = db.prepare(`
        INSERT INTO withdrawals (id, user_id, points, amount, status)
        VALUES (?, ?, ?, ?, 'pending')
      `);

      stmt.run(withdrawalId, user_id, points, amount, function(err) {
        stmt.finalize();
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        db.run('UPDATE profiles SET points_balance = points_balance - ? WHERE id = ?', [points, user_id]);

        const recordId = generateId();
        const recordStmt = db.prepare(`
          INSERT INTO point_records (id, user_id, amount, type)
          VALUES (?, ?, ?, 'withdraw')
        `);
        recordStmt.run(recordId, user_id, -points);
        recordStmt.finalize();

        res.json({
          success: true,
          withdrawal: {
            id: withdrawalId,
            points,
            amount,
            status: 'pending'
          }
        });
      });
    });
  });
});

router.get('/withdrawals/:user_id', (req, res) => {
  const { user_id } = req.params;

  db.all(
    'SELECT * FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC',
    [user_id],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ withdrawals: rows });
    }
  );
});

router.get('/withdrawals', (req, res) => {
  const { status } = req.query;
  const params = [];
  let query = `
    SELECT w.*, p.phone as user_phone, p.username as user_username
    FROM withdrawals w
    LEFT JOIN profiles p ON w.user_id = p.id
  `;
  if (status) {
    query += ' WHERE w.status = ?';
    params.push(status);
  }
  query += ' ORDER BY w.created_at DESC';
  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ withdrawals: rows });
  });
});

router.put('/withdrawals/:id/approve', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM withdrawals WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: '提现申请不存在' });
    if (row.status !== 'pending') return res.status(400).json({ error: '该提现申请已处理' });
    db.run('UPDATE withdrawals SET status = ?, processed_at = CURRENT_TIMESTAMP WHERE id = ?', ['approved', id], (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true });
    });
  });
});

router.put('/withdrawals/:id/reject', (req, res) => {
  const { id } = req.params;
  const { reject_reason } = req.body;
  if (!reject_reason || !String(reject_reason).trim()) {
    return res.status(400).json({ error: '驳回原因不能为空' });
  }
  db.get('SELECT * FROM withdrawals WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: '提现申请不存在' });
    if (row.status !== 'pending') return res.status(400).json({ error: '该提现申请已处理' });

    db.serialize(() => {
      db.run('UPDATE profiles SET points_balance = points_balance + ? WHERE id = ?', [row.points, row.user_id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
      });

      const recordId = generateId();
      const stmt = db.prepare(`
        INSERT INTO point_records (id, user_id, amount, type)
        VALUES (?, ?, ?, 'withdraw_refund')
      `);
      stmt.run(recordId, row.user_id, row.points);
      stmt.finalize();

      db.run(
        'UPDATE withdrawals SET status = ?, reject_reason = ?, processed_at = CURRENT_TIMESTAMP WHERE id = ?',
        ['rejected', String(reject_reason).trim(), id],
        (err) => {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ success: true });
        }
      );
    });
  });
});

module.exports = router;
