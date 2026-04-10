const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../../database.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database');
    initDatabase();
  }
});

function initDatabase() {
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    phone TEXT UNIQUE NOT NULL,
    username TEXT,
    password TEXT,
    avatar_url TEXT,
    level INTEGER DEFAULT 0,
    role TEXT DEFAULT 'user',
    status TEXT DEFAULT 'unactivated',
    invite_code TEXT UNIQUE NOT NULL,
    inviter_id TEXT,
    placement_parent_id TEXT,
    placement_position TEXT,
    points_balance REAL DEFAULT 0,
    a_node TEXT,
    b_node TEXT,
    c_node TEXT,
    wechat_qr TEXT,
    alipay_qr TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (inviter_id) REFERENCES profiles(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS verification_codes (
    id TEXT PRIMARY KEY,
    phone TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS banners (
    id TEXT PRIMARY KEY,
    title TEXT,
    image_url TEXT NOT NULL,
    link_url TEXT,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

    db.run(`CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      image TEXT,
      description TEXT,
      detail_images TEXT,
      total_amount REAL NOT NULL,
      original_amount REAL,
      stock INTEGER,
      sold_count INTEGER DEFAULT 0,
      type TEXT NOT NULL,
      split_mode TEXT,
      merchant_amount REAL,
      superior_amount REAL,
      merchant_ratio REAL,
      superior_ratio REAL,
      rebate_ratio REAL,
      merchant_qr TEXT,
      tags TEXT,
      sort_order INTEGER DEFAULT 0,
      is_pinned BOOLEAN DEFAULT 0,
      is_active BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_no TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT DEFAULT 'pending',
      transfer_proof TEXT,
      reject_reason TEXT,
      merchant_amount REAL,
      superior_amount REAL,
      rebate_points REAL,
      payee_user_id TEXT,
      payee_type TEXT,
      from_level INTEGER,
      to_level INTEGER,
      tracking_info TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES profiles(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS point_records (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL,
      order_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES profiles(id),
      FOREIGN KEY (order_id) REFERENCES orders(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS withdrawals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      points REAL NOT NULL,
      amount REAL NOT NULL,
      status TEXT DEFAULT 'pending',
      reject_reason TEXT,
      processed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES profiles(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS placement_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      inviter_id TEXT,
      placement_parent_id TEXT,
      placement_position TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS level_upgrade_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      order_id TEXT,
      from_level INTEGER NOT NULL,
      to_level INTEGER NOT NULL,
      payee_user_id TEXT,
      payee_type TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES profiles(id),
      FOREIGN KEY (order_id) REFERENCES orders(id)
    )`);

    db.run(`ALTER TABLE profiles ADD COLUMN placement_parent_id TEXT`, () => {});
    db.run(`ALTER TABLE profiles ADD COLUMN placement_position TEXT`, () => {});
    db.run(`ALTER TABLE profiles ADD COLUMN avatar_url TEXT`, () => {});
    db.run(`ALTER TABLE profiles ADD COLUMN level INTEGER DEFAULT 0`, () => {});
    db.run(`ALTER TABLE orders ADD COLUMN reject_reason TEXT`, () => {});
    db.run(`ALTER TABLE orders ADD COLUMN payee_user_id TEXT`, () => {});
    db.run(`ALTER TABLE orders ADD COLUMN payee_type TEXT`, () => {});
    db.run(`ALTER TABLE orders ADD COLUMN from_level INTEGER`, () => {});
    db.run(`ALTER TABLE orders ADD COLUMN to_level INTEGER`, () => {});
    db.run(`ALTER TABLE orders ADD COLUMN completed_processed INTEGER DEFAULT 0`, () => {});
    db.run(`ALTER TABLE withdrawals ADD COLUMN processed_at DATETIME`, () => {});
    db.run(`UPDATE profiles SET status = 'activated' WHERE status = 'active'`, () => {});
    db.run(`ALTER TABLE products ADD COLUMN tags TEXT`, () => {});
    db.run(`ALTER TABLE products ADD COLUMN sort_order INTEGER DEFAULT 0`, () => {});
    db.run(`ALTER TABLE products ADD COLUMN is_pinned BOOLEAN DEFAULT 0`, () => {});
    db.run(`ALTER TABLE products ADD COLUMN description TEXT`, () => {});
    db.run(`ALTER TABLE products ADD COLUMN detail_images TEXT`, () => {});
    db.run(`ALTER TABLE products ADD COLUMN original_amount REAL`, () => {});
    db.run(`ALTER TABLE products ADD COLUMN stock INTEGER`, () => {});
    db.run(`ALTER TABLE products ADD COLUMN sold_count INTEGER DEFAULT 0`, () => {});

    db.run(`CREATE TABLE IF NOT EXISTS system_settings (
      id TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS poster_templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      background_image TEXT NOT NULL,
      width INTEGER DEFAULT 750,
      height INTEGER DEFAULT 1334,
      is_active BOOLEAN DEFAULT 1,
      sort_order INTEGER DEFAULT 0,
      elements TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
  });
}

module.exports = db;
