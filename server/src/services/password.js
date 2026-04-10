const crypto = require('crypto');

const DEFAULT_N = 16384;
const DEFAULT_r = 8;
const DEFAULT_p = 1;
const DEFAULT_KEYLEN = 64;

function normalizePassword(pw) {
  return typeof pw === 'string' ? pw : '';
}

function hashPassword(password) {
  const pw = normalizePassword(password);
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, DEFAULT_KEYLEN, { N: DEFAULT_N, r: DEFAULT_r, p: DEFAULT_p });
  return `scrypt$${DEFAULT_N}$${DEFAULT_r}$${DEFAULT_p}$${salt.toString('hex')}$${key.toString('hex')}`;
}

function verifyPassword(password, stored) {
  const pw = normalizePassword(password);
  const s = typeof stored === 'string' ? stored : '';
  if (!s) return false;

  if (!s.startsWith('scrypt$')) {
    return pw === s;
  }

  const parts = s.split('$');
  if (parts.length !== 6) return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const saltHex = parts[4];
  const hashHex = parts[5];
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) return false;
  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(pw, salt, expected.length, { N, r, p });
  return crypto.timingSafeEqual(expected, actual);
}

function isLegacyPassword(stored) {
  const s = typeof stored === 'string' ? stored : '';
  return s && !s.startsWith('scrypt$');
}

module.exports = {
  hashPassword,
  verifyPassword,
  isLegacyPassword,
};

