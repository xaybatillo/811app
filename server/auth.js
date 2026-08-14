import crypto from 'crypto';
import db from './db.js';

const BOT_TOKEN = process.env.BOT_TOKEN || '';

export function verifyInitData(initData) {
  if (!initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');

  const dataCheckString = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const computed = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  if (computed !== hash) return null;

  const authDate = Number(params.get('auth_date') || 0);
  if (Date.now() / 1000 - authDate > 60 * 60 * 24) return null; // 24h

  try {
    return JSON.parse(params.get('user') || 'null');
  } catch {
    return null;
  }
}

// Express middleware: attaches req.user (upserted into DB)
export function authMiddleware(req, res, next) {
  const initData = req.get('X-Telegram-Init-Data') || '';
  let tgUser = verifyInitData(initData);

  // Dev fallback (faqat BOT_TOKEN yo'q bo'lsa yoki DEV_MODE)
  if (!tgUser && (process.env.DEV_MODE === '1' || !BOT_TOKEN)) {
    tgUser = { id: 1, first_name: 'Dev', username: 'dev_user' };
  }

  if (!tgUser) return res.status(401).json({ error: 'unauthorized' });

  db.prepare(`
    INSERT INTO users (id, first_name, username) VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET first_name = excluded.first_name, username = excluded.username
  `).run(tgUser.id, tgUser.first_name || '', tgUser.username || '');

  req.user = db.prepare('SELECT * FROM users WHERE id = ?').get(tgUser.id);
  next();
}
