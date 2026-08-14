import crypto from 'crypto';
import db from './db.js';
import { notifyAdmin, notifyUser } from './bot.js';

// ── Sozlamalar (merchant hisob ochilgach .env ga yoziladi) ──
const PAYME_MERCHANT_ID = process.env.PAYME_MERCHANT_ID || '';
const PAYME_KEY = process.env.PAYME_KEY || '';
const CLICK_MERCHANT_ID = process.env.CLICK_MERCHANT_ID || '';
const CLICK_SERVICE_ID = process.env.CLICK_SERVICE_ID || '';
const CLICK_SECRET_KEY = process.env.CLICK_SECRET_KEY || '';

export function paymentsConfigured() {
  return Boolean((PAYME_MERCHANT_ID && PAYME_KEY) || (CLICK_MERCHANT_ID && CLICK_SERVICE_ID));
}

// To'lov havolasini yaratish. Merchant sozlanmagan bo'lsa null qaytadi.
export function buildCheckoutUrl(method, payment) {
  const amountTiyin = payment.amount * 100;
  if (method === 'payme' && PAYME_MERCHANT_ID) {
    const params = `m=${PAYME_MERCHANT_ID};ac.payment_id=${payment.id};a=${amountTiyin}`;
    return `https://checkout.paycom.uz/${Buffer.from(params).toString('base64')}`;
  }
  if (method === 'click' && CLICK_MERCHANT_ID && CLICK_SERVICE_ID) {
    return `https://my.click.uz/services/pay?service_id=${CLICK_SERVICE_ID}&merchant_id=${CLICK_MERCHANT_ID}&amount=${payment.amount}&transaction_param=${payment.id}`;
  }
  return null;
}

function markPaid(paymentId, externalId) {
  const p = db.prepare('SELECT * FROM payments WHERE id = ?').get(paymentId);
  if (!p || p.status === 'paid') return p;
  db.prepare('UPDATE payments SET status = ?, external_id = ? WHERE id = ?').run('paid', externalId || null, paymentId);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(p.order_id);
  const newPaid = order.paid_amount + p.amount;
  const newStatus = p.kind === 'deposit' ? 'deposit_paid' : 'completed';
  db.prepare('UPDATE orders SET paid_amount = ?, status = ? WHERE id = ?').run(newPaid, newStatus, order.id);
  if (newStatus === 'completed' && order.editor_id) {
    db.prepare('UPDATE users SET jobs_done = jobs_done + 1 WHERE id = ?').run(order.editor_id);
    notifyUser(order.editor_id, `Buyurtma #${order.id} bo'yicha to'lov yakunlandi. Balansingizga ${order.budget.toLocaleString()} so'm qo'shildi.`);
  }
  notifyAdmin(`To'lov qabul qilindi: #${p.id}, buyurtma #${order.id}, ${p.amount.toLocaleString()} so'm (${p.kind}).`);
  return db.prepare('SELECT * FROM payments WHERE id = ?').get(paymentId);
}

// ── PAYME Merchant API (JSON-RPC) ──
// https://developer.help.paycom.uz/protokol-merchant-api/
export function paymeHandler(req, res) {
  const auth = req.get('Authorization') || '';
  const expected = 'Basic ' + Buffer.from(`Paycom:${PAYME_KEY}`).toString('base64');
  if (!PAYME_KEY || auth !== expected) {
    return res.json({ error: { code: -32504, message: 'Auth failed' } });
  }
  const { method, params, id } = req.body || {};
  const reply = (result) => res.json({ id, result });
  const fail = (code, message) => res.json({ id, error: { code, message } });

  const getPayment = () => {
    const pid = params?.account?.payment_id;
    return pid ? db.prepare('SELECT * FROM payments WHERE id = ?').get(Number(pid)) : null;
  };

  switch (method) {
    case 'CheckPerformTransaction': {
      const p = getPayment();
      if (!p) return fail(-31050, 'Payment not found');
      if (p.amount * 100 !== params.amount) return fail(-31001, 'Incorrect amount');
      return reply({ allow: true });
    }
    case 'CreateTransaction': {
      const p = getPayment();
      if (!p) return fail(-31050, 'Payment not found');
      if (p.external_id && p.external_id !== params.id) return fail(-31050, 'Busy');
      db.prepare('UPDATE payments SET external_id = ? WHERE id = ?').run(params.id, p.id);
      return reply({ create_time: Date.now(), transaction: String(p.id), state: 1 });
    }
    case 'PerformTransaction': {
      const p = db.prepare('SELECT * FROM payments WHERE external_id = ?').get(params.id);
      if (!p) return fail(-31003, 'Transaction not found');
      markPaid(p.id, params.id);
      return reply({ perform_time: Date.now(), transaction: String(p.id), state: 2 });
    }
    case 'CancelTransaction': {
      const p = db.prepare('SELECT * FROM payments WHERE external_id = ?').get(params.id);
      if (!p) return fail(-31003, 'Transaction not found');
      db.prepare('UPDATE payments SET status = ? WHERE id = ?').run('failed', p.id);
      return reply({ cancel_time: Date.now(), transaction: String(p.id), state: -1 });
    }
    case 'CheckTransaction': {
      const p = db.prepare('SELECT * FROM payments WHERE external_id = ?').get(params.id);
      if (!p) return fail(-31003, 'Transaction not found');
      const state = p.status === 'paid' ? 2 : p.status === 'failed' ? -1 : 1;
      return reply({ create_time: 0, perform_time: 0, cancel_time: 0, transaction: String(p.id), state, reason: null });
    }
    default:
      return fail(-32601, 'Method not found');
  }
}

// ── CLICK SHOP API (prepare / complete) ──
// https://docs.click.uz/click-api/
function clickSign({ click_trans_id, service_id, merchant_trans_id, merchant_prepare_id, amount, action, sign_time }) {
  const raw = `${click_trans_id}${service_id}${CLICK_SECRET_KEY}${merchant_trans_id}${merchant_prepare_id || ''}${amount}${action}${sign_time}`;
  return crypto.createHash('md5').update(raw).digest('hex');
}

export function clickHandler(req, res) {
  const b = req.body || {};
  const expectedSign = clickSign(b);
  if (!CLICK_SECRET_KEY || expectedSign !== b.sign_string) {
    return res.json({ error: -1, error_note: 'SIGN CHECK FAILED' });
  }
  const p = db.prepare('SELECT * FROM payments WHERE id = ?').get(Number(b.merchant_trans_id));
  if (!p) return res.json({ error: -5, error_note: 'Payment not found' });
  if (Number(b.amount) !== p.amount) return res.json({ error: -2, error_note: 'Incorrect amount' });

  if (Number(b.action) === 0) { // prepare
    return res.json({
      click_trans_id: b.click_trans_id, merchant_trans_id: b.merchant_trans_id,
      merchant_prepare_id: p.id, error: 0, error_note: 'Success',
    });
  }
  if (Number(b.action) === 1) { // complete
    markPaid(p.id, String(b.click_trans_id));
    return res.json({
      click_trans_id: b.click_trans_id, merchant_trans_id: b.merchant_trans_id,
      merchant_confirm_id: p.id, error: 0, error_note: 'Success',
    });
  }
  return res.json({ error: -3, error_note: 'Action not found' });
}

// Admin/test uchun: to'lovni qo'lda tasdiqlash
export function manualMarkPaid(paymentId) {
  return markPaid(paymentId, 'manual');
}
