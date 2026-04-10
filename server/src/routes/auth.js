const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { hashPassword, verifyPassword, isLegacyPassword } = require('../services/password');
const { resolveOssDisplayUrl } = require('../services/oss');
const sms = require('../services/sms');

const router = express.Router();

function generateId() {
  return crypto.randomUUID();
}

function generateInviteCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function generateVerificationCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

router.post('/send-code', (req, res) => {
  const { phone } = req.body;

  if (!phone) {
    return res.status(400).json({ error: '手机号不能为空' });
  }
  const p = String(phone).trim();
  if (p.length !== 11) return res.status(400).json({ error: '手机号格式不正确' });

  const code = generateVerificationCode();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  db.get(
    'SELECT created_at FROM verification_codes WHERE phone = ? ORDER BY datetime(created_at) DESC LIMIT 1',
    [p],
    async (err, last) => {
      if (err) return res.status(500).json({ error: err.message });
      if (last && last.created_at) {
        const ts = Date.parse(String(last.created_at).replace(' ', 'T'));
        if (Number.isFinite(ts)) {
          const delta = Date.now() - ts;
          if (delta < 60 * 1000) return res.status(429).json({ error: '操作过于频繁，请稍后再试' });
        }
      }

      const sent = await sms.sendVerificationCode(p, code);
      if (!sent.ok) return res.status(500).json({ error: sent.error || '短信发送失败' });

      db.run(
        'INSERT INTO verification_codes (id, phone, code, expires_at) VALUES (?, ?, ?, ?)',
        [generateId(), p, code, expiresAt.toISOString()],
        (err2) => {
          if (err2) return res.status(500).json({ error: err2.message });
          const debugReturn = String(process.env.SMS_DEBUG_RETURN_CODE || '').toLowerCase() === 'true';
          return res.json({ success: true, message: '验证码已发送', ...(debugReturn ? { code } : {}) });
        }
      );
    }
  );
});

router.post('/verify-code', (req, res) => {
  const { phone, code } = req.body;

  if (!phone || !code) {
    return res.status(400).json({ error: '手机号和验证码不能为空' });
  }

  db.get(
    'SELECT * FROM verification_codes WHERE phone = ? AND code = ? ORDER BY datetime(created_at) DESC LIMIT 1',
    [String(phone).trim(), String(code).trim()],
    (err, record) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (!record) {
        return res.status(400).json({ error: '验证码错误' });
      }

      if (new Date(record.expires_at) < new Date()) {
        return res.status(400).json({ error: '验证码已过期' });
      }

      db.run('DELETE FROM verification_codes WHERE id = ?', [record.id], () => {});
      res.json({ success: true, message: '验证码验证成功' });
    }
  );
});

router.post('/register', (req, res) => {
  const { phone, password, invite_code, wechat_qr, alipay_qr, code } = req.body;

  if (!phone) {
    return res.status(400).json({ error: '手机号不能为空' });
  }
  const p = String(phone).trim();
  if (p.length !== 11) return res.status(400).json({ error: '手机号格式不正确' });
  const c = code && String(code).trim() ? String(code).trim() : '';
  if (!c) return res.status(400).json({ error: '验证码不能为空' });
  const pw = password && String(password).trim() ? String(password) : '';
  if (!pw || pw.length < 6) {
    return res.status(400).json({ error: '密码至少6位' });
  }

  const userId = generateId();
  const userInviteCode = generateInviteCode();

  let inviterId = null;

  if (invite_code) {
    db.get('SELECT id, status FROM profiles WHERE invite_code = ?', [invite_code], (err, inviter) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (!inviter) {
        return res.status(400).json({ error: '邀请码无效' });
      }
      if (inviter.status !== 'activated') {
        return res.status(400).json({ error: '上级未激活，无法绑定关系' });
      }

      inviterId = inviter.id;

      createUser();
    });
  } else {
    createUser();
  }

  function createUser() {
    db.get(
      'SELECT * FROM verification_codes WHERE phone = ? AND code = ? ORDER BY datetime(created_at) DESC LIMIT 1',
      [p, c],
      (err0, record) => {
        if (err0) return res.status(500).json({ error: err0.message });
        if (!record) return res.status(400).json({ error: '验证码错误' });
        if (new Date(record.expires_at) < new Date()) return res.status(400).json({ error: '验证码已过期' });

        const stmt = db.prepare(`
          INSERT INTO profiles (id, phone, password, role, status, invite_code, inviter_id, wechat_qr, alipay_qr)
          VALUES (?, ?, ?, 'user', 'unactivated', ?, ?, ?, ?)
        `);

        const wechatQrValue = wechat_qr && String(wechat_qr).trim() ? String(wechat_qr).trim() : null;
        const alipayQrValue = alipay_qr && String(alipay_qr).trim() ? String(alipay_qr).trim() : null;
        const passwordHash = hashPassword(pw);
        stmt.run(userId, p, passwordHash, userInviteCode, inviterId, wechatQrValue, alipayQrValue, function(err) {
          stmt.finalize();
          if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
              return res.status(400).json({ error: '该手机号已注册' });
            }
            return res.status(500).json({ error: err.message });
          }

          db.run('DELETE FROM verification_codes WHERE id = ?', [record.id], () => {});

          if (inviterId) {
            assignToPosition(userId, inviterId);
          }

          res.json({
            success: true,
            user: {
              id: userId,
              phone: p,
              status: 'unactivated',
              invite_code: userInviteCode,
              level: 0,
            }
          });
        });
      }
    );
    return;

  }
});

function assignToPosition(userId, inviterId, originInviterId = inviterId) {
  const nodeSql = `
    SELECT
      p.id,
      p.a_node, pa.id as a_ok,
      p.b_node, pb.id as b_ok,
      p.c_node, pc.id as c_ok
    FROM profiles p
    LEFT JOIN profiles pa ON p.a_node = pa.id
    LEFT JOIN profiles pb ON p.b_node = pb.id
    LEFT JOIN profiles pc ON p.c_node = pc.id
    WHERE p.id = ?
  `;

  db.get(nodeSql, [inviterId], (err, inviter) => {
    if (err || !inviter) return;

    let field = null;
    let position = null;

    const aEmpty = !inviter.a_node || !inviter.a_ok;
    const bEmpty = !inviter.b_node || !inviter.b_ok;
    const cEmpty = !inviter.c_node || !inviter.c_ok;

    if (aEmpty) {
      field = 'a_node';
      position = 'A';
    } else if (bEmpty) {
      field = 'b_node';
      position = 'B';
    } else if (cEmpty) {
      field = 'c_node';
      position = 'C';
    }

    const attach = (parentId, parentField, pos) => {
      db.run(
        `UPDATE profiles
         SET ${parentField} = ?
         WHERE id = ?
           AND (${parentField} IS NULL OR NOT EXISTS (SELECT 1 FROM profiles x WHERE x.id = ${parentField}))`,
        [userId, parentId],
        function(err) {
        if (err) return;
        if (this.changes === 0) return assignToPosition(userId, parentId, originInviterId);
        db.run(
          'UPDATE profiles SET placement_parent_id = ?, placement_position = ? WHERE id = ?',
          [parentId, pos, userId],
          () => {}
        );
        db.run(
          'INSERT INTO placement_logs (id, user_id, inviter_id, placement_parent_id, placement_position) VALUES (?, ?, ?, ?, ?)',
          [generateId(), userId, originInviterId, parentId, pos],
          () => {}
        );
      });
    };

    if (field && position) {
      attach(inviterId, field, position);
      return;
    }

    findNextAvailablePosition(inviterId, (nextParent) => {
      if (!nextParent) return;
      assignToPosition(userId, nextParent.id, originInviterId);
    });
  });
}

function findNextAvailablePosition(startId, callback) {
  const queue = [startId];
  const visited = new Set();

  function bfs() {
    if (queue.length === 0) {
      callback(null);
      return;
    }

    const currentId = queue.shift();
    if (visited.has(currentId)) {
      bfs();
      return;
    }
    visited.add(currentId);

    db.get(
      `
        SELECT
          p.id,
          p.a_node, pa.id as a_ok,
          p.b_node, pb.id as b_ok,
          p.c_node, pc.id as c_ok
        FROM profiles p
        LEFT JOIN profiles pa ON p.a_node = pa.id
        LEFT JOIN profiles pb ON p.b_node = pb.id
        LEFT JOIN profiles pc ON p.c_node = pc.id
        WHERE p.id = ?
      `,
      [currentId],
      (err, node) => {
      if (err || !node) {
        bfs();
        return;
      }

      const aEmpty = !node.a_node || !node.a_ok;
      const bEmpty = !node.b_node || !node.b_ok;
      const cEmpty = !node.c_node || !node.c_ok;

      if (aEmpty || bEmpty || cEmpty) {
        callback({ id: currentId });
        return;
      }

      if (node.a_ok && node.a_node) queue.push(node.a_node);
      if (node.b_ok && node.b_node) queue.push(node.b_node);
      if (node.c_ok && node.c_node) queue.push(node.c_node);
      bfs();
    }
    );
  }

  bfs();
}

router.post('/login', (req, res) => {
  const { phone, password, code, login_type } = req.body;

  if (!phone) {
    return res.status(400).json({ error: '手机号不能为空', error_code: 'PHONE_REQUIRED' });
  }
  const pw = password && String(password).trim() ? String(password) : '';
  const c = code && String(code).trim() ? String(code).trim() : '';
  const loginType = login_type ? String(login_type) : '';

  db.get('SELECT * FROM profiles WHERE phone = ?', [phone], (err, user) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!user) {
      return res.status(404).json({ error: '账号不存在', error_code: 'ACCOUNT_NOT_FOUND' });
    }
    if (user.status === 'frozen') {
      return res.status(403).json({ error: '账号已冻结', error_code: 'ACCOUNT_FROZEN' });
    }

    const storedPw = user.password && String(user.password).trim() ? String(user.password) : '';
    const useCodeLogin = loginType === 'code' || (!!c && !pw);

    if (useCodeLogin) {
      if (!c) return res.status(400).json({ error: '验证码不能为空', error_code: 'CODE_REQUIRED' });
      db.get(
        'SELECT * FROM verification_codes WHERE phone = ? AND code = ? ORDER BY datetime(created_at) DESC LIMIT 1',
        [phone, c],
        (err, vc) => {
          if (err) return res.status(500).json({ error: err.message });
          if (!vc) return res.status(400).json({ error: '验证码错误', error_code: 'CODE_INVALID' });
          const now = new Date();
          const expiresAt = new Date(vc.expires_at);
          if (expiresAt < now) return res.status(400).json({ error: '验证码已过期', error_code: 'CODE_EXPIRED' });
          db.run('DELETE FROM verification_codes WHERE id = ?', [vc.id], () => {});
          return res.json({
            success: true,
            user: {
              id: user.id,
              phone: user.phone,
              role: user.role,
              status: user.status,
              invite_code: user.invite_code,
              points_balance: user.points_balance,
              avatar_url: user.avatar_url || null,
              username: user.username || null,
              level: user.level || 0,
            }
          });
        }
      );
      return;
    }

    if (!storedPw) {
      return res.status(400).json({ error: '该账号未设置密码，请使用验证码登录', error_code: 'PASSWORD_NOT_SET' });
    }

    if (!pw) {
      return res.status(400).json({ error: '密码不能为空', error_code: 'PASSWORD_REQUIRED' });
    }
    if (!verifyPassword(pw, storedPw)) {
      return res.status(401).json({ error: '密码错误', error_code: 'PASSWORD_INCORRECT' });
    }
    if (isLegacyPassword(storedPw)) {
      const next = hashPassword(pw);
      db.run('UPDATE profiles SET password = ? WHERE id = ?', [next, user.id], () => {});
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        phone: user.phone,
        role: user.role,
        status: user.status,
        invite_code: user.invite_code,
        points_balance: user.points_balance,
        avatar_url: user.avatar_url || null,
        username: user.username || null,
        level: user.level || 0,
      }
    });
  });
});

router.post('/admin/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }

  const identifier = String(username).trim();
  db.get('SELECT * FROM profiles WHERE username = ? OR phone = ? LIMIT 1', [identifier, identifier], (err, user) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }

    if (user.role !== 'admin') {
      return res.status(403).json({ error: '您没有管理员权限' });
    }

    if (!user.password || !verifyPassword(String(password), user.password)) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    if (isLegacyPassword(user.password)) {
      const next = hashPassword(String(password));
      db.run('UPDATE profiles SET password = ? WHERE id = ?', [next, user.id], () => {});
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) return res.status(500).json({ error: 'JWT_SECRET 未配置' });
    const token = jwt.sign(
      { sub: user.id, role: user.role },
      secret,
      { expiresIn: process.env.ADMIN_TOKEN_EXPIRES_IN || '7d' }
    );

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        phone: user.phone,
        role: user.role
      }
    });
  });
});

router.get('/banners', (req, res) => {
  db.all('SELECT * FROM banners WHERE is_active = 1 ORDER BY sort_order ASC', (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({
      banners: (rows || []).map((r) => ({
        ...r,
        image_url: resolveOssDisplayUrl(r.image_url),
      })),
    });
  });
});

module.exports = router;
