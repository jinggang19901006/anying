const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../database.sqlite');
const db = new sqlite3.Database(dbPath);

db.all('SELECT id, phone, username, inviter_id, points_balance FROM profiles', (err, rows) => {
  if (err) {
    console.error('查询失败:', err);
    db.close();
    return;
  }

  console.log('所有用户列表：\n');
  rows.forEach((row) => {
    const inviter = rows.find(u => u.id === row.inviter_id);
    console.log(`- ${row.username || row.phone} (${row.phone})`);
    console.log(`  ID: ${row.id}`);
    console.log(`  积分: ${row.points_balance}`);
    console.log(`  上级: ${inviter ? `${inviter.username || inviter.phone}` : '无'}`);
    console.log('');
  });

  db.close();
});
