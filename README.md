# 811 — SOS Studio

Telegram mini app: video montaj buyurtma platformasi (mijoz + montajchi).

## Tuzilishi

- `index.html`, `style.css`, `app.js`, `config.js` — mini app (frontend). Netlify'da yoki serverning o'zida turadi.
- `server/` — backend: API + Telegram bot (Node.js, Express, grammY, SQLite).

## Ishga tushirish

```bash
cd server
npm install
cp .env.example .env   # BOT_TOKEN, ADMIN_CHAT_ID va boshqalarni to'ldiring
npm start
```

Server `http://localhost:3000` da ishlaydi va mini appni ham o'zi ko'rsatadi.

## Frontend Netlify'da alohida tursa

`config.js` ichida backend manzilini yozing:

```js
window.API_BASE = 'https://sizning-backend-manzilingiz';
```

## .env sozlamalari

| O'zgaruvchi | Tavsif |
| --- | --- |
| `BOT_TOKEN` | @BotFather dan olingan bot tokeni (majburiy) |
| `APP_URL` | Mini app URL (https) — bot menyusiga qo'yiladi |
| `ADMIN_CHAT_ID` | Admin Telegram ID — yechib olish so'rovlari shu odamga boradi |
| `ADMIN_TOKEN` | Admin API uchun maxfiy token (reyting qo'yish, to'lovni qo'lda tasdiqlash) |
| `PAYME_MERCHANT_ID`, `PAYME_KEY` | Payme merchant (ochilgach) |
| `CLICK_MERCHANT_ID`, `CLICK_SERVICE_ID`, `CLICK_SECRET_KEY` | Click merchant (ochilgach) |

## Qanday ishlaydi

- **Portfolio:** montajchi mini appda "+ Ish qo'shish" bosadi. YouTube link qo'ysa — showcase'da YouTube formatda (keng karta, thumbnail, embed player) chiqadi. Yoki videoni botga yuboradi va mini appda biriktiradi — video Telegram orqali stream qilinadi.
- **Showcase:** barcha montajchilarning ishlari kategoriya bo'yicha filtrlanadi. Ismlar anonim (`Editor #123`).
- **Daromad:** real hisob — kutilayotgan (escrow), jami to'langan, yechib olish mumkin bo'lgan balans. "Yechib olish" so'rovi adminga botda boradi (To'landi / Rad etish tugmalari bilan).
- **Editors:** mijoz bo'limida real montajchilar ro'yxati, reytinglari bilan (reyting yo'q bo'lsa "Yangi"). Reytingni admin API orqali qo'yadi.
- **To'lov:** Payme va Click merchant API endpointlari tayyor (`/api/payme`, `/api/click/prepare`, `/api/click/complete`). Merchant hisob ochilgach `.env` to'ldiriladi va checkout havolalari avtomatik ishlaydi. Ungacha buyurtma "to'lov kutilmoqda" holatida saqlanadi va admin xabar oladi.

## Admin API

```bash
# Montajchiga reyting qo'yish (0-10)
curl -X POST https://server/api/admin/editors/<telegram_id>/rating \
  -H "X-Admin-Token: $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"rating": 8.5}'

# To'lovni qo'lda tasdiqlash (masalan, karta o'tkazma bo'lsa)
curl -X POST https://server/api/admin/payments/<payment_id>/mark-paid \
  -H "X-Admin-Token: $ADMIN_TOKEN"
```
