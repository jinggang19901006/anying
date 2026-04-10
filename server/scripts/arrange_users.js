const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../database.sqlite');
const db = new sqlite3.Database(dbPath);

console.log('开始执行公排排位...\n');

db.all('SELECT * FROM profiles ORDER BY created_at ASC', (err, users) => {
  if (err) {
    console.error('查询用户失败:', err);
    db.close();
    return;
  }

  console.log(`找到 ${users.length} 个用户\n`);

  const userMap = {};
  users.forEach(user => {
    userMap[user.id] = {
      ...user,
      children: [],
      level: 0
    };
  });

  const admin = users.find(u => u.phone === '13800138000');
  if (!admin) {
    console.error('找不到 admin 用户');
    db.close();
    return;
  }

  console.log('Admin 用户:', admin.phone, admin.username);

  const otherUsers = users.filter(u => u.id !== admin.id);
  console.log(`需要排位的用户数: ${otherUsers.length}\n`);

  const queue = [userMap[admin.id]];
  let placedCount = 0;

  function placeUser(userToPlace) {
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i];
      
      if (!current.a_node) {
        current.a_node = userToPlace.id;
        userToPlace.inviter_id = current.id;
        console.log(`- ${userToPlace.username || userToPlace.phone} 放置到 ${current.username || current.phone} 的 A 位`);
        queue.push(userToPlace);
        return true;
      }
      
      if (!current.b_node) {
        current.b_node = userToPlace.id;
        userToPlace.inviter_id = current.id;
        console.log(`- ${userToPlace.username || userToPlace.phone} 放置到 ${current.username || current.phone} 的 B 位`);
        queue.push(userToPlace);
        return true;
      }
      
      if (!current.c_node) {
        current.c_node = userToPlace.id;
        userToPlace.inviter_id = current.id;
        console.log(`- ${userToPlace.username || userToPlace.phone} 放置到 ${current.username || current.phone} 的 C 位`);
        queue.push(userToPlace);
        return true;
      }
    }
    return false;
  }

  console.log('排位过程:');
  otherUsers.forEach(user => {
    const userToPlace = userMap[user.id];
    if (placeUser(userToPlace)) {
      placedCount++;
    }
  });

  console.log(`\n成功排位 ${placedCount} 个用户\n`);

  const stmt = db.prepare('UPDATE profiles SET inviter_id = ?, a_node = ?, b_node = ?, c_node = ? WHERE id = ?');

  let updateCount = 0;
  Object.values(userMap).forEach(user => {
    stmt.run(
      user.inviter_id,
      user.a_node,
      user.b_node,
      user.c_node,
      user.id,
      function(err) {
        if (err) {
          console.error(`更新用户 ${user.phone} 失败:`, err);
        } else {
          updateCount++;
        }
      }
    );
  });

  stmt.finalize((err) => {
    if (err) {
      console.error('Finalize 失败:', err);
    } else {
      console.log(`成功更新 ${updateCount} 个用户的排位信息\n`);
      
      db.all('SELECT id, phone, username, inviter_id, a_node, b_node, c_node FROM profiles', (err, result) => {
        if (err) {
          console.error('查询结果失败:', err);
        } else {
          console.log('最终排位结果:');
          result.forEach(u => {
            console.log(`- ${u.username || u.phone} (${u.phone})`);
            console.log(`  上级: ${result.find(x => x.id === u.inviter_id)?.phone || '无'}`);
            console.log(`  A位: ${result.find(x => x.id === u.a_node)?.phone || '空'}`);
            console.log(`  B位: ${result.find(x => x.id === u.b_node)?.phone || '空'}`);
            console.log(`  C位: ${result.find(x => x.id === u.c_node)?.phone || '空'}`);
            console.log('');
          });
        }
        db.close();
      });
    }
  });
});
