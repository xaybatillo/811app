import { Bot, InlineKeyboard } from 'grammy';
import db from './db.js';

const BOT_TOKEN = process.env.BOT_TOKEN || '';
const APP_URL = process.env.APP_URL || ''; // mini app URL (https)
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID || '';

export let bot = null;

export function notifyAdmin(text, keyboard) {
  if (!bot || !ADMIN_CHAT_ID) return;
  bot.api.sendMessage(ADMIN_CHAT_ID, text, {
    parse_mode: 'HTML',
    reply_markup: keyboard,
  }).catch((e) => console.error('notifyAdmin:', e.message));
}

export function notifyUser(userId, text) {
  if (!bot) return;
  bot.api.sendMessage(userId, text, { parse_mode: 'HTML' })
    .catch((e) => console.error('notifyUser:', e.message));
}

export function startBot() {
  if (!BOT_TOKEN) {
    console.log('BOT_TOKEN yo\'q — bot ishga tushmadi (faqat API rejimi).');
    return;
  }
  bot = new Bot(BOT_TOKEN);

  bot.command('start', async (ctx) => {
    const kb = APP_URL
      ? new InlineKeyboard().webApp('811 Mini App ochish', APP_URL)
      : undefined;
    await ctx.reply(
      '<b>811 — SOS STUDIO</b>\n\n' +
      'Video montaj buyurtma platformasi.\n\n' +
      'Mijoz: buyurtma bering, showcase ko\'ring.\n' +
      'Montajchi: portfolio yuklang, buyurtma oling, daromad qiling.\n\n' +
      'Portfolio uchun videoni shu botga yuboring — mini appda "Ish qo\'shish" orqali biriktirasiz.',
      { parse_mode: 'HTML', reply_markup: kb }
    );
    db.prepare(`
      INSERT INTO users (id, first_name, username) VALUES (?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET first_name = excluded.first_name, username = excluded.username
    `).run(ctx.from.id, ctx.from.first_name || '', ctx.from.username || '');
  });

  bot.command('editor', async (ctx) => {
    db.prepare(`
      INSERT INTO users (id, first_name, username, is_editor) VALUES (?, ?, ?, 1)
      ON CONFLICT(id) DO UPDATE SET is_editor = 1
    `).run(ctx.from.id, ctx.from.first_name || '', ctx.from.username || '');
    await ctx.reply('Siz montajchi sifatida ro\'yxatdan o\'tdingiz. Endi mini appda Montajchi bo\'limidan foydalanishingiz mumkin.');
  });

  // Video yuborilsa — uploads jadvaliga saqlanadi, mini appda biriktiriladi
  bot.on(['message:video', 'message:document'], async (ctx) => {
    const video = ctx.message.video;
    const doc = ctx.message.document;
    const fileId = video ? video.file_id : (doc && doc.mime_type && doc.mime_type.startsWith('video/') ? doc.file_id : null);
    if (!fileId) {
      await ctx.reply('Faqat video fayl qabul qilinadi.');
      return;
    }
    db.prepare(`
      INSERT INTO users (id, first_name, username) VALUES (?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `).run(ctx.from.id, ctx.from.first_name || '', ctx.from.username || '');
    db.prepare('INSERT INTO uploads (user_id, tg_file_id, duration) VALUES (?, ?, ?)')
      .run(ctx.from.id, fileId, video ? video.duration : null);
    const kb = APP_URL
      ? new InlineKeyboard().webApp('Portfolio\'ga qo\'shish', APP_URL)
      : undefined;
    await ctx.reply(
      'Video qabul qilindi! Endi mini appda Montajchi > Portfolio > "+ Ish qo\'shish" bo\'limidan uni biriktiring.',
      { reply_markup: kb }
    );
  });

  // Admin: yechib olishni tasdiqlash / rad etish
  bot.callbackQuery(/^wd:(approve|reject):(\d+)$/, async (ctx) => {
    if (String(ctx.from.id) !== String(ADMIN_CHAT_ID)) {
      await ctx.answerCallbackQuery({ text: 'Faqat admin uchun.' });
      return;
    }
    const [, action, idStr] = ctx.match;
    const wd = db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(Number(idStr));
    if (!wd || wd.status !== 'pending') {
      await ctx.answerCallbackQuery({ text: 'Topilmadi yoki allaqachon hal qilingan.' });
      return;
    }
    const status = action === 'approve' ? 'paid' : 'rejected';
    db.prepare('UPDATE withdrawals SET status = ? WHERE id = ?').run(status, wd.id);
    await ctx.answerCallbackQuery({ text: status === 'paid' ? 'To\'landi deb belgilandi' : 'Rad etildi' });
    await ctx.editMessageText(
      ctx.callbackQuery.message.text + '\n\n' + (status === 'paid' ? 'TO\'LANDI' : 'RAD ETILDI'),
    );
    notifyUser(wd.editor_id, status === 'paid'
      ? `Yechib olish so'rovingiz (${wd.amount.toLocaleString()} so'm) to'landi.`
      : `Yechib olish so'rovingiz (${wd.amount.toLocaleString()} so'm) rad etildi. Admin bilan bog'laning.`);
  });

  bot.catch((err) => console.error('Bot xatosi:', err.message));
  bot.start();
  console.log('Bot ishga tushdi (long polling).');

  if (APP_URL) {
    bot.api.setChatMenuButton({
      menu_button: { type: 'web_app', text: '811 App', web_app: { url: APP_URL } },
    }).catch((e) => console.error('setChatMenuButton:', e.message));
  }
}
