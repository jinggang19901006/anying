const express = require('express');
const crypto = require('crypto');
const db = require('../config/database');

const router = express.Router();

function generateId() {
  return crypto.randomUUID();
}

function toNumberOrNull(v) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function normalizeTags(input) {
  if (input === undefined || input === null) return [];
  if (Array.isArray(input)) {
    return input
      .map((t) => String(t).trim())
      .filter(Boolean)
      .slice(0, 10);
  }
  if (typeof input === 'string') {
    const s = input.trim();
    if (!s) return [];
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) return normalizeTags(parsed);
    } catch (_) {}
    return s
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);
  }
  return [];
}

function normalizeImageList(input) {
  if (input === undefined || input === null) return [];
  if (Array.isArray(input)) {
    return input
      .map((t) => String(t).trim())
      .filter(Boolean)
      .slice(0, 20);
  }
  if (typeof input === 'string') {
    const s = input.trim();
    if (!s) return [];
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) return normalizeImageList(parsed);
    } catch (_) {}
    return s
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 20);
  }
  return [];
}

function tagsToDb(tags) {
  try {
    return JSON.stringify(normalizeTags(tags));
  } catch (_) {
    return '[]';
  }
}

function imagesToDb(images) {
  try {
    return JSON.stringify(normalizeImageList(images));
  } catch (_) {
    return '[]';
  }
}

function tagsFromDb(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? normalizeTags(parsed) : [];
  } catch (_) {
    return normalizeTags(String(value));
  }
}
function imagesFromDb(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? normalizeImageList(parsed) : [];
  } catch (_) {
    return normalizeImageList(String(value));
  }
}


function validateProductInput(input) {
  const name = String(input.name || '').trim();
  const type = input.type;
  const split_mode = input.split_mode ?? null;
  const total_amount = toNumberOrNull(input.total_amount);
  const merchant_amount = toNumberOrNull(input.merchant_amount);
  const superior_amount = toNumberOrNull(input.superior_amount);
  const merchant_ratio = toNumberOrNull(input.merchant_ratio);
  const superior_ratio = toNumberOrNull(input.superior_ratio);
  const rebate_ratio = toNumberOrNull(input.rebate_ratio);
  const image = input.image ?? null;
  const description = input.description !== undefined && input.description !== null ? String(input.description) : null;
  const detail_images = normalizeImageList(input.detail_images);
  const original_amount = toNumberOrNull(input.original_amount);
  const stockRaw = toNumberOrNull(input.stock);
  const soldRaw = toNumberOrNull(input.sold_count);
  const stock = stockRaw === null ? null : Math.trunc(stockRaw);
  const sold_count = soldRaw === null ? 0 : Math.trunc(soldRaw);
  const merchant_qr = input.merchant_qr ?? null;
  const tags = normalizeTags(input.tags);
  const sort_order = toNumberOrNull(input.sort_order) ?? 0;
  const is_pinned = input.is_pinned === 1 || input.is_pinned === true ? 1 : 0;
  const is_active = input.is_active === 0 || input.is_active === false ? 0 : 1;

  if (!name) return { ok: false, error: '商品名称不能为空' };
  if (total_amount === null || total_amount <= 0) return { ok: false, error: '商品总金额不合法' };
  if (original_amount !== null && original_amount <= 0) return { ok: false, error: '原价不合法' };
  if (original_amount !== null && original_amount + 1e-9 < total_amount) return { ok: false, error: '原价不能小于折后价' };
  if (stock !== null && (!Number.isFinite(stock) || stock < 0)) return { ok: false, error: '库存不合法' };
  if (sold_count < 0) return { ok: false, error: '销量不合法' };
  if (type !== 'activation' && type !== 'general') return { ok: false, error: '商品类型不合法' };

  if (type === 'activation') {
    if (split_mode !== 'fixed' && split_mode !== 'ratio') return { ok: false, error: '拆分方式不合法' };

    if (split_mode === 'fixed') {
      if (merchant_amount === null || superior_amount === null) return { ok: false, error: '固定金额拆分参数不完整' };
      if (merchant_amount < 0 || superior_amount < 0) return { ok: false, error: '固定金额拆分参数不合法' };
      const sum = Number((merchant_amount + superior_amount).toFixed(2));
      const total = Number(total_amount.toFixed(2));
      if (sum !== total) return { ok: false, error: '固定金额拆分：商家金额 + 上级金额 必须等于 商品总金额' };
      return {
        ok: true,
        value: {
          name,
          image,
          description,
          detail_images,
          total_amount,
          original_amount,
          stock,
          sold_count,
          type,
          split_mode,
          merchant_amount,
          superior_amount,
          merchant_ratio: null,
          superior_ratio: null,
          rebate_ratio: null,
          merchant_qr,
          tags,
          sort_order,
          is_pinned,
          is_active,
        },
      };
    }

    if (merchant_ratio === null || superior_ratio === null) return { ok: false, error: '按比例拆分参数不完整' };
    if (merchant_ratio < 0 || superior_ratio < 0) return { ok: false, error: '按比例拆分参数不合法' };
    const sum = Number((merchant_ratio + superior_ratio).toFixed(6));
    if (sum !== 100) return { ok: false, error: '按比例拆分：商家比例 + 上级比例 必须等于 100%' };
    return {
      ok: true,
      value: {
        name,
        image,
          description,
          detail_images,
        total_amount,
        original_amount,
        stock,
        sold_count,
        type,
        split_mode,
        merchant_amount: null,
        superior_amount: null,
        merchant_ratio,
        superior_ratio,
        rebate_ratio: null,
        merchant_qr,
        tags,
        sort_order,
        is_pinned,
        is_active,
      },
    };
  }

  if (rebate_ratio === null || rebate_ratio < 0 || rebate_ratio > 100) return { ok: false, error: '返佣比例不合法' };
  return {
    ok: true,
    value: {
      name,
      image,
      description,
      detail_images,
      total_amount,
      original_amount,
      stock,
      sold_count,
      type,
      split_mode: null,
      merchant_amount: null,
      superior_amount: null,
      merchant_ratio: null,
      superior_ratio: null,
      rebate_ratio,
      merchant_qr,
      tags,
      sort_order,
      is_pinned,
      is_active,
    },
  };
}

function mapProductRow(row) {
  return {
    ...row,
    tags: tagsFromDb(row.tags),
    detail_images: imagesFromDb(row.detail_images),
    sold_count: row.sold_count === undefined || row.sold_count === null ? 0 : row.sold_count,
  };
}

router.get('/', (req, res) => {
  const showAll = req.query.show_all === 'true';
  const query = showAll
    ? 'SELECT * FROM products ORDER BY is_pinned DESC, sort_order DESC, created_at DESC'
    : 'SELECT * FROM products WHERE is_active = 1 ORDER BY is_pinned DESC, sort_order DESC, created_at DESC';
  
  db.all(query, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ products: rows.map(mapProductRow) });
  });
});

router.get('/:id', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM products WHERE id = ?', [id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ product: mapProductRow(row) });
  });
});

router.post('/', (req, res) => {
  const validated = validateProductInput(req.body || {});
  if (!validated.ok) {
    return res.status(400).json({ error: validated.error });
  }

  const id = generateId();
  const {
    name,
    image,
    description,
    detail_images,
    total_amount,
    original_amount,
    stock,
    sold_count,
    type,
    split_mode,
    merchant_amount,
    superior_amount,
    merchant_ratio,
    superior_ratio,
    rebate_ratio,
    merchant_qr,
    tags,
    sort_order,
    is_pinned,
    is_active,
  } = validated.value;

  db.run(
    `INSERT INTO products (
      id, name, image, description, detail_images, total_amount, original_amount, stock, sold_count, type, split_mode,
      merchant_amount, superior_amount, merchant_ratio, superior_ratio,
      rebate_ratio, merchant_qr, tags, sort_order, is_pinned, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      name,
      image,
      description,
      imagesToDb(detail_images),
      total_amount,
      original_amount,
      stock,
      sold_count,
      type,
      split_mode,
      merchant_amount,
      superior_amount,
      merchant_ratio,
      superior_ratio,
      rebate_ratio,
      merchant_qr,
      tagsToDb(tags),
      sort_order,
      is_pinned,
      is_active,
    ],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.status(201).json({
        product: {
          id,
          name,
          image,
          description,
          detail_images,
          total_amount,
          original_amount,
          stock,
          sold_count,
          type,
          split_mode,
          merchant_amount,
          superior_amount,
          merchant_ratio,
          superior_ratio,
          rebate_ratio,
          merchant_qr,
          tags,
          sort_order,
          is_pinned,
          is_active,
        },
      });
    }
  );
});

router.put('/:id', (req, res) => {
  const { id } = req.params;
  const validated = validateProductInput(req.body || {});
  if (!validated.ok) {
    return res.status(400).json({ error: validated.error });
  }

  const {
    name,
    image,
    description,
    detail_images,
    total_amount,
    original_amount,
    stock,
    sold_count,
    type,
    split_mode,
    merchant_amount,
    superior_amount,
    merchant_ratio,
    superior_ratio,
    rebate_ratio,
    merchant_qr,
    tags,
    sort_order,
    is_pinned,
    is_active,
  } = validated.value;

  db.run(
    `UPDATE products SET
      name = ?, image = ?, description = ?, detail_images = ?, total_amount = ?, original_amount = ?, stock = ?, sold_count = ?, type = ?, split_mode = ?,
      merchant_amount = ?, superior_amount = ?, merchant_ratio = ?, superior_ratio = ?,
      rebate_ratio = ?, merchant_qr = ?, tags = ?, sort_order = ?, is_pinned = ?, is_active = ?
    WHERE id = ?`,
    [
      name,
      image,
      description,
      imagesToDb(detail_images),
      total_amount,
      original_amount,
      stock,
      sold_count,
      type,
      split_mode,
      merchant_amount,
      superior_amount,
      merchant_ratio,
      superior_ratio,
      rebate_ratio,
      merchant_qr,
      tagsToDb(tags),
      sort_order,
      is_pinned,
      is_active,
      id,
    ],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      if (this.changes === 0) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      res.json({
        product: {
          id,
          name,
          image,
          description,
          detail_images,
          total_amount,
          original_amount,
          stock,
          sold_count,
          type,
          split_mode,
          merchant_amount,
          superior_amount,
          merchant_ratio,
          superior_ratio,
          rebate_ratio,
          merchant_qr,
          tags,
          sort_order,
          is_pinned,
          is_active,
        },
      });
    }
  );
});

router.delete('/:id', (req, res) => {
  const { id } = req.params;
  
  db.run('DELETE FROM products WHERE id = ?', [id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (this.changes === 0) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ message: 'Product deleted successfully' });
  });
});

module.exports = router;
