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

  console.log('Admin ID:', adminRow.id);
  console.log('测试URL: http://localhost:3000/api/users/' + adminRow.id + '/team\n');

  db.all('SELECT * FROM profiles WHERE inviter_id = ? OR id = ?', [adminRow.id, adminRow.id], (err, directTeam) => {
    if (err) {
      console.error('查询失败:', err);
      db.close();
      return;
    }

    console.log('直接查询结果:', directTeam.length, '人');

    db.all('SELECT * FROM profiles WHERE inviter_id IN (SELECT id FROM profiles WHERE inviter_id = ? OR id = ?)', [adminRow.id, adminRow.id], (err, extendedTeam) => {
      if (err) {
        console.error('查询扩展团队失败:', err);
        db.close();
        return;
      }

      const allTeam = [...directTeam, ...extendedTeam.filter(m => !directTeam.some(d => d.id === m.id))];

      const result = {
        team: allTeam,
        directCount: directTeam.length - 1,
        totalCount: allTeam.length - 1
      };

      console.log('\nAPI应该返回的数据:');
      console.log(JSON.stringify(result, null, 2));

      db.close();
    });
  });
});
