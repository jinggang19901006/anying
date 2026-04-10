const express = require('express');
const db = require('../config/database');
const crypto = require('crypto');

const router = express.Router();

function generateId() {
  return crypto.randomUUID();
}

router.get('/roots', (req, res) => {
  db.all('SELECT * FROM profiles WHERE inviter_id IS NULL ORDER BY created_at ASC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ roots: rows });
  });
});

router.get('/layer-stats', (req, res) => {
  const rootId = req.query.root_id;
  const maxDepth = Number(req.query.max_depth || 7);
  const statusFilter = req.query.status;

  if (!rootId) return res.status(400).json({ error: 'root_id 不能为空' });

  db.all('SELECT * FROM profiles', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    const map = {};
    for (const u of rows) {
      map[u.id] = u;
    }

    if (!map[rootId]) return res.status(404).json({ error: 'root 不存在' });

    const levels = {};
    const queue = [{ id: rootId, level: 0 }];
    const visited = new Set();

    while (queue.length > 0) {
      const cur = queue.shift();
      if (visited.has(cur.id)) continue;
      visited.add(cur.id);
      if (cur.level > maxDepth) continue;

      const u = map[cur.id];
      if (!u) continue;

      if (!levels[cur.level]) {
        levels[cur.level] = { level: cur.level, total: 0, activated: 0, unactivated: 0, frozen: 0 };
      }

      const stat = levels[cur.level];
      if (!statusFilter || u.status === statusFilter) {
        stat.total += 1;
        if (u.status === 'activated') stat.activated += 1;
        else if (u.status === 'unactivated') stat.unactivated += 1;
        else if (u.status === 'frozen') stat.frozen += 1;
      }

      const nextLevel = cur.level + 1;
      if (nextLevel <= maxDepth) {
        if (u.a_node) queue.push({ id: u.a_node, level: nextLevel });
        if (u.b_node) queue.push({ id: u.b_node, level: nextLevel });
        if (u.c_node) queue.push({ id: u.c_node, level: nextLevel });
      }
    }

    const result = Object.values(levels)
      .sort((a, b) => a.level - b.level)
      .map((s) => ({
        ...s,
        activation_rate: s.total > 0 ? Number(((s.activated / s.total) * 100).toFixed(2)) : 0,
      }));

    res.json({ root_id: rootId, max_depth: maxDepth, status: statusFilter || 'all', levels: result });
  });
});

router.get('/placement-logs', (req, res) => {
  const { user_id } = req.query;
  if (!user_id) return res.status(400).json({ error: 'user_id 不能为空' });
  db.all(
    'SELECT * FROM placement_logs WHERE user_id = ? ORDER BY created_at DESC',
    [user_id],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ logs: rows });
    }
  );
});

router.post('/reassign', (req, res) => {
  const { user_id, inviter_id, placement_parent_id, placement_position, replace_occupied } = req.body || {};

  if (!user_id) return res.status(400).json({ error: 'user_id 不能为空' });

  db.all('SELECT * FROM profiles', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const map = {};
    for (const u of rows) map[u.id] = u;

    const user = map[user_id];
    if (!user) return res.status(404).json({ error: '用户不存在' });

    if (inviter_id !== undefined) {
      const next = inviter_id && String(inviter_id).trim() ? String(inviter_id).trim() : null;
      const cur = user.inviter_id || null;
      if (next !== cur) return res.status(400).json({ error: '推荐关系不可修改' });
    }

    if (placement_parent_id || placement_position) {
      if (!placement_parent_id) return res.status(400).json({ error: 'placement_parent_id 不能为空' });
      if (!placement_position) return res.status(400).json({ error: 'placement_position 不能为空' });
      if (!['A', 'B', 'C'].includes(String(placement_position))) return res.status(400).json({ error: 'placement_position 必须为 A/B/C' });
      if (!map[placement_parent_id]) return res.status(400).json({ error: '放置父节点不存在' });
      if (placement_parent_id === user_id) return res.status(400).json({ error: '放置父节点不能是自己' });

      const isDescendant = (rootId, targetId) => {
        const queue = [rootId];
        const visited = new Set();
        while (queue.length > 0) {
          const cur = queue.shift();
          if (!cur || visited.has(cur)) continue;
          visited.add(cur);
          const n = map[cur];
          if (!n) continue;
          const next = [n.a_node, n.b_node, n.c_node].filter(Boolean);
          for (const c of next) {
            if (c === targetId) return true;
            queue.push(c);
          }
        }
        return false;
      };

      if (isDescendant(user_id, placement_parent_id)) {
        return res.status(400).json({ error: '不能将用户移动到自己的下级节点下' });
      }
    }

    const updates = [];
    const params = [];

    const detachFromOldParent = () =>
      new Promise((resolve) => {
        db.get(
          'SELECT id, a_node, b_node, c_node FROM profiles WHERE a_node = ? OR b_node = ? OR c_node = ? LIMIT 1',
          [user_id, user_id, user_id],
          (err, row) => {
            if (err || !row) return resolve(null);
            let field = null;
            if (row.a_node === user_id) field = 'a_node';
            else if (row.b_node === user_id) field = 'b_node';
            else if (row.c_node === user_id) field = 'c_node';
            if (!field) return resolve(null);
            db.run(`UPDATE profiles SET ${field} = NULL WHERE id = ?`, [row.id], () => resolve({ old_parent_id: row.id, old_field: field }));
          }
        );
      });

    const attachToNewParent = () =>
      new Promise((resolve, reject) => {
        if (!placement_parent_id) return resolve(null);
        const parent = map[placement_parent_id];
        const field = String(placement_position) === 'A' ? 'a_node' : String(placement_position) === 'B' ? 'b_node' : 'c_node';
        const occupiedChildId = parent[field];
        if (occupiedChildId) {
          if (!replace_occupied) return reject(new Error(`目标父节点 ${field} 已被占用`));
          if (occupiedChildId === user_id) return resolve({ new_parent_id: placement_parent_id, new_position: String(placement_position) });
        }

        const doAttach = () => {
          db.run(`UPDATE profiles SET ${field} = ? WHERE id = ?`, [user_id, placement_parent_id], (err) => {
            if (err) return reject(err);
            db.run(
              'UPDATE profiles SET placement_parent_id = ?, placement_position = ? WHERE id = ?',
              [placement_parent_id, String(placement_position), user_id],
              (err) => {
                if (err) return reject(err);
                db.run(
                  'INSERT INTO placement_logs (id, user_id, inviter_id, placement_parent_id, placement_position) VALUES (?, ?, ?, ?, ?)',
                  [generateId(), user_id, user.inviter_id || null, placement_parent_id, String(placement_position)],
                  () => resolve({ new_parent_id: placement_parent_id, new_position: String(placement_position) })
                );
              }
            );
          });
        };

        if (!occupiedChildId) return doAttach();

        db.run(`UPDATE profiles SET ${field} = NULL WHERE id = ?`, [placement_parent_id], (err) => {
          if (err) return reject(err);
          db.run(
            'UPDATE profiles SET placement_parent_id = NULL, placement_position = NULL WHERE id = ?',
            [occupiedChildId],
            (err) => {
              if (err) return reject(err);
              db.run(
                'INSERT INTO placement_logs (id, user_id, inviter_id, placement_parent_id, placement_position) VALUES (?, ?, ?, ?, ?)',
                [generateId(), occupiedChildId, user.inviter_id || null, placement_parent_id, 'REMOVED'],
                () => doAttach()
              );
            }
          );
        });
      });

    Promise.resolve()
      .then(detachFromOldParent)
      .then(() => attachToNewParent())
      .then(() => {
        db.get('SELECT * FROM profiles WHERE id = ?', [user_id], (err, updated) => {
          if (err) return res.status(500).json({ error: err.message });
          res.json({ success: true, user: updated });
        });
      })
      .catch((e) => res.status(400).json({ error: e.message || String(e) }));
  });
});

router.get('/full-tree', (req, res) => {
  const maxDepth = Number(req.query.max_depth || 7);

  db.all('SELECT * FROM profiles', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    const map = {};
    for (const u of rows) map[u.id] = u;

    const roots = rows
      .filter((u) => !u.inviter_id)
      .sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));

    const buildTree = (userId, level = 0, position = null, visited = new Set()) => {
      const user = map[userId];
      if (!user) return null;
      if (visited.has(userId)) return null;
      if (level > maxDepth) return null;
      visited.add(userId);

      const node = {
        ...user,
        level,
        position,
        children: [],
      };

      if (user.a_node) {
        const childA = buildTree(user.a_node, level + 1, 'A', new Set(visited));
        if (childA) node.children.push(childA);
      }
      if (user.b_node) {
        const childB = buildTree(user.b_node, level + 1, 'B', new Set(visited));
        if (childB) node.children.push(childB);
      }
      if (user.c_node) {
        const childC = buildTree(user.c_node, level + 1, 'C', new Set(visited));
        if (childC) node.children.push(childC);
      }

      return node;
    };

    const rootTrees = roots.map((r) => buildTree(r.id, 0, null, new Set())).filter(Boolean);

    res.json({
      tree: {
        id: 'ALL_NETWORK',
        phone: '',
        username: '全网',
        role: 'admin',
        status: 'activated',
        invite_code: '',
        inviter_id: null,
        points_balance: 0,
        children: rootTrees,
        level: 0,
      },
      roots: roots.map((r) => ({ id: r.id, phone: r.phone, username: r.username, created_at: r.created_at })),
      max_depth: maxDepth,
    });
  });
});

module.exports = router;
