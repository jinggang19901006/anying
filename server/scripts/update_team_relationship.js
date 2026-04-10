const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../database.sqlite');
const db = new sqlite3.Database(dbPath);

db.get('SELECT id FROM profiles WHERE phone = ?', ['13800138000'], (err, adminRow) => {
  if (err) {
    console.error('查询 admin 失败:', err);
    db.close();
    return;
  }

  if (!adminRow) {
    console.error('找不到 admin 用户');
    db.close();
    return;
  }

  const adminId = adminRow.id;
  console.log('Admin ID:', adminId);

  const phonesToUpdate = [
    '13800138001', '13800138002', '13800138003', '13800138004',
    '13800138005', '13800138006', '13800138007', '13800138008',
    '13800138009', '13800138010'
  ];

  let updatedCount = 0;
  const stmt = db.prepare('UPDATE profiles SET inviter_id = ? WHERE phone = ?');

  phonesToUpdate.forEach((phone) => {
    stmt.run(adminId, phone, function(err) {
      if (err) {
        console.error(`更新 ${phone} 失败:`, err);
      } else {
        updatedCount++;
        console.log(`已更新 ${phone} 的上级为 admin`);
      }
    });
  });

  stmt.finalize((err) => {
    if (err) {
      console.error('Finalize 失败:', err);
    } else {
      console.log(`\n成功更新 ${updatedCount} 个用户的上级关系`);
    }
    db.close();
  });
});
