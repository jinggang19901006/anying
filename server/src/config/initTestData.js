const db = require('./database');
const crypto = require('crypto');

function generateId() {
  return crypto.randomUUID();
}

function generateInviteCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function initTestData() {
  db.serialize(() => {
    const adminId = generateId();
    const user1Id = generateId();
    const user2Id = generateId();
    const user3Id = generateId();
    const product1Id = generateId();
    const product2Id = generateId();
    const product3Id = generateId();

    const insertProfileStmt = db.prepare(`
      INSERT OR IGNORE INTO profiles (id, phone, username, password, role, status, invite_code, inviter_id, points_balance, wechat_qr, alipay_qr)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertProfileStmt.run(
      adminId,
      '13800138000',
      'admin',
      'admin123',
      'admin',
      'activated',
      generateInviteCode(),
      null,
      0,
      '/uploads/qr/admin_wechat.jpg',
      '/uploads/qr/admin_alipay.jpg'
    );

    insertProfileStmt.run(
      user1Id,
      '13800138001',
      null,
      null,
      'user',
      'activated',
      generateInviteCode(),
      adminId,
      1000,
      '/uploads/qr/user1_wechat.jpg',
      '/uploads/qr/user1_alipay.jpg'
    );

    insertProfileStmt.run(
      user2Id,
      '13800138002',
      null,
      null,
      'user',
      'unactivated',
      generateInviteCode(),
      user1Id,
      0,
      '/uploads/qr/user2_wechat.jpg',
      '/uploads/qr/user2_alipay.jpg'
    );

    insertProfileStmt.run(
      user3Id,
      '13800138003',
      null,
      null,
      'user',
      'activated',
      generateInviteCode(),
      user1Id,
      500,
      '/uploads/qr/user3_wechat.jpg',
      '/uploads/qr/user3_alipay.jpg'
    );

    insertProfileStmt.finalize();

    const insertBannerStmt = db.prepare(`
      INSERT OR IGNORE INTO banners (id, title, image_url, link_url, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertBannerStmt.run(
      generateId(),
      '新品上市',
      'https://copilot-cn.bytedance.net/api/ide/v1/text_to_image?prompt=new%20product%20launch%20banner&image_size=landscape_16_9',
      null,
      1,
      1
    );

    insertBannerStmt.run(
      generateId(),
      '限时优惠',
      'https://copilot-cn.bytedance.net/api/ide/v1/text_to_image?prompt=limited%20time%20promotion%20banner&image_size=landscape_16_9',
      null,
      2,
      1
    );

    insertBannerStmt.run(
      generateId(),
      '会员专享',
      'https://copilot-cn.bytedance.net/api/ide/v1/text_to_image?prompt=vip%20member%20exclusive%20banner&image_size=landscape_16_9',
      null,
      3,
      1
    );

    insertBannerStmt.finalize();

    db.run(`UPDATE profiles SET a_node = ?, b_node = ? WHERE id = ?`, [user2Id, user3Id, user1Id]);

    const insertProductStmt = db.prepare(`
      INSERT OR IGNORE INTO products (id, name, image, total_amount, type, split_mode, merchant_amount, superior_amount, merchant_qr, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertProductStmt.run(
      product1Id,
      'VIP会员激活套餐',
      '/uploads/products/activation_product.jpg',
      299,
      'activation',
      'fixed',
      199,
      100,
      '/uploads/qr/merchant1.jpg',
      1
    );

    insertProductStmt.finalize();

    const insertProductStmt2 = db.prepare(`
      INSERT OR IGNORE INTO products (id, name, image, total_amount, type, rebate_ratio, merchant_qr, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertProductStmt2.run(
      product2Id,
      '高端护肤品套装',
      '/uploads/products/general_product1.jpg',
      599,
      'general',
      10,
      '/uploads/qr/merchant1.jpg',
      1
    );

    insertProductStmt2.run(
      product3Id,
      '智能健康手环',
      '/uploads/products/general_product2.jpg',
      399,
      'general',
      8,
      '/uploads/qr/merchant1.jpg',
      1
    );

    insertProductStmt2.finalize();

    const insertSettingStmt = db.prepare(`
      INSERT OR IGNORE INTO system_settings (id, value)
      VALUES (?, ?)
    `);

    insertSettingStmt.run('point_exchange_rate', '0.01');
    insertSettingStmt.run('merchant_qr', '/uploads/qr/merchant1.jpg');
    insertSettingStmt.finalize();

    console.log('Test data initialized successfully');
  });
}

module.exports = { initTestData };
