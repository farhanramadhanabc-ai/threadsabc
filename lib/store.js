const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { encrypt, decrypt, mask } = require('./crypto');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

const initial = {
  settings: { timezone: 'Asia/Jakarta', language: 'id', geminiKey: '', geminiModel: 'gemini-3.6-flash' },
  accounts: [],
  posts: [],
  schedules: []
};

function ensure() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2));
}
function read() {
  ensure();
  try { return { ...initial, ...JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) }; }
  catch { return structuredClone(initial); }
}
function write(data) {
  ensure();
  const tmp = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DATA_FILE);
  return data;
}
function id(prefix) { return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`; }

function publicSettings() {
  const db = read();
  return {
    timezone: db.settings.timezone,
    language: db.settings.language,
    geminiModel: db.settings.geminiModel,
    geminiConfigured: Boolean(db.settings.geminiKey),
    geminiKeyMasked: db.settings.geminiKey ? mask(decrypt(db.settings.geminiKey)) : ''
  };
}
function saveSettings(patch) {
  const db = read();
  if ('timezone' in patch) db.settings.timezone = patch.timezone || 'Asia/Jakarta';
  if ('language' in patch) db.settings.language = patch.language || 'id';
  if ('geminiModel' in patch) db.settings.geminiModel = patch.geminiModel || 'gemini-3.6-flash';
  if (patch.geminiKey) db.settings.geminiKey = encrypt(patch.geminiKey);
  if (patch.clearGeminiKey) db.settings.geminiKey = '';
  write(db); return publicSettings();
}
function getGeminiSecret() { const db = read(); return db.settings.geminiKey ? decrypt(db.settings.geminiKey) : ''; }
function getGeminiModel() { return read().settings.geminiModel || 'gemini-3.6-flash'; }

function listAccounts(includeSecret = false) {
  return read().accounts.map(a => ({
    id: a.id, username: a.username, userId: a.userId, name: a.name || '', active: a.active !== false,
    createdAt: a.createdAt, tokenMasked: mask(decrypt(a.token)), ...(includeSecret ? { token: decrypt(a.token) } : {})
  }));
}
function addAccount({ username, userId, name, token }) {
  const db = read();
  const found = db.accounts.find(a => a.userId === userId);
  const row = { id: found?.id || id('acct'), username, userId, name: name || '', token: encrypt(token), active: true, createdAt: found?.createdAt || new Date().toISOString() };
  if (found) Object.assign(found, row); else db.accounts.push(row);
  write(db); return { ...row, token: undefined, tokenMasked: mask(token) };
}
function removeAccount(accountId) { const db = read(); db.accounts = db.accounts.filter(a => a.id !== accountId); write(db); }
function getAccount(accountId) { return listAccounts(true).find(a => a.id === accountId); }

function addPost(post) {
  const db = read();
  const row = { id: id('post'), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), status: post.status || 'queued', attempts: 0, ...post };
  db.posts.unshift(row); write(db); return row;
}
function updatePost(postId, patch) { const db = read(); const p = db.posts.find(x => x.id === postId); if (!p) return null; Object.assign(p, patch, { updatedAt: new Date().toISOString() }); write(db); return p; }
function listPosts(limit = 100) { return read().posts.slice(0, limit); }
function duePosts(now = new Date()) { return read().posts.filter(p => p.status === 'scheduled' && p.scheduledAt && new Date(p.scheduledAt) <= now).slice(0, 20); }

module.exports = { publicSettings, saveSettings, getGeminiSecret, getGeminiModel, listAccounts, addAccount, removeAccount, getAccount, addPost, updatePost, listPosts, duePosts, read };
