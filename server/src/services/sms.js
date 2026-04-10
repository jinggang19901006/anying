const SMSClient = require('@alicloud/sms-sdk');
const logger = require('../utils/logger');

function maskPhone(phone) {
  const s = phone ? String(phone) : '';
  if (s.length < 7) return s;
  return `${s.slice(0, 3)}****${s.slice(-4)}`;
}

function isEnabled() {
  return String(process.env.ALIYUN_SMS_ENABLED || '').toLowerCase() === 'true';
}

function getConfig() {
  const accessKeyId = process.env.ALIYUN_ACCESS_KEY_ID;
  const secretAccessKey = process.env.ALIYUN_ACCESS_KEY_SECRET;
  const signName = process.env.ALIYUN_SMS_SIGN_NAME;
  const templateCode = process.env.ALIYUN_SMS_TEMPLATE_CODE;
  const regionId = process.env.ALIYUN_SMS_REGION_ID || 'cn-hangzhou';

  if (!accessKeyId || !secretAccessKey || !signName || !templateCode) {
    return null;
  }
  return { accessKeyId, secretAccessKey, signName, templateCode, regionId };
}

async function sendVerificationCode(phone, code) {
  if (!isEnabled()) {
    logger.info({ event: 'sms_disabled', phone: maskPhone(phone) });
    return { ok: true, provider: 'disabled' };
  }

  const cfg = getConfig();
  if (!cfg) {
    logger.error({ event: 'sms_config_missing' });
    return { ok: false, error: '短信服务未配置' };
  }

  const client = new SMSClient({ accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey });

  try {
    const res = await client.sendSMS({
      PhoneNumbers: String(phone),
      SignName: String(cfg.signName),
      TemplateCode: String(cfg.templateCode),
      TemplateParam: JSON.stringify({ code: String(code) }),
      RegionId: String(cfg.regionId),
    });
    logger.info({ event: 'sms_sent', phone: maskPhone(phone), provider: 'aliyun', request_id: res?.RequestId });
    return { ok: true, provider: 'aliyun', requestId: res?.RequestId };
  } catch (e) {
    logger.error({
      event: 'sms_error',
      phone: maskPhone(phone),
      provider: 'aliyun',
      message: e?.message || String(e),
    });
    return { ok: false, error: '短信发送失败' };
  }
}

module.exports = {
  sendVerificationCode,
};

