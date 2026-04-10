const express = require('express');
const db = require('../config/database');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { uploadDataUrlImage, resolveOssDisplayUrl } = require('../services/oss');
const { hashPassword, verifyPassword } = require('../services/password');

const router = express.Router();

function generateId() {
  return crypto.randomUUID();
}

function generateInviteCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function sanitizeUser(row) {
  if (!row) return row;
  const u = { ...row };
  delete u.password;
  if (u.avatar_url) u.avatar_url = resolveOssDisplayUrl(u.avatar_url);
  if (u.wechat_qr) u.wechat_qr = resolveOssDisplayUrl(u.wechat_qr);
  if (u.alipay_qr) u.alipay_qr = resolveOssDisplayUrl(u.alipay_qr);
  return u;
}

function ensureUploadsDir() {
  const dir = path.join(__dirname, '../../uploads/qr');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function ensureAvatarsDir() {
  const dir = path.join(__dirname, '../../uploads/avatars');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function saveDataUrlImage(dataUrl, prefix) {
  if (typeof dataUrl !== 'string') return null;
  if (!dataUrl.startsWith('data:image/')) return null;
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/);
  if (!m) return null;
  const mime = m[1];
  const base64 = m[2];
  const ext = mime.split('/')[1] || 'png';
  const buf = Buffer.from(base64, 'base64');
  const filename = `${prefix}_${generateId()}.${ext}`;
  const dir = ensureUploadsDir();
  const filePath = path.join(dir, filename);
  fs.writeFileSync(filePath, buf);
  return `/uploads/qr/${filename}`;
}

function saveAvatarDataUrlImage(dataUrl, prefix) {
  if (typeof dataUrl !== 'string') return null;
  if (!dataUrl.startsWith('data:image/')) return null;
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/);
  if (!m) return null;
  const mime = m[1];
  const base64 = m[2];
  const ext = mime.split('/')[1] || 'png';
  const buf = Buffer.from(base64, 'base64');
  const filename = `${prefix}_${generateId()}.${ext}`;
  const dir = ensureAvatarsDir();
  const filePath = path.join(dir, filename);
  fs.writeFileSync(filePath, buf);
  return `/uploads/avatars/${filename}`;
}

router.get('/', (req, res) => {
  db.all(
    `SELECT
      p.*,
      (SELECT COUNT(1) FROM profiles c WHERE c.inviter_id = p.id) as direct_referrals
    FROM profiles p`,
    (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({
      users: (rows || []).map((r) => {
        const u = sanitizeUser(r);
        const direct = Number.isFinite(Number(r.direct_referrals)) ? Number(r.direct_referrals) : 0;
        return {
          ...u,
          direct_referrals: direct,
          upgrade_eligible: direct >= 2,
        };
      }),
    });
  });
});

function assignToPosition(userId, inviterId, originInviterId = inviterId) {
  db.get('SELECT a_node, b_node, c_node FROM profiles WHERE id = ?', [inviterId], (err, inviter) => {
    if (err || !inviter) return;

    let field = null;
    let position = null;

    if (!inviter.a_node) {
      field = 'a_node';
      position = 'A';
    } else if (!inviter.b_node) {
      field = 'b_node';
      position = 'B';
    } else if (!inviter.c_node) {
      field = 'c_node';
      position = 'C';
    }

    const attach = (parentId, parentField, pos) => {
      db.run(`UPDATE profiles SET ${parentField} = ? WHERE id = ?`, [userId, parentId], (err) => {
        if (err) return;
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

    db.get('SELECT a_node, b_node, c_node FROM profiles WHERE id = ?', [currentId], (err, node) => {
      if (err || !node) {
        bfs();
        return;
      }

      if (!node.a_node || !node.b_node || !node.c_node) {
        callback({ id: currentId });
        return;
      }

      if (node.a_node) queue.push(node.a_node);
      if (node.b_node) queue.push(node.b_node);
      if (node.c_node) queue.push(node.c_node);
      bfs();
    });
  }

  bfs();
}

router.post('/', (req, res) => {
  const { phone, username, password, role, status, invite_code } = req.body || {};
  const normalizedPhone = phone && String(phone).trim() ? String(phone).trim() : '';
  const normalizedPassword = password && String(password).trim() ? String(password).trim() : '';
  if (!normalizedPhone) return res.status(400).json({ error: '手机号不能为空' });
  if (!normalizedPassword) return res.status(400).json({ error: '密码不能为空' });

  const userId = generateId();
  const userInviteCode = generateInviteCode();
  const normalizedRole = role === 'admin' ? 'admin' : 'user';
  const normalizedStatus = status === 'activated' || status === 'unactivated' || status === 'frozen' ? status : 'unactivated';
  const normalizedUsername = username && String(username).trim() ? String(username).trim() : null;
  const normalizedInviteCode = invite_code && String(invite_code).trim() ? String(invite_code).trim() : null;

  const create = (inviterId) => {
    const stmt = db.prepare(`
      INSERT INTO profiles (id, phone, username, password, role, status, level, invite_code, inviter_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const lv = normalizedStatus === 'activated' ? 1 : 0;
    stmt.run(
      userId,
      normalizedPhone,
      normalizedUsername,
      hashPassword(normalizedPassword),
      normalizedRole,
      normalizedStatus,
      lv,
      userInviteCode,
      inviterId,
      function(err) {
        stmt.finalize();
        if (err) {
          if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: '该手机号已存在' });
          }
          return res.status(500).json({ error: err.message });
        }

        if (inviterId) assignToPosition(userId, inviterId);

        db.get('SELECT * FROM profiles WHERE id = ?', [userId], (err, row) => {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ success: true, user: sanitizeUser(row) });
        });
      }
    );
  };

  if (!normalizedInviteCode) return create(null);

  db.get('SELECT id, status FROM profiles WHERE invite_code = ?', [normalizedInviteCode], (err, inviter) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!inviter) return res.status(400).json({ error: '邀请码无效' });
    if (inviter.status !== 'activated') return res.status(400).json({ error: '上级未激活，无法绑定关系' });
    create(inviter.id);
  });
});

router.put('/:id/payment-codes', async (req, res) => {
  const { id } = req.params;
  const { wechat_qr, alipay_qr } = req.body || {};

  const updates = [];
  const params = [];

  if (wechat_qr !== undefined) {
    const uploaded = await uploadDataUrlImage(wechat_qr, `payment_codes/wechat_${id}`);
    const saved = uploaded || saveDataUrlImage(wechat_qr, `wechat_${id}`) || wechat_qr || null;
    updates.push('wechat_qr = ?');
    params.push(saved && String(saved).trim() ? String(saved).trim() : null);
  }

  if (alipay_qr !== undefined) {
    const uploaded = await uploadDataUrlImage(alipay_qr, `payment_codes/alipay_${id}`);
    const saved = uploaded || saveDataUrlImage(alipay_qr, `alipay_${id}`) || alipay_qr || null;
    updates.push('alipay_qr = ?');
    params.push(saved && String(saved).trim() ? String(saved).trim() : null);
  }

  if (updates.length === 0) {
    return res.status(400).json({ error: '没有更新内容' });
  }

  params.push(id);
  db.run(`UPDATE profiles SET ${updates.join(', ')} WHERE id = ?`, params, function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    db.get('SELECT * FROM profiles WHERE id = ?', [id], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true, user: sanitizeUser(row) });
    });
  });
});

router.get('/:id', (req, res) => {
  const { id } = req.params;
  db.get(
    `SELECT
      p.*,
      (SELECT COUNT(1) FROM profiles c WHERE c.inviter_id = p.id) as direct_referrals
    FROM profiles p
    WHERE p.id = ?`,
    [id],
    (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const direct = Number.isFinite(Number(row.direct_referrals)) ? Number(row.direct_referrals) : 0;
    res.json({
      user: {
        ...sanitizeUser(row),
        direct_referrals: direct,
        upgrade_eligible: direct >= 2,
      },
    });
  });
});

router.put('/:id/avatar', async (req, res) => {
  const { id } = req.params;
  const { avatar_url } = req.body || {};
  const raw = avatar_url && String(avatar_url).trim() ? String(avatar_url).trim() : '';
  if (!raw) return res.status(400).json({ error: '头像不能为空' });

  try {
    const uploaded = await uploadDataUrlImage(raw, `avatars/${id}`);
    const saved = uploaded || saveAvatarDataUrlImage(raw, `avatar_${id}`) || raw;
    db.run('UPDATE profiles SET avatar_url = ? WHERE id = ?', [saved, id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'User not found' });
      db.get(
        `SELECT
          p.*,
          (SELECT COUNT(1) FROM profiles c WHERE c.inviter_id = p.id) as direct_referrals
        FROM profiles p
        WHERE p.id = ?`,
        [id],
        (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        const direct = row && Number.isFinite(Number(row.direct_referrals)) ? Number(row.direct_referrals) : 0;
        res.json({
          success: true,
          user: {
            ...sanitizeUser(row),
            direct_referrals: direct,
            upgrade_eligible: direct >= 2,
          },
        });
      });
    });
  } catch (e) {
    res.status(500).json({ error: e?.message || String(e) });
  }
});

router.put('/:id/password', (req, res) => {
  const { id } = req.params;
  const { old_password, new_password, code } = req.body || {};
  const oldPw = old_password && String(old_password).trim() ? String(old_password) : '';
  const newPw = new_password && String(new_password).trim() ? String(new_password) : '';
  if (!newPw || newPw.length < 6) return res.status(400).json({ error: '新密码至少6位' });

  db.get('SELECT id, phone, password FROM profiles WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'User not found' });
    const storedPw = row.password && String(row.password).trim() ? String(row.password) : '';
    const c = code && String(code).trim() ? String(code).trim() : '';

    const setPassword = () => {
      const hashed = hashPassword(newPw);
      db.run('UPDATE profiles SET password = ? WHERE id = ?', [hashed, id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
      });
    };

    if (storedPw) {
      if (!oldPw) return res.status(400).json({ error: '旧密码不能为空' });
      if (!verifyPassword(oldPw, storedPw)) return res.status(400).json({ error: '旧密码不正确' });
      return setPassword();
    }

    if (!c) return res.status(400).json({ error: '该账号未设置密码，请使用验证码初始化密码' });
    db.get(
      'SELECT * FROM verification_codes WHERE phone = ? AND code = ? ORDER BY created_at DESC LIMIT 1',
      [row.phone, c],
      (err, vc) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!vc) return res.status(400).json({ error: '验证码错误' });
        const now = new Date();
        const expiresAt = new Date(vc.expires_at);
        if (expiresAt < now) return res.status(400).json({ error: '验证码已过期' });
        setPassword();
      }
    );
  });
});

router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { inviter_id, a_node, b_node, c_node, status, username, level } = req.body || {};
  const normalizedStatus = status === 'active' ? 'activated' : status;

  db.get('SELECT * FROM profiles WHERE id = ?', [id], (err, existing) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!existing) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updates = [];
    const values = [];

    if (inviter_id !== undefined) {
      const nextInviter = inviter_id || null;
      if (nextInviter !== (existing.inviter_id || null)) {
        return res.status(400).json({ error: '推荐关系不可修改' });
      }
    }
    if (a_node !== undefined) {
      updates.push('a_node = ?');
      values.push(a_node || null);
    }
    if (b_node !== undefined) {
      updates.push('b_node = ?');
      values.push(b_node || null);
    }
    if (c_node !== undefined) {
      updates.push('c_node = ?');
      values.push(c_node || null);
    }
    if (normalizedStatus !== undefined) {
      updates.push('status = ?');
      values.push(normalizedStatus);
    }
    if (username !== undefined) {
      updates.push('username = ?');
      values.push(username || null);
    }
    if (level !== undefined) {
      const lv = Number(level);
      if (!Number.isInteger(lv) || lv < 0 || lv > 7) {
        return res.status(400).json({ error: '等级必须为0-7的整数' });
      }
      updates.push('level = ?');
      values.push(lv);
      if (lv > 0 && normalizedStatus === undefined) {
        updates.push('status = ?');
        values.push('activated');
      }
      if (lv === 0 && normalizedStatus === undefined) {
        updates.push('status = ?');
        values.push('unactivated');
      }
    }

    if (level === undefined && normalizedStatus !== undefined) {
      if (normalizedStatus === 'activated' && (!existing.level || Number(existing.level) <= 0)) {
        updates.push('level = ?');
        values.push(1);
      }
      if (normalizedStatus !== 'activated' && existing.level && Number(existing.level) > 0) {
        updates.push('level = ?');
        values.push(0);
      }
    }

    if (updates.length === 0) {
      return res.json({ success: true, user: existing });
    }

    values.push(id);
    const stmt = db.prepare(`UPDATE profiles SET ${updates.join(', ')} WHERE id = ?`);
    stmt.run(values, function(err) {
      stmt.finalize();
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      db.get('SELECT * FROM profiles WHERE id = ?', [id], (err, row) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json({ success: true, user: sanitizeUser(row) });
      });
    });
  });
});

router.get('/:id/tree', (req, res) => {
  const { id } = req.params;
  const maxDepth = Number(req.query.max_depth || 7);

  db.all('SELECT * FROM profiles', (err, allUsers) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }

    const userMap = {};
    allUsers.forEach(user => {
      userMap[user.id] = {
        ...sanitizeUser(user),
        children: []
      };
    });

    function buildTree(userId, level = 0, visited = new Set()) {
      const user = userMap[userId];
      if (!user || level > maxDepth) {
        return null;
      }
      if (visited.has(userId)) return null;
      visited.add(userId);

      const node = {
        ...user,
        level: level,
        children: []
      };

      if (user.a_node && userMap[user.a_node]) {
        const childA = buildTree(user.a_node, level + 1, new Set(visited));
        if (childA) {
          node.children.push({ ...childA, position: 'A' });
        }
      }
      if (user.b_node && userMap[user.b_node]) {
        const childB = buildTree(user.b_node, level + 1, new Set(visited));
        if (childB) {
          node.children.push({ ...childB, position: 'B' });
        }
      }
      if (user.c_node && userMap[user.c_node]) {
        const childC = buildTree(user.c_node, level + 1, new Set(visited));
        if (childC) {
          node.children.push({ ...childC, position: 'C' });
        }
      }

      return node;
    }

    const tree = buildTree(id, 0, new Set());
    res.json({ tree: tree, users: (allUsers || []).map(sanitizeUser) });
  });
});

router.get('/:id/placement-trace', (req, res) => {
  const { id } = req.params;

  const getUser = (userId) =>
    new Promise((resolve, reject) => {
      db.get('SELECT * FROM profiles WHERE id = ?', [userId], (err, row) => {
        if (err) reject(err);
        else resolve(row || null);
      });
    });

  const findParentByScan = (childId) =>
    new Promise((resolve, reject) => {
      db.get(
        'SELECT id, a_node, b_node, c_node FROM profiles WHERE a_node = ? OR b_node = ? OR c_node = ? LIMIT 1',
        [childId, childId, childId],
        (err, row) => {
          if (err) return reject(err);
          if (!row) return resolve(null);
          let pos = null;
          if (row.a_node === childId) pos = 'A';
          else if (row.b_node === childId) pos = 'B';
          else if (row.c_node === childId) pos = 'C';
          resolve({ id: row.id, position: pos });
        }
      );
    });

  (async () => {
    const user = await getUser(id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const trace = [];
    let current = user;
    let guard = 0;

    while (current && guard < 200) {
      guard += 1;
      let parentId = current.placement_parent_id;
      let position = current.placement_position;

      if (!parentId) {
        const scanned = await findParentByScan(current.id);
        if (scanned) {
          parentId = scanned.id;
          position = position || scanned.position;
          db.run(
            'UPDATE profiles SET placement_parent_id = ?, placement_position = ? WHERE id = ?',
            [parentId, position, current.id],
            () => {}
          );
        }
      }

      trace.push({
        id: current.id,
        phone: current.phone,
        username: current.username,
        status: current.status,
        inviter_id: current.inviter_id,
        placement_parent_id: parentId,
        placement_position: position,
        created_at: current.created_at,
      });

      if (!parentId) break;
      current = await getUser(parentId);
    }

    res.json({ trace });
  })().catch((err) => res.status(500).json({ error: err.message }));
});

router.get('/:id/team', (req, res) => {
  const { id } = req.params;
  const maxDepth = Number(req.query.max_depth || 10);

  db.all('SELECT * FROM profiles', (err, allUsers) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }

    const userMap = {};
    allUsers.forEach(user => {
      userMap[user.id] = { ...sanitizeUser(user) };
    });

    function buildTree(userId, level = 0, position = null, visited = new Set()) {
      const user = userMap[userId];
      if (!user || level > maxDepth) return null;
      if (visited.has(userId)) return null;
      visited.add(userId);

      const node = { ...user, level, position, children: [] };

      if (user.a_node && userMap[user.a_node]) {
        const childA = buildTree(user.a_node, level + 1, 'A', new Set(visited));
        if (childA) node.children.push(childA);
      }
      if (user.b_node && userMap[user.b_node]) {
        const childB = buildTree(user.b_node, level + 1, 'B', new Set(visited));
        if (childB) node.children.push(childB);
      }
      if (user.c_node && userMap[user.c_node]) {
        const childC = buildTree(user.c_node, level + 1, 'C', new Set(visited));
        if (childC) node.children.push(childC);
      }

      return node;
    }

    const tree = buildTree(id, 0, null, new Set());
    if (!tree) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const team = [];
    const queue = [...tree.children];
    while (queue.length > 0) {
      const cur = queue.shift();
      team.push(cur);
      if (cur.children && cur.children.length > 0) {
        queue.push(...cur.children);
      }
    }

    const directCount = tree.children.length;
    const totalCount = team.length;
    const teamCount = team.filter((n) => (n.level ?? 0) <= 7).length;
    const publicCount = totalCount - teamCount;

    const flatTeam = team.map(n => {
      const { children, ...rest } = n;
      return rest;
    });

    res.json({
      team: flatTeam,
      directCount,
      totalCount,
      teamCount,
      publicCount,
      maxDepth,
    });
  });
});

router.get('/:id/level-upgrades', (req, res) => {
  const { id } = req.params;
  const query = `
    SELECT
      l.*,
      o.order_no as order_no,
      p.name as product_name,
      payee.phone as payee_phone,
      payee.username as payee_username
    FROM level_upgrade_logs l
    LEFT JOIN orders o ON l.order_id = o.id
    LEFT JOIN products p ON o.product_id = p.id
    LEFT JOIN profiles payee ON l.payee_user_id = payee.id
    WHERE l.user_id = ?
    ORDER BY l.created_at DESC
  `;
  db.all(query, [id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ logs: rows || [] });
  });
});

module.exports = router;
