const sqlite3 = require('sqlite3').verbose();
const path = require('path');

function generateId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

const dbPath = path.join(__dirname, '../database.sqlite');
const db = new sqlite3.Database(dbPath);

function generateInviteCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

const teamMembers = [
  { phone: '13800138001', username: '张三', points_balance: 2100 },
  { phone: '13800138002', username: '李四', points_balance: 5000 },
  { phone: '13800138003', username: '王五', points_balance: 9000 },
  { phone: '13800138004', username: '赵六', points_balance: 10800 },
  { phone: '13800138005', username: '孙七', points_balance: 4600 },
  { phone: '13800138006', username: '周八', points_balance: 2000 },
  { phone: '13800138007', username: '吴九', points_balance: 1250 },
  { phone: '13800138008', username: '郑十', points_balance: 2000 },
  { phone: '13800138009', username: '陈十一', points_balance: 3500 },
  { phone: '13800138010', username: '林十二', points_balance: 6800 },
];

async function insertTeamMembers() {
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM profiles LIMIT 1', (err, row) => {
      if (err) {
        reject(err);
        return;
      }

      const inviterId = row ? row.id : generateId();

      db.serialize(() => {
        const stmt = db.prepare(
          "INSERT OR IGNORE INTO profiles (id, phone, username, password, role, status, invite_code, inviter_id, points_balance, created_at) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        );

        let inserted = 0;

        teamMembers.forEach((member) => {
          const userId = generateId();
          const inviteCode = generateInviteCode();

          stmt.run(
            userId,
            member.phone,
            member.username,
            '123456',
            'user',
            'activated',
            inviteCode,
            inviterId,
            member.points_balance,
            new Date().toISOString()
          );

          inserted++;
        });

        stmt.finalize((err) => {
          if (err) {
            reject(err);
          } else {
            resolve(inserted);
          }
        });
      });
    });
  });
}

insertTeamMembers()
  .then((count) => {
    console.log(`成功插入 ${count} 个团队成员`);
    
    db.all('SELECT id, phone, username, points_balance FROM profiles LIMIT 20', (err, rows) => {
      if (err) {
        console.error('查询用户失败:', err);
      } else {
        console.log('\n当前用户列表:');
        rows.forEach((row) => {
          console.log(`- ${row.username || row.phone}: ${row.points_balance} 积分`);
        });
      }
      db.close();
    });
  })
  .catch((err) => {
    console.error('插入团队成员失败:', err);
    db.close();
  });
