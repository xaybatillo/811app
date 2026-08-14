import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { InlineKeyboard } from 'grammy';
import db from './db.js';
import { authMiddleware } from './auth.js';
import { startBot, notifyAdmin, notifyUser } from './bot.js';
import { paymeHandler, clickHandler, buildCheckoutUrl, paymentsConfigured, manualMarkPaid } from './payments.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(cors());
app.use(express.json());

// Frontend (mini app) statik fayllari
app.use(express.static(path.join(__dirname, '..')));

const BOT_TOKEN = process.env.BOT_TOKEN || '';
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';

function extractYoutubeId(url) {
  if (!url) return null;
  const m = String(url).match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

function portfolioPublic(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    video_type: row.video_type,
    youtube_id: row.youtube_id,
    price: row.price,
    editor: `#${row.editor_id % 1000}`, // anonim
    video_url: row.video_type === 'telegram' ? `/api/video/${row.id}` : null,
    created_at: row.created_at,
  };
}

// ── SHOWCASE ──
app.get('/api/showcase', (req, res) => {
  const cat = req.query.cat;
  const rows = cat && cat !== 'ALL'
    ? db.prepare('SELECT * FROM portfolio WHERE category = ? ORDER BY id DESC').all(cat)
    : db.prepare('SELECT * FROM portfolio ORDER BY id DESC').all();
  res.json(rows.map(portfolioPublic));
});

// ── EDITORS (mijoz uchun ro'yxat) ──
app.get('/api/editors', (req, res) => {
  const rows = db.prepare(`
    SELECT u.id, u.rating, u.jobs_done,
           (SELECT COUNT(*) FROM portfolio p WHERE p.editor_id = u.id) AS works
    FROM users u WHERE u.is_editor = 1 ORDER BY u.rating DESC NULLS LAST, works DESC
  `).all();
  res.json(rows.map((r) => ({
    id: r.id,
    name: `Editor #${r.id % 1000}`,
    rating: r.rating,          // null => "Yangi"
    jobs_done: r.jobs_done,
    works: r.works,
  })));
});

// ── ME ──
app.get('/api/me', authMiddleware, (req, res) => {
  res.json({
    id: req.user.id,
    first_name: req.user.first_name,
    is_editor: Boolean(req.user.is_editor),
    rating: req.user.rating,
    jobs_done: req.user.jobs_done,
  });
});

app.post('/api/me/editor', authMiddleware, (req, res) => {
  db.prepare('UPDATE users SET is_editor = 1 WHERE id = ?').run(req.user.id);
  res.json({ ok: true });
});

// ── PORTFOLIO (montajchi) ──
app.get('/api/my/portfolio', authMiddleware, (req, res) => {
  const rows = db.prepare('SELECT * FROM portfolio WHERE editor_id = ? ORDER BY id DESC').all(req.user.id);
  res.json(rows.map(portfolioPublic));
});

app.get('/api/my/uploads/latest', authMiddleware, (req, res) => {
  const row = db.prepare('SELECT id, duration, created_at FROM uploads WHERE user_id = ? AND used = 0 ORDER BY id DESC LIMIT 1').get(req.user.id);
  res.json(row || null);
});

app.post('/api/portfolio', authMiddleware, (req, res) => {
  const { title, category, price, youtube_url, use_last_upload } = req.body || {};
  const cats = ['REELS', 'ADS', 'YOUTUBE', 'CINEMATIC', 'MOTION', 'PODCAST'];
  if (!title || !cats.includes(category)) return res.status(400).json({ error: 'title/category noto\'g\'ri' });

  db.prepare('UPDATE users SET is_editor = 1 WHERE id = ?').run(req.user.id);

  const ytId = extractYoutubeId(youtube_url);
  if (ytId) {
    const info = db.prepare(`
      INSERT INTO portfolio (editor_id, title, category, video_type, youtube_id, price)
      VALUES (?, ?, ?, 'youtube', ?, ?)
    `).run(req.user.id, title, category, ytId, price || null);
    return res.json(portfolioPublic(db.prepare('SELECT * FROM portfolio WHERE id = ?').get(info.lastInsertRowid)));
  }

  if (use_last_upload) {
    const up = db.prepare('SELECT * FROM uploads WHERE user_id = ? AND used = 0 ORDER BY id DESC LIMIT 1').get(req.user.id);
    if (!up) return res.status(400).json({ error: 'Botga video yuborilmagan. Avval @botga video yuboring.' });
    const info = db.prepare(`
      INSERT INTO portfolio (editor_id, title, category, video_type, tg_file_id, price)
      VALUES (?, ?, ?, 'telegram', ?, ?)
    `).run(req.user.id, title, category, up.tg_file_id, price || null);
    db.prepare('UPDATE uploads SET used = 1 WHERE id = ?').run(up.id);
    return res.json(portfolioPublic(db.prepare('SELECT * FROM portfolio WHERE id = ?').get(info.lastInsertRowid)));
  }

  return res.status(400).json({ error: 'YouTube link yoki botga yuborilgan video kerak' });
});

app.delete('/api/portfolio/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM portfolio WHERE id = ? AND editor_id = ?').run(Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

// Telegram videoni streaming-proxy qilish (token yashirin qoladi)
app.get('/api/video/:id', async (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM portfolio WHERE id = ?').get(Number(req.params.id));
    if (!row || row.video_type !== 'telegram' || !BOT_TOKEN) return res.status(404).end();
    const fr = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${row.tg_file_id}`);
    const fj = await fr.json();
    if (!fj.ok) return res.status(404).end();
    const fileUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${fj.result.file_path}`;
    const vr = await fetch(fileUrl, { headers: req.headers.range ? { Range: req.headers.range } : {} });
    res.status(vr.status);
    for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
      const v = vr.headers.get(h);
      if (v) res.setHeader(h, v);
    }
    if (!vr.headers.get('content-type')) res.setHeader('content-type', 'video/mp4');
    const { Readable } = await import('stream');
    Readable.fromWeb(vr.body).pipe(res);
  } catch (e) {
    console.error('video proxy:', e.message);
    res.status(500).end();
  }
});

// ── ORDERS ──
app.post('/api/orders', authMiddleware, (req, res) => {
  const { video_type, deadline_hours, tags, budget, editor_id } = req.body || {};
  if (!video_type || !deadline_hours || !budget) return res.status(400).json({ error: 'maydonlar to\'liq emas' });
  const info = db.prepare(`
    INSERT INTO orders (client_id, editor_id, video_type, deadline_hours, tags, budget)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(req.user.id, editor_id || null, video_type, Number(deadline_hours), JSON.stringify(tags || []), Number(budget));
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(info.lastInsertRowid);
  notifyAdmin(`Yangi buyurtma #${order.id}\nTuri: ${video_type}\nMuddat: ${deadline_hours} soat\nBudjet: ${Number(budget).toLocaleString()} so'm\nMijoz: ${req.user.first_name} (@${req.user.username || '-'})`);
  res.json(order);
});

app.get('/api/my/orders', authMiddleware, (req, res) => {
  res.json(db.prepare('SELECT * FROM orders WHERE client_id = ? ORDER BY id DESC').all(req.user.id));
});

app.get('/api/editor/orders', authMiddleware, (req, res) => {
  res.json(db.prepare('SELECT * FROM orders WHERE editor_id = ? ORDER BY id DESC').all(req.user.id));
});

// ── TO'LOV ──
app.post('/api/orders/:id/pay', authMiddleware, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND client_id = ?').get(Number(req.params.id), req.user.id);
  if (!order) return res.status(404).json({ error: 'buyurtma topilmadi' });
  const { method, kind } = req.body || {}; // kind: deposit (20%) | final (80%)
  const amount = kind === 'final' ? Math.round(order.budget * 0.8) : Math.round(order.budget * 0.2);
  const info = db.prepare('INSERT INTO payments (order_id, method, kind, amount) VALUES (?, ?, ?, ?)')
    .run(order.id, method || null, kind || 'deposit', amount);
  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(info.lastInsertRowid);
  const url = buildCheckoutUrl(method, payment);
  if (!url) {
    notifyAdmin(`To'lov kutilmoqda (qo'lda): payment #${payment.id}, buyurtma #${order.id}, ${amount.toLocaleString()} so'm, usul: ${method}.`);
    return res.json({ payment_id: payment.id, checkout_url: null, configured: paymentsConfigured(), amount });
  }
  res.json({ payment_id: payment.id, checkout_url: url, configured: true, amount });
});

// ── DAROMAD (montajchi) ──
app.get('/api/my/earnings', authMiddleware, (req, res) => {
  const uid = req.user.id;
  const pending = db.prepare(`
    SELECT COALESCE(SUM(paid_amount), 0) AS s FROM orders
    WHERE editor_id = ? AND status IN ('deposit_paid', 'in_progress', 'demo')
  `).get(uid).s;
  const totalPaid = db.prepare(`
    SELECT COALESCE(SUM(budget), 0) AS s FROM orders WHERE editor_id = ? AND status = 'completed'
  `).get(uid).s;
  const withdrawn = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS s FROM withdrawals WHERE editor_id = ? AND status = 'paid'
  `).get(uid).s;
  const pendingWd = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS s FROM withdrawals WHERE editor_id = ? AND status = 'pending'
  `).get(uid).s;
  res.json({
    rating: req.user.rating,
    pending,                       // kutilyotgan (escrow)
    total_paid: totalPaid,         // jami to'langan
    withdrawn,
    balance: Math.max(0, totalPaid - withdrawn - pendingWd), // yechib olish mumkin
  });
});

// ── YECHIB OLISH ──
app.post('/api/withdrawals', authMiddleware, (req, res) => {
  const { amount, card_number } = req.body || {};
  const amt = Number(amount);
  if (!amt || amt < 1000 || !card_number || String(card_number).replace(/\D/g, '').length !== 16) {
    return res.status(400).json({ error: 'Summa yoki karta raqami noto\'g\'ri' });
  }
  const totalPaid = db.prepare(`SELECT COALESCE(SUM(budget), 0) AS s FROM orders WHERE editor_id = ? AND status = 'completed'`).get(req.user.id).s;
  const out = db.prepare(`SELECT COALESCE(SUM(amount), 0) AS s FROM withdrawals WHERE editor_id = ? AND status IN ('paid', 'pending')`).get(req.user.id).s;
  const balance = totalPaid - out;
  if (amt > balance) return res.status(400).json({ error: `Balans yetarli emas (mavjud: ${balance.toLocaleString()} so'm)` });

  const info = db.prepare('INSERT INTO withdrawals (editor_id, amount, card_number) VALUES (?, ?, ?)')
    .run(req.user.id, amt, String(card_number));
  const kb = new InlineKeyboard()
    .text('To\'landi', `wd:approve:${info.lastInsertRowid}`)
    .text('Rad etish', `wd:reject:${info.lastInsertRowid}`);
  notifyAdmin(
    `Yechib olish so'rovi #${info.lastInsertRowid}\nMontajchi: ${req.user.first_name} (@${req.user.username || '-'}, id ${req.user.id})\nSumma: ${amt.toLocaleString()} so'm\nKarta: ${card_number}`,
    kb
  );
  res.json({ ok: true, id: info.lastInsertRowid });
});

app.get('/api/my/withdrawals', authMiddleware, (req, res) => {
  res.json(db.prepare('SELECT id, amount, status, created_at FROM withdrawals WHERE editor_id = ? ORDER BY id DESC').all(req.user.id));
});

// ── To'lov provayder callbacklari ──
app.post('/api/payme', paymeHandler);
app.post('/api/click/prepare', clickHandler);
app.post('/api/click/complete', clickHandler);

// ── Admin (test/qo'lda boshqarish) ──
app.post('/api/admin/payments/:id/mark-paid', (req, res) => {
  if (!ADMIN_TOKEN || req.get('X-Admin-Token') !== ADMIN_TOKEN) return res.status(403).json({ error: 'forbidden' });
  res.json(manualMarkPaid(Number(req.params.id)));
});

app.post('/api/admin/editors/:id/rating', (req, res) => {
  if (!ADMIN_TOKEN || req.get('X-Admin-Token') !== ADMIN_TOKEN) return res.status(403).json({ error: 'forbidden' });
  const rating = Number(req.body?.rating);
  if (!(rating >= 0 && rating <= 10)) return res.status(400).json({ error: 'rating 0-10' });
  db.prepare('UPDATE users SET rating = ? WHERE id = ?').run(rating, Number(req.params.id));
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`811 server: http://localhost:${PORT}`));
startBot();
