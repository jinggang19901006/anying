const levels = { debug: 10, info: 20, warn: 30, error: 40 };

function nowIso() {
  return new Date().toISOString();
}

function getLevel() {
  const raw = process.env.LOG_LEVEL ? String(process.env.LOG_LEVEL).toLowerCase() : 'info';
  return levels[raw] ? raw : 'info';
}

function shouldLog(level) {
  return levels[level] >= levels[getLevel()];
}

function write(level, payload) {
  if (!shouldLog(level)) return;
  const line = JSON.stringify({ ts: nowIso(), level, ...payload });
  process.stdout.write(line + '\n');
}

function normalize(obj) {
  if (!obj || typeof obj !== 'object') return {};
  return obj;
}

module.exports = {
  debug(payload) {
    write('debug', normalize(payload));
  },
  info(payload) {
    write('info', normalize(payload));
  },
  warn(payload) {
    write('warn', normalize(payload));
  },
  error(payload) {
    write('error', normalize(payload));
  },
};

