const OSS = require('ali-oss');
const crypto = require('crypto');

function getOssConfig() {
  const accessKeyId = process.env.ALIYUN_OSS_ACCESS_KEY_ID;
  const accessKeySecret = process.env.ALIYUN_OSS_ACCESS_KEY_SECRET;
  const bucket = process.env.ALIYUN_OSS_BUCKET;
  const region = process.env.ALIYUN_OSS_REGION;
  const endpoint = process.env.ALIYUN_OSS_ENDPOINT || undefined;
  const secure = process.env.ALIYUN_OSS_SECURE === 'false' ? false : true;
  const baseUrl = process.env.ALIYUN_OSS_BASE_URL || '';
  const objectAcl = process.env.ALIYUN_OSS_OBJECT_ACL || 'public-read';

  return { accessKeyId, accessKeySecret, bucket, region, endpoint, secure, baseUrl, objectAcl };
}

function hasOss() {
  const cfg = getOssConfig();
  return !!(cfg.accessKeyId && cfg.accessKeySecret && cfg.bucket && (cfg.region || cfg.endpoint));
}

function createClient() {
  const cfg = getOssConfig();
  if (!hasOss()) return null;
  return new OSS({
    accessKeyId: cfg.accessKeyId,
    accessKeySecret: cfg.accessKeySecret,
    bucket: cfg.bucket,
    region: cfg.region,
    endpoint: cfg.endpoint,
    secure: cfg.secure,
  });
}

function normalizeBaseUrl(client) {
  const cfg = getOssConfig();
  if (cfg.baseUrl && cfg.baseUrl.trim()) return cfg.baseUrl.trim().replace(/\/$/, '');
  if (!client) return '';
  if (typeof client.signatureUrl === 'function') {
    const u = client.signatureUrl('oss-healthcheck.txt', { expires: 60 });
    try {
      const parsed = new URL(u);
      return `${parsed.protocol}//${parsed.host}`;
    } catch (_) {
      return '';
    }
  }
  return '';
}

function getPublicBaseUrl() {
  const cfg = getOssConfig();
  const base = cfg.baseUrl && cfg.baseUrl.trim() ? cfg.baseUrl.trim().replace(/\/$/, '') : '';
  if (base) return base;

  if (cfg.bucket && cfg.region) {
    return `https://${cfg.bucket}.${cfg.region}.aliyuncs.com`;
  }
  if (cfg.bucket && cfg.endpoint) {
    const ep = String(cfg.endpoint).replace(/^https?:\/\//, '').replace(/\/$/, '');
    return `https://${cfg.bucket}.${ep}`;
  }

  const client = createClient();
  return normalizeBaseUrl(client);
}

function resolveOssDisplayUrl(value) {
  const u = value && String(value).trim() ? String(value).trim() : '';
  if (!u) return '';
  if (u.startsWith('data:')) return u;
  if (u.startsWith('/')) return u;

  const base = getPublicBaseUrl();
  const placeholder = 'https://img.your-domain.com';
  if (base && u.startsWith(placeholder)) return `${base}${u.slice(placeholder.length)}`;
  if (u.startsWith('http://') || u.startsWith('https://')) return u;
  if (!base) return u;
  return `${base}/${u.replace(/^\/+/, '')}`;
}

function generateObjectKey(prefix, ext) {
  const p = String(prefix || 'misc').replace(/[^a-zA-Z0-9/_-]/g, '_').replace(/\/{2,}/g, '/').replace(/^\/+/, '').replace(/\/+$/, '');
  const id = crypto.randomUUID();
  const e = String(ext || 'png').replace(/[^a-zA-Z0-9]/g, '') || 'png';
  return `${p}/${Date.now()}_${id}.${e}`;
}

function parseDataUrlImage(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  if (!dataUrl.startsWith('data:image/')) return null;
  const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/);
  if (!m) return null;
  const mime = m[1];
  const base64 = m[2];
  const ext = (mime.split('/')[1] || 'png').toLowerCase();
  const buf = Buffer.from(base64, 'base64');
  return { buf, mime, ext };
}

async function uploadBufferToOss(buffer, options) {
  const client = createClient();
  if (!client) return null;
  const { key, mime } = options;
  const cfg = getOssConfig();
  const headers = {};
  if (mime) headers['Content-Type'] = mime;
  headers['Cache-Control'] = 'public, max-age=31536000, immutable';
  if (cfg.objectAcl) headers['x-oss-object-acl'] = cfg.objectAcl;
  await client.put(key, buffer, { headers });
  const base = normalizeBaseUrl(client);
  if (base) return `${base}/${key}`;
  return key;
}

async function uploadDataUrlImage(dataUrl, prefix) {
  const parsed = parseDataUrlImage(dataUrl);
  if (!parsed) return null;
  const key = generateObjectKey(prefix, parsed.ext);
  return uploadBufferToOss(parsed.buf, { key, mime: parsed.mime });
}

module.exports = {
  hasOss,
  parseDataUrlImage,
  uploadDataUrlImage,
  uploadBufferToOss,
  generateObjectKey,
  getPublicBaseUrl,
  resolveOssDisplayUrl,
};
