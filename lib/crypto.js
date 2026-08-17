const crypto = require('crypto');

function getKey() {
  const raw = process.env.APP_ENCRYPTION_KEY || 'development-only-change-me';
  return crypto.createHash('sha256').update(raw).digest();
}

function encrypt(value) {
  if (!value) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ['v1', iv.toString('base64url'), tag.toString('base64url'), encrypted.toString('base64url')].join('.');
}

function decrypt(value) {
  if (!value) return '';
  if (!String(value).startsWith('v1.')) return String(value);
  const [, ivB64, tagB64, dataB64] = String(value).split('.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), Buffer.from(ivB64, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64url')), decipher.final()]).toString('utf8');
}

function mask(value, visible = 4) {
  if (!value) return '';
  const s = String(value);
  if (s.length <= visible) return '••••';
  return `••••••••${s.slice(-visible)}`;
}

module.exports = { encrypt, decrypt, mask };
