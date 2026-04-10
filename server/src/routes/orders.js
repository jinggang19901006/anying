const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const db = require('../config/database');
const { uploadDataUrlImage } = require('../services/oss');

const router = express.Router();

function generateId() {
  return crypto.randomUUID();
}

function generateOrderNo() {
  return 'ORD' + Date.now().toString() + Math.random().toString(36).substring(2, 6).toUpperCase();
}

function maskPhone(phone) {
  const s = phone ? String(phone) : '';
  if (s.length < 7) return s;
  return `${s.slice(0, 3)}****${s.slice(-4)}`;
}

function ensureUploadsDir() {
  const dir = path.join(__dirname, '../../uploads');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function saveDataUrlImage(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  if (!dataUrl.startsWith('data:image/')) return null;
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/);
  if (!m) return null;
  const mime = m[1];
  const base64 = m[2];
  const ext = mime.split('/')[1] || 'png';
  const buf = Buffer.from(base64, 'base64');
  const filename = `${generateId()}.${ext}`;
  const dir = ensureUploadsDir();
  const filePath = path.join(dir, filename);
  fs.writeFileSync(filePath, buf);
  return `/uploads/${filename}`;
}

function mapOrderRow(row) {
  return {
    id: row.id,
    order_no: row.order_no,
    user_id: row.user_id,
    product_id: row.product_id,
    amount: row.amount,
    status: row.status,
    transfer_proof: row.transfer_proof,
    reject_reason: row.reject_reason,
    merchant_amount: row.merchant_amount,
    superior_amount: row.superior_amount,
    rebate_points: row.rebate_points,
    payee_user_id: row.payee_user_id,
    payee_type: row.payee_type,
    from_level: row.from_level,
    to_level: row.to_level,
    tracking_info: row.tracking_info,
    created_at: row.created_at,
    user: row.user_id ? {
      id: row.user_id,
      phone: row.user_phone,
      username: row.user_username,
      status: row.user_status,
    } : undefined,
    product: row.product_id ? {
      id: row.product_id,
      name: row.product_name,
      type: row.product_type,
      total_amount: row.product_total_amount,
      split_mode: row.product_split_mode,
      merchant_amount: row.product_merchant_amount,
      superior_amount: row.product_superior_amount,
      merchant_ratio: row.product_merchant_ratio,
      superior_ratio: row.product_superior_ratio,
      rebate_ratio: row.product_rebate_ratio,
      merchant_qr: row.product_merchant_qr,
      is_active: row.product_is_active,
    } : undefined,
  };
}

function dbGet(query, params) {
  return new Promise((resolve, reject) => {
    db.get(query, params || [], (err, row) => {
      if (err) return reject(err);
      resolve(row || null);
    });
  });
}

function dbRun(query, params) {
  return new Promise((resolve, reject) => {
    db.run(query, params || [], function(err) {
      if (err) return reject(err);
      resolve({ changes: this.changes, lastID: this.lastID });
    });
  });
}

async function getDirectReferralsCount(userId) {
  const row = await dbGet('SELECT COUNT(1) as c FROM profiles WHERE inviter_id = ?', [userId]);
  return row && Number.isFinite(Number(row.c)) ? Number(row.c) : 0;
}

async function findParentByScan(childId) {
  const row = await dbGet(
    'SELECT id, a_node, b_node, c_node FROM profiles WHERE a_node = ? OR b_node = ? OR c_node = ? LIMIT 1',
    [childId, childId, childId]
  );
  if (!row) return null;
  let pos = null;
  if (row.a_node === childId) pos = 'A';
  else if (row.b_node === childId) pos = 'B';
  else if (row.c_node === childId) pos = 'C';
  return { id: row.id, position: pos };
}

async function getPlacementParentId(userRow) {
  if (userRow.placement_parent_id) return userRow.placement_parent_id;
  const scanned = await findParentByScan(userRow.id);
  if (!scanned) return null;
  await dbRun(
    'UPDATE profiles SET placement_parent_id = ?, placement_position = ? WHERE id = ?',
    [scanned.id, scanned.position, userRow.id]
  );
  return scanned.id;
}

async function getSystemSetting(id) {
  const row = await dbGet('SELECT value FROM system_settings WHERE id = ?', [id]);
  return row ? row.value : null;
}

async function resolvePayeeForUpgrade(userId, targetLevel) {
  let currentId = userId;
  let guard = 0;

  while (guard < 200) {
    guard += 1;
    const user = await dbGet('SELECT id, placement_parent_id FROM profiles WHERE id = ?', [currentId]);
    if (!user) return null;
    const parentId = await getPlacementParentId(user);
    if (!parentId) return null;

    const parent = await dbGet('SELECT id, level, wechat_qr, alipay_qr, placement_parent_id FROM profiles WHERE id = ?', [parentId]);
    if (!parent) return null;

    const lv = Number.isFinite(Number(parent.level)) ? Number(parent.level) : 0;
    const hasQr = !!((parent.wechat_qr && String(parent.wechat_qr).trim()) || (parent.alipay_qr && String(parent.alipay_qr).trim()));
    if (lv >= targetLevel && hasQr) return { id: parent.id, type: 'level_match' };
    currentId = parent.id;
  }

  return null;
}

router.post('/', async (req, res) => {
  try {
    const { user_id, product_id } = req.body || {};

    if (!user_id || !product_id) {
      return res.status(400).json({ error: '用户ID和商品ID不能为空' });
    }

    const userRow = await dbGet('SELECT id, status, inviter_id, level, placement_parent_id FROM profiles WHERE id = ?', [user_id]);
    if (!userRow) return res.status(404).json({ error: '用户不存在' });
    if (userRow.status === 'frozen') return res.status(403).json({ error: '账号已冻结，无法下单' });

    const product = await dbGet('SELECT * FROM products WHERE id = ?', [product_id]);
    if (!product) return res.status(404).json({ error: '商品不存在' });

    const stockNum = product.stock === undefined || product.stock === null ? null : Number(product.stock);
    if (stockNum !== null && Number.isFinite(stockNum) && stockNum <= 0) {
      return res.status(400).json({ error: '库存不足' });
    }

    if (product.type === 'activation') {
      const existing = await dbGet(
        `SELECT id FROM orders
         WHERE user_id = ? AND product_id = ? AND status != 'completed'
         ORDER BY datetime(created_at) DESC
         LIMIT 1`,
        [user_id, product_id]
      );
      if (existing && existing.id) {
        const row = await dbGet(
          `
            SELECT
              o.*,
              u.phone as user_phone,
              u.username as user_username,
              u.status as user_status,
              p.id as product_id,
              p.name as product_name,
              p.type as product_type,
              p.total_amount as product_total_amount,
              p.split_mode as product_split_mode,
              p.merchant_amount as product_merchant_amount,
              p.superior_amount as product_superior_amount,
              p.merchant_ratio as product_merchant_ratio,
              p.superior_ratio as product_superior_ratio,
              p.rebate_ratio as product_rebate_ratio,
              p.merchant_qr as product_merchant_qr,
              p.is_active as product_is_active
            FROM orders o
            LEFT JOIN profiles u ON o.user_id = u.id
            LEFT JOIN products p ON o.product_id = p.id
            WHERE o.id = ?
          `,
          [existing.id]
        );
        if (row) {
          const order = mapOrderRow(row);
          const setting = await dbGet('SELECT value FROM system_settings WHERE id = ?', ['merchant_qr']);
          const systemMerchantQr = setting ? setting.value : null;
          const merchantQr = systemMerchantQr || row.product_merchant_qr || null;
          if (!order.payee_user_id) {
            order.payment = { merchant_qr: merchantQr };
          } else {
            const payee = await dbGet('SELECT id, phone, username, level, wechat_qr, alipay_qr FROM profiles WHERE id = ?', [order.payee_user_id]);
            order.payment = {
              merchant_qr: merchantQr,
              payee_user_id: order.payee_user_id,
              payee_type: order.payee_type,
              payee_name: payee ? (payee.username || payee.phone) : null,
              payee_wechat_qr: payee ? payee.wechat_qr : null,
              payee_alipay_qr: payee ? payee.alipay_qr : null,
              superior_wechat_qr: payee ? payee.wechat_qr : null,
              superior_alipay_qr: payee ? payee.alipay_qr : null,
              payee_user: payee ? { id: payee.id, username: payee.username, phone: maskPhone(payee.phone), level: payee.level } : null,
            };
          }
          return res.json({ success: true, reused: true, order });
        }
      }
    }

    const orderId = generateId();
    const orderNo = generateOrderNo();
    let merchantAmount = product.total_amount;
    let superiorAmount = null;
    let rebatePoints = null;

    if (product.type === 'activation') {
      if (product.split_mode === 'fixed') {
        merchantAmount = product.merchant_amount;
        superiorAmount = product.superior_amount;
      } else if (product.split_mode === 'ratio') {
        merchantAmount = product.total_amount * (product.merchant_ratio / 100);
        superiorAmount = product.total_amount * (product.superior_ratio / 100);
      }
    } else {
      const ratio = Number(product.rebate_ratio);
      if (Number.isFinite(ratio) && ratio > 0) {
        rebatePoints = product.total_amount * (ratio / 100);
      } else {
        rebatePoints = null;
      }
    }

    const systemMerchantQr = await getSystemSetting('merchant_qr');
    const merchantQr = systemMerchantQr || product.merchant_qr || null;
    if (!merchantQr) return res.status(400).json({ error: '商家收款码未配置，请联系管理员设置' });

    let payeeUserId = null;
    let payeeType = null;
    let fromLevel = null;
    let toLevel = null;

    if (product.type === 'activation') {
      const currentLevel = Number.isFinite(Number(userRow.level)) ? Number(userRow.level) : 0;
      if (userRow.status !== 'activated') {
        fromLevel = currentLevel;
        toLevel = 1;
        if (userRow.inviter_id) {
          payeeUserId = userRow.inviter_id;
          payeeType = 'inviter';
        } else {
          const def = await getSystemSetting('default_reward_user_id');
          if (!def) return res.status(400).json({ error: '系统默认收款人未配置' });
          payeeUserId = def;
          payeeType = 'default';
        }
      } else {
        const direct = await getDirectReferralsCount(userRow.id);
        if (direct < 2) return res.status(400).json({ error: '直推不足2人，暂无升级资格' });
        const normalizedLevel = currentLevel > 0 ? currentLevel : 1;
        if (normalizedLevel >= 7) return res.status(400).json({ error: '已达最高等级V7' });
        fromLevel = normalizedLevel;
        toLevel = normalizedLevel + 1;

        const matched = await resolvePayeeForUpgrade(userRow.id, toLevel);
        if (matched) {
          payeeUserId = matched.id;
          payeeType = matched.type;
        } else {
          const def = await getSystemSetting('default_reward_user_id');
          if (!def) return res.status(400).json({ error: '系统默认收款人未配置' });
          payeeUserId = def;
          payeeType = 'default';
        }
      }
    }

    if (payeeType === 'default' && payeeUserId) {
      const payee = await dbGet('SELECT wechat_qr, alipay_qr FROM profiles WHERE id = ?', [payeeUserId]);
      const hasQr = !!((payee && payee.wechat_qr && String(payee.wechat_qr).trim()) || (payee && payee.alipay_qr && String(payee.alipay_qr).trim()));
      if (!hasQr) return res.status(400).json({ error: '系统默认收款人未上传收款码' });
    }

    await dbRun(
      `INSERT INTO orders (id, order_no, user_id, product_id, amount, merchant_amount, superior_amount, rebate_points, payee_user_id, payee_type, from_level, to_level, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [orderId, orderNo, user_id, product_id, product.total_amount, merchantAmount, superiorAmount, rebatePoints, payeeUserId, payeeType, fromLevel, toLevel]
    );

    let payment = { merchant_qr: merchantQr };
    if (product.type === 'activation' && payeeUserId) {
      const payee = await dbGet('SELECT id, phone, username, level, wechat_qr, alipay_qr FROM profiles WHERE id = ?', [payeeUserId]);
      payment = {
        merchant_qr: merchantQr,
        payee_user_id: payeeUserId,
        payee_type: payeeType,
        payee_name: payee ? (payee.username || payee.phone) : null,
        payee_wechat_qr: payee ? payee.wechat_qr : null,
        payee_alipay_qr: payee ? payee.alipay_qr : null,
        superior_wechat_qr: payee ? payee.wechat_qr : null,
        superior_alipay_qr: payee ? payee.alipay_qr : null,
        payee_user: payee ? { id: payee.id, username: payee.username, phone: maskPhone(payee.phone), level: payee.level } : null,
      };
    }

    return res.json({
      success: true,
      reused: false,
      order: {
        id: orderId,
        order_no: orderNo,
        user_id,
        product_id,
        amount: product.total_amount,
        status: 'pending',
        merchant_amount: merchantAmount,
        superior_amount: superiorAmount,
        rebate_points: rebatePoints,
        payee_user_id: payeeUserId,
        payee_type: payeeType,
        from_level: fromLevel,
        to_level: toLevel,
        product,
        payment,
      },
    });
  } catch (e) {
    return res.status(500).json({ error: e?.message || String(e) });
  }
});

router.get('/', (req, res) => {
  const { user_id, status, product_type } = req.query;

  const params = [];
  const where = [];

  let query = `
    SELECT
      o.*,
      u.phone as user_phone,
      u.username as user_username,
      u.status as user_status,
      p.id as product_id,
      p.name as product_name,
      p.type as product_type,
      p.total_amount as product_total_amount,
      p.split_mode as product_split_mode,
      p.merchant_amount as product_merchant_amount,
      p.superior_amount as product_superior_amount,
      p.merchant_ratio as product_merchant_ratio,
      p.superior_ratio as product_superior_ratio,
      p.rebate_ratio as product_rebate_ratio,
      p.merchant_qr as product_merchant_qr,
      p.is_active as product_is_active
    FROM orders o
    LEFT JOIN profiles u ON o.user_id = u.id
    LEFT JOIN products p ON o.product_id = p.id
  `;

  if (user_id) {
    where.push('o.user_id = ?');
    params.push(user_id);
  }
  if (status) {
    where.push('o.status = ?');
    params.push(status);
  }
  if (product_type) {
    where.push('p.type = ?');
    params.push(product_type);
  }

  if (where.length > 0) {
    query += ` WHERE ${where.join(' AND ')}`;
  }

  query += ' ORDER BY o.created_at DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ orders: rows.map(mapOrderRow) });
  });
});

router.get('/:id', (req, res) => {
  const { id } = req.params;

  const query = `
    SELECT
      o.*,
      u.phone as user_phone,
      u.username as user_username,
      u.status as user_status,
      u.inviter_id as user_inviter_id,
      p.id as product_id,
      p.name as product_name,
      p.type as product_type,
      p.total_amount as product_total_amount,
      p.split_mode as product_split_mode,
      p.merchant_amount as product_merchant_amount,
      p.superior_amount as product_superior_amount,
      p.merchant_ratio as product_merchant_ratio,
      p.superior_ratio as product_superior_ratio,
      p.rebate_ratio as product_rebate_ratio,
      p.merchant_qr as product_merchant_qr,
      p.is_active as product_is_active
    FROM orders o
    LEFT JOIN profiles u ON o.user_id = u.id
    LEFT JOIN products p ON o.product_id = p.id
    WHERE o.id = ?
  `;
  db.get(query, [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!row) {
      return res.status(404).json({ error: '订单不存在' });
    }
    const order = mapOrderRow(row);
    db.get('SELECT value FROM system_settings WHERE id = ?', ['merchant_qr'], (err, setting) => {
      const systemMerchantQr = setting ? setting.value : null;
      const merchantQr = systemMerchantQr || row.product_merchant_qr || null;
      if (!order.payee_user_id) {
        order.payment = { merchant_qr: merchantQr };
        return res.json({ order });
      }
      db.get('SELECT id, phone, username, level, wechat_qr, alipay_qr FROM profiles WHERE id = ?', [order.payee_user_id], (err, payee) => {
        order.payment = {
          merchant_qr: merchantQr,
          payee_user_id: order.payee_user_id,
          payee_type: order.payee_type,
          payee_name: payee ? (payee.username || payee.phone) : null,
          payee_wechat_qr: payee ? payee.wechat_qr : null,
          payee_alipay_qr: payee ? payee.alipay_qr : null,
          superior_wechat_qr: payee ? payee.wechat_qr : null,
          superior_alipay_qr: payee ? payee.alipay_qr : null,
          payee_user: payee ? { id: payee.id, username: payee.username, phone: maskPhone(payee.phone), level: payee.level } : null,
        };
        res.json({ order });
      });
    });
  });
});

router.put('/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status, transfer_proof, tracking_info, reject_reason } = req.body;

  let savedTransferProof = null;
  if (transfer_proof) {
    const uploaded = await uploadDataUrlImage(transfer_proof, 'orders/transfer_proof');
    savedTransferProof = uploaded || saveDataUrlImage(transfer_proof) || transfer_proof;
  }

  if (status === 'cancelled') {
    if (!reject_reason) {
      return res.status(400).json({ error: '驳回原因不能为空' });
    }
  }
  if (status === 'shipped') {
    if (!tracking_info) {
      return res.status(400).json({ error: '发货必须填写物流信息' });
    }
  }

  const proceed = () => {
    const updates = [];
    const params = [];

    if (status) {
      updates.push('status = ?');
      params.push(status);
    }
    if (savedTransferProof) {
      updates.push('transfer_proof = ?');
      params.push(savedTransferProof);
    }
    if (tracking_info) {
      updates.push('tracking_info = ?');
      params.push(tracking_info);
    }
    if (reject_reason) {
      updates.push('reject_reason = ?');
      params.push(reject_reason);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: '没有更新内容' });
    }

    params.push(id);

    const query = `UPDATE orders SET ${updates.join(', ')} WHERE id = ?`;

    db.run(query, params, function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (status === 'completed') {
        handleOrderCompleted(id);
      }

      res.json({ success: true });
    });
  };

  if (status === 'paid' && !savedTransferProof) {
    db.get('SELECT transfer_proof FROM orders WHERE id = ?', [id], (err, row) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!row) return res.status(404).json({ error: '订单不存在' });
      if (!row.transfer_proof) return res.status(400).json({ error: '审核通过前必须上传转账截图' });
      proceed();
    });
    return;
  }

  proceed();
});

router.delete('/:id', (req, res) => {
  const { id } = req.params;
  db.get('SELECT id FROM orders WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: '订单不存在' });

    db.serialize(() => {
      db.run('DELETE FROM point_records WHERE order_id = ?', [id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
      });
      db.run('DELETE FROM orders WHERE id = ?', [id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
      });
    });
  });
});

async function handleOrderCompleted(orderId) {
  try {
    const mark = await dbRun(
      'UPDATE orders SET completed_processed = 1 WHERE id = ? AND (completed_processed IS NULL OR completed_processed = 0)',
      [orderId]
    );
    if (!mark || !mark.changes) return;

    const order = await dbGet('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) return;
    const product = await dbGet('SELECT * FROM products WHERE id = ?', [order.product_id]);
    if (!product) return;

    await dbRun(
      `
        UPDATE products
        SET sold_count = COALESCE(sold_count, 0) + 1,
            stock = CASE
              WHEN stock IS NULL THEN NULL
              WHEN stock > 0 THEN stock - 1
              ELSE 0
            END
        WHERE id = ?
      `,
      [order.product_id]
    );

    if (product.type === 'activation') {
      const user = await dbGet('SELECT id, status, level FROM profiles WHERE id = ?', [order.user_id]);
      if (!user) return;
      const currentLevel = Number.isFinite(Number(user.level)) ? Number(user.level) : 0;

      if (user.status !== 'activated') {
        await dbRun('UPDATE profiles SET status = ?, level = ? WHERE id = ?', ['activated', 1, order.user_id]);
        return;
      }

      const fromLv = Number.isFinite(Number(order.from_level)) ? Number(order.from_level) : 0;
      const toLv = Number.isFinite(Number(order.to_level)) ? Number(order.to_level) : 0;
      if (toLv > fromLv && toLv > currentLevel && toLv <= 7) {
        await dbRun('UPDATE profiles SET level = ? WHERE id = ?', [toLv, order.user_id]);
        await dbRun(
          'INSERT INTO level_upgrade_logs (id, user_id, order_id, from_level, to_level, payee_user_id, payee_type) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [generateId(), order.user_id, orderId, fromLv, toLv, order.payee_user_id || null, order.payee_type || null]
        );
      }
      return;
    }

    if (product.type === 'general' && order.rebate_points) {
      const user = await dbGet('SELECT inviter_id FROM profiles WHERE id = ?', [order.user_id]);
      if (!user || !user.inviter_id) return;

      await dbRun('UPDATE profiles SET points_balance = points_balance + ? WHERE id = ?', [order.rebate_points, user.inviter_id]);
      await dbRun(
        'INSERT INTO point_records (id, user_id, amount, type, order_id) VALUES (?, ?, ?, ?, ?)',
        [generateId(), user.inviter_id, order.rebate_points, 'rebate', orderId]
      );
    }
  } catch (_) {}
}

module.exports = router;
