const express = require('express');
const crypto = require('crypto');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const db = require('./config/database');
const { initTestData } = require('./config/initTestData');
const { ensureAdmin } = require('./config/ensureAdmin');
const logger = require('./utils/logger');
const productsRouter = require('./routes/products');
const usersRouter = require('./routes/users');
const authRouter = require('./routes/auth');
const ordersRouter = require('./routes/orders');
const pointsRouter = require('./routes/points');
const posterTemplatesRouter = require('./routes/posterTemplates');
const networkRouter = require('./routes/network');
const systemRouter = require('./routes/system');
const filesRouter = require('./routes/files');
const bannersRouter = require('./routes/banners');
const adminUsersRouter = require('./routes/adminUsers');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: process.env.JSON_LIMIT || '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use((req, res, next) => {
  const requestId = req.headers['x-request-id'] ? String(req.headers['x-request-id']) : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('x-request-id', requestId);
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const end = process.hrtime.bigint();
    const durationMs = Number(end - start) / 1e6;
    const url = req.originalUrl ? String(req.originalUrl).split('?')[0] : '';
    logger.info({
      event: 'http',
      request_id: requestId,
      method: req.method,
      path: url,
      status: res.statusCode,
      duration_ms: Number(durationMs.toFixed(2)),
    });
  });
  next();
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

app.get('/api/test/init-data', (req, res) => {
  try {
    initTestData();
    res.json({ status: 'ok', message: 'Test data initialization started' });
  } catch (error) {
    res.status(500).json({ status: 'error', message: String(error) });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/products', productsRouter);
app.use('/api/users', usersRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/points', pointsRouter);
app.use('/api/poster-templates', posterTemplatesRouter);
app.use('/api/network', networkRouter);
app.use('/api/system', systemRouter);
app.use('/api/files', filesRouter);
app.use('/api/banners', bannersRouter);
app.use('/api/admin', adminUsersRouter);

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: '上传内容过大，请压缩图片后重试' });
  }
  if (err) {
    logger.error({
      event: 'error',
      request_id: req.requestId,
      message: err.message || String(err),
      stack: err.stack,
    });
  }
  return next(err);
});

app.get('/api/statistics/overview', (req, res) => {
  const q = (sql, params = []) =>
    new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row || {});
      });
    });

  Promise.all([
    q('SELECT COUNT(*) as total FROM profiles'),
    q("SELECT COUNT(*) as activated FROM profiles WHERE status = 'activated'"),
    q("SELECT COUNT(*) as unactivated FROM profiles WHERE status = 'unactivated'"),
    q("SELECT COUNT(*) as frozen FROM profiles WHERE status = 'frozen'"),

    q('SELECT COUNT(*) as total, COALESCE(SUM(COALESCE(merchant_amount, amount)), 0) as amount_sum FROM orders'),
    q("SELECT COUNT(*) as pending FROM orders WHERE status = 'pending'"),
    q("SELECT COUNT(*) as paid FROM orders WHERE status = 'paid'"),
    q("SELECT COUNT(*) as shipped FROM orders WHERE status = 'shipped'"),
    q("SELECT COUNT(*) as completed FROM orders WHERE status = 'completed'"),
    q("SELECT COUNT(*) as cancelled FROM orders WHERE status = 'cancelled'"),

    q('SELECT COALESCE(SUM(amount), 0) as points_issued FROM point_records'),
    q('SELECT COALESCE(SUM(points_balance), 0) as points_balance_sum FROM profiles'),

    q('SELECT COUNT(*) as total, COALESCE(SUM(amount), 0) as amount_sum FROM withdrawals'),
    q("SELECT COUNT(*) as pending FROM withdrawals WHERE status = 'pending'"),
    q("SELECT COUNT(*) as approved FROM withdrawals WHERE status = 'approved'"),
    q("SELECT COUNT(*) as rejected FROM withdrawals WHERE status = 'rejected'"),
    q("SELECT COALESCE(SUM(amount), 0) as approved_amount_sum FROM withdrawals WHERE status = 'approved'"),

    q('SELECT COUNT(*) as total, SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active FROM products'),
  ])
    .then(
      ([
        usersTotal,
        usersActivated,
        usersUnactivated,
        usersFrozen,
        ordersTotal,
        ordersPending,
        ordersPaid,
        ordersShipped,
        ordersCompleted,
        ordersCancelled,
        pointsIssued,
        pointsBalanceSum,
        withdrawalsTotal,
        withdrawalsPending,
        withdrawalsApproved,
        withdrawalsRejected,
        withdrawalsApprovedAmount,
        productsTotal,
      ]) => {
        const totalUsers = Number(usersTotal.total || 0);
        const activatedUsers = Number(usersActivated.activated || 0);
        const activationRate = totalUsers > 0 ? (activatedUsers / totalUsers) * 100 : 0;

        const totalWithdrawals = Number(withdrawalsTotal.total || 0);
        const approvedWithdrawals = Number(withdrawalsApproved.approved || 0);
        const approveRate = totalWithdrawals > 0 ? (approvedWithdrawals / totalWithdrawals) * 100 : 0;

        res.json({
          users: {
            total: totalUsers,
            activated: activatedUsers,
            unactivated: Number(usersUnactivated.unactivated || 0),
            frozen: Number(usersFrozen.frozen || 0),
            activation_rate: Number(activationRate.toFixed(2)),
          },
          orders: {
            total: Number(ordersTotal.total || 0),
            amount_sum: Number(ordersTotal.amount_sum || 0),
            pending: Number(ordersPending.pending || 0),
            paid: Number(ordersPaid.paid || 0),
            shipped: Number(ordersShipped.shipped || 0),
            completed: Number(ordersCompleted.completed || 0),
            cancelled: Number(ordersCancelled.cancelled || 0),
          },
          points: {
            issued_sum: Number(pointsIssued.points_issued || 0),
            balance_sum: Number(pointsBalanceSum.points_balance_sum || 0),
          },
          withdrawals: {
            total: totalWithdrawals,
            amount_sum: Number(withdrawalsTotal.amount_sum || 0),
            pending: Number(withdrawalsPending.pending || 0),
            approved: approvedWithdrawals,
            rejected: Number(withdrawalsRejected.rejected || 0),
            approved_amount_sum: Number(withdrawalsApprovedAmount.approved_amount_sum || 0),
            approve_rate: Number(approveRate.toFixed(2)),
          },
          products: {
            total: Number(productsTotal.total || 0),
            active: Number(productsTotal.active || 0),
          },
        });
      }
    )
    .catch((err) => res.status(500).json({ error: err.message }));
});

app.get('/api/statistics/sales', (req, res) => {
  const { start, end } = req.query;

  const where = [];
  const params = [];

  where.push("o.status IN ('paid','shipped','completed')");

  if (start) {
    where.push('o.created_at >= ?');
    params.push(String(start));
  }
  if (end) {
    where.push('o.created_at <= ?');
    params.push(String(end));
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const byTypeSql = `
    SELECT
      p.type as product_type,
      COUNT(*) as order_count,
      COALESCE(SUM(COALESCE(o.merchant_amount, o.amount)), 0) as amount_sum
    FROM orders o
    LEFT JOIN products p ON o.product_id = p.id
    ${whereSql}
    GROUP BY p.type
    ORDER BY amount_sum DESC
  `;

  const byProductSql = `
    SELECT
      p.id as product_id,
      p.name as product_name,
      p.type as product_type,
      COUNT(*) as order_count,
      COALESCE(SUM(COALESCE(o.merchant_amount, o.amount)), 0) as amount_sum
    FROM orders o
    LEFT JOIN products p ON o.product_id = p.id
    ${whereSql}
    GROUP BY p.id
    ORDER BY amount_sum DESC
  `;

  db.all(byTypeSql, params, (err, byType) => {
    if (err) return res.status(500).json({ error: err.message });
    db.all(byProductSql, params, (err, byProduct) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ by_type: byType, by_product: byProduct });
    });
  });
});

app.get('/api/statistics/order-trend', (req, res) => {
  const days = Math.max(1, Math.min(Number(req.query.days || 14), 90));
  const now = new Date();
  const dates = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${dd}`);
  }
  const startDate = `${dates[0]} 00:00:00`;
  const sql = `
    SELECT date(created_at) as day,
           COUNT(1) as order_count,
           COALESCE(SUM(COALESCE(merchant_amount, amount)), 0) as amount_sum
    FROM orders
    WHERE created_at >= ?
    GROUP BY date(created_at)
  `;
  db.all(sql, [startDate], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const map = {};
    (rows || []).forEach((r) => {
      map[r.day] = { count: Number(r.order_count || 0), amount: Number(r.amount_sum || 0) };
    });
    const counts = dates.map((d) => (map[d] ? map[d].count : 0));
    const amounts = dates.map((d) => (map[d] ? map[d].amount : 0));
    res.json({ days: dates, counts, amounts });
  });
});

app.get('/api/statistics/user-trend', (req, res) => {
  const days = Math.max(1, Math.min(Number(req.query.days || 14), 90));
  const now = new Date();
  const dates = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${dd}`);
  }
  const startDate = `${dates[0]} 00:00:00`;
  const sql = `
    SELECT date(created_at) as day,
           COUNT(1) as user_count
    FROM profiles
    WHERE created_at >= ?
    GROUP BY date(created_at)
  `;
  db.all(sql, [startDate], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const map = {};
    (rows || []).forEach((r) => {
      map[r.day] = Number(r.user_count || 0);
    });
    const counts = dates.map((d) => (map[d] ? map[d] : 0));
    res.json({ days: dates, counts });
  });
});

app.get('/api/statistics/receipts', (req, res) => {
  const { start, end, product_id, user_id, product_type, status } = req.query;

  const where = [];
  const params = [];

  if (status) {
    where.push('o.status = ?');
    params.push(String(status));
  } else {
    where.push("o.status IN ('paid','shipped','completed')");
  }

  if (start) {
    where.push('o.created_at >= ?');
    params.push(String(start));
  }
  if (end) {
    where.push('o.created_at <= ?');
    params.push(String(end));
  }
  if (product_id) {
    where.push('o.product_id = ?');
    params.push(String(product_id));
  }
  if (user_id) {
    where.push('o.user_id = ?');
    params.push(String(user_id));
  }
  if (product_type) {
    where.push('p.type = ?');
    params.push(String(product_type));
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const sql = `
    SELECT
      o.id,
      o.order_no,
      o.user_id,
      u.phone as user_phone,
      u.username as user_username,
      o.product_id,
      p.name as product_name,
      p.type as product_type,
      o.amount,
      o.merchant_amount,
      o.superior_amount,
      o.status,
      o.created_at
    FROM orders o
    LEFT JOIN profiles u ON o.user_id = u.id
    LEFT JOIN products p ON o.product_id = p.id
    ${whereSql}
    ORDER BY o.created_at DESC
    LIMIT 1000
  `;

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ receipts: rows });
  });
});

if (process.env.AUTO_INIT_TEST_DATA === 'true') {
  setTimeout(() => {
    initTestData();
  }, 1000);
}

setTimeout(() => {
  ensureAdmin();
}, 500);

app.listen(PORT, '0.0.0.0', () => {
  logger.info({ event: 'startup', port: Number(PORT) });
});
