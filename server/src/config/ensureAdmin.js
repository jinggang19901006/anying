const crypto = require('crypto');
const db = require('./database');
const { hashPassword } = require('../services/password');
const logger = require('../utils/logger');

function generateId() {
  return crypto.randomUUID();
}

function generateInviteCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function isEnabled() {
  return String(process.env.ADMIN_BOOTSTRAP_ENABLED || '').toLowerCase() === 'true';
}

function ensureAdmin() {
  if (!isEnabled()) return;

  const phone = String(process.env.ADMIN_BOOTSTRAP_PHONE || '').trim();
  const username = String(process.env.ADMIN_BOOTSTRAP_USERNAME || '').trim();
  const password = String(process.env.ADMIN_BOOTSTRAP_PASSWORD || '');

  if (!phone || phone.length !== 11 || !username || !password) {
    logger.warn({ event: 'admin_bootstrap_invalid_config' });
    return;
  }

  const passwordHash = hashPassword(password);
  const run = (sql, params) =>
    new Promise((resolve) => {
      db.run(sql, params, function(err) {
        resolve({ err, changes: this ? this.changes : 0 });
      });
    });
  const get = (sql, params) =>
    new Promise((resolve) => {
      db.get(sql, params, (err, row) => resolve({ err, row }));
    });

  (async () => {
    const existing = await get('SELECT id, phone FROM profiles WHERE phone = ? LIMIT 1', [phone]);
    if (existing.err) {
      logger.error({ event: 'admin_bootstrap_db_error', message: existing.err.message });
      return;
    }

    if (existing.row && existing.row.id) {
      const r = await run(
        `UPDATE profiles SET username = ?, password = ?, role = 'admin', status = 'activated' WHERE id = ?`,
        [username, passwordHash, existing.row.id]
      );
      if (r.err) {
        logger.error({ event: 'admin_bootstrap_update_error', message: r.err.message });
        return;
      }
      logger.info({ event: 'admin_bootstrap_updated', phone });
      return;
    }

    let inviteCode = generateInviteCode();
    for (let i = 0; i < 5; i += 1) {
      const ins = await run(
        `INSERT INTO profiles (id, phone, username, password, role, status, invite_code, points_balance)
         VALUES (?, ?, ?, ?, 'admin', 'activated', ?, 0)`,
        [generateId(), phone, username, passwordHash, inviteCode]
      );
      if (!ins.err) {
        logger.info({ event: 'admin_bootstrap_created', phone });
        return;
      }
      if (String(ins.err.message).includes('UNIQUE constraint failed: profiles.invite_code')) {
        inviteCode = generateInviteCode();
        continue;
      }
      logger.error({ event: 'admin_bootstrap_create_error', message: ins.err.message });
      return;
    }
    logger.error({ event: 'admin_bootstrap_create_error', message: 'invite_code collision' });
  })();
}

module.exports = {
  ensureAdmin,
};

