const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../database.sqlite');
const db = new sqlite3.Database(dbPath);

db.get('SELECT id, phone, username FROM profiles WHERE phone = ?', ['13800138000'], (err, adminRow) => {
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

  console.log('Admin 用户:', adminRow);
  console.log('\n测试查询团队成员...');

  db.all('SELECT * FROM profiles WHERE inviter_id = ? OR id = ?', [adminRow.id, adminRow.id], (err, directTeam) => {
    if (err) {
      console.error('查询直推团队失败:', err);
      db.close();
      return;
    }

    console.log('\n直推团队（包括自己）:', directTeam.length, '人');
    directTeam.forEach(m => {
      console.log(`- ${m.username || m.phone} (inviter_id: ${m.inviter_id})`);
    });

    db.all('SELECT * FROM profiles WHERE inviter_id IN (SELECT id FROM profiles WHERE inviter_id = ? OR id = ?)', [adminRow.id, adminRow.id], (err, extendedTeam) => {
      if (err) {
        console.error('查询扩展团队失败:', err);
        db.close();
        return;
      }

      console.log('\n扩展团队:', extendedTeam.length, '人');

      const allTeam = [...directTeam, ...extendedTeam.filter(m => !directTeam.some(d => d.id === m.id))];

      console.log('\n完整团队（去重后）:');
      allTeam.forEach(m => {
        console.log(`- ${m.username || m.phone} (${m.phone}) - ${m.points_balance}积分`);
      });

      console.log('\n统计数据:');
      console.log(`- 直推人数: ${directTeam.length - 1}`);
      console.log(`- 团队总人数: ${allTeam.length - 1}`);

      db.close();
    });
  });
});
