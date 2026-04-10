const express = require('express');
const crypto = require('crypto');
const db = require('../config/database');

const router = express.Router();

function generateId() {
  return crypto.randomUUID();
}

router.get('/', (req, res) => {
  db.all(
    'SELECT * FROM poster_templates ORDER BY sort_order ASC, created_at DESC',
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      const templates = rows.map(row => ({
        ...row,
        elements: JSON.parse(row.elements)
      }));
      
      res.json({ templates });
    }
  );
});

router.get('/active', (req, res) => {
  db.all(
    'SELECT * FROM poster_templates WHERE is_active = 1 ORDER BY sort_order ASC, created_at DESC',
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      const templates = rows.map(row => ({
        ...row,
        elements: JSON.parse(row.elements)
      }));
      
      res.json({ templates });
    }
  );
});

router.get('/:id', (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM poster_templates WHERE id = ?', [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!row) {
      return res.status(404).json({ error: '海报模板不存在' });
    }
    
    const template = {
      ...row,
      elements: JSON.parse(row.elements)
    };
    
    res.json({ template });
  });
});

router.post('/', (req, res) => {
  const { name, background_image, width, height, is_active, sort_order, elements } = req.body;
  
  if (!name || !background_image || !elements) {
    return res.status(400).json({ error: '缺少必要参数' });
  }
  
  const id = generateId();
  const elementsJson = JSON.stringify(elements);
  
  const stmt = db.prepare(`
    INSERT INTO poster_templates (id, name, background_image, width, height, is_active, sort_order, elements)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  stmt.run(
    id,
    name,
    background_image,
    width || 750,
    height || 1334,
    is_active !== undefined ? is_active : 1,
    sort_order || 0,
    elementsJson,
    function(err) {
      stmt.finalize();
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.status(201).json({
        success: true,
        template: {
          id,
          name,
          background_image,
          width: width || 750,
          height: height || 1334,
          is_active: is_active !== undefined ? is_active : 1,
          sort_order: sort_order || 0,
          elements
        }
      });
    }
  );
});

router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { name, background_image, width, height, is_active, sort_order, elements } = req.body;
  
  db.get('SELECT * FROM poster_templates WHERE id = ?', [id], (err, existing) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (!existing) {
      return res.status(404).json({ error: '海报模板不存在' });
    }
    
    const updates = [];
    const values = [];
    
    if (name !== undefined) {
      updates.push('name = ?');
      values.push(name);
    }
    if (background_image !== undefined) {
      updates.push('background_image = ?');
      values.push(background_image);
    }
    if (width !== undefined) {
      updates.push('width = ?');
      values.push(width);
    }
    if (height !== undefined) {
      updates.push('height = ?');
      values.push(height);
    }
    if (is_active !== undefined) {
      updates.push('is_active = ?');
      values.push(is_active);
    }
    if (sort_order !== undefined) {
      updates.push('sort_order = ?');
      values.push(sort_order);
    }
    if (elements !== undefined) {
      updates.push('elements = ?');
      values.push(JSON.stringify(elements));
    }
    
    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);
    
    const stmt = db.prepare(`
      UPDATE poster_templates SET ${updates.join(', ')} WHERE id = ?
    `);
    
    stmt.run(values, function(err) {
      stmt.finalize();
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      res.json({
        success: true,
        message: '更新成功'
      });
    });
  });
});

router.delete('/:id', (req, res) => {
  const { id } = req.params;
  
  db.run('DELETE FROM poster_templates WHERE id = ?', [id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ error: '海报模板不存在' });
    }
    
    res.json({ success: true, message: '删除成功' });
  });
});

module.exports = router;
