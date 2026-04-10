const jwt = require('jsonwebtoken');
const db = require('../config/database');

function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice('Bearer '.length).trim() : '';
  if (!token) return res.status(401).json({ error: '未登录' });

  const secret = process.env.JWT_SECRET;
  if (!secret) return res.status(500).json({ error: 'JWT_SECRET 未配置' });

  let payload = null;
  try {
    payload = jwt.verify(token, secret);
  } catch (_) {
    return res.status(401).json({ error: '登录已过期' });
  }

  const userId = payload && (payload.sub || payload.user_id || payload.id);
  if (!userId) return res.status(401).json({ error: '登录无效' });

  db.get('SELECT id, role FROM profiles WHERE id = ?', [String(userId)], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(401).json({ error: '登录无效' });
    if (row.role !== 'admin') return res.status(403).json({ error: '无管理员权限' });
    req.admin = { id: row.id };
    return next();
  });
}

module.exports = requireAdmin;

