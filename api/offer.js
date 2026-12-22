// POST /api/offer — nhận đề nghị mua tên miền.
// Lưu vào Postgres nếu có DATABASE_URL; báo Telegram nếu có TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID.
// Không có DATABASE_URL thì trả 501 để front-end dùng fallback Telegram/email.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOMAIN_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

async function notifyTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
  } catch (e) { /* thông báo lỗi không được làm hỏng request chính */ }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { domain, name, email, amount, message } = req.body || {};
  if (!domain || !DOMAIN_RE.test(String(domain))) return res.status(400).json({ error: 'Invalid domain' });
  if (!name || String(name).length > 120) return res.status(400).json({ error: 'Invalid name' });
  if (!email || !EMAIL_RE.test(String(email))) return res.status(400).json({ error: 'Invalid email' });
  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0 || amt > 100000000) return res.status(400).json({ error: 'Invalid amount' });

  if (!process.env.DATABASE_URL) {
    return res.status(501).json({ error: 'Backend chưa cấu hình DATABASE_URL. Xem README để deploy.' });
  }
  let Client;
  try { ({ Client } = require('pg')); }
  catch (e) { return res.status(501).json({ error: 'Thiếu package pg. Chạy npm install (xem package.json).' }); }

  const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    await client.query(
      'INSERT INTO offers (domain, buyer_name, buyer_email, amount_usd, message) VALUES ($1,$2,$3,$4,$5)',
      [String(domain).toLowerCase(), String(name), String(email), amt, String(message || '').slice(0, 1000)]
    );
  } catch (e) {
    return res.status(500).json({ error: 'Không lưu được đề nghị. Kiểm tra bảng offers (db/schema.sql).' });
  } finally {
    try { await client.end(); } catch (e) {}
  }
  await notifyTelegram(`💰 Offer mới: ${domain} — $${amt}\nTừ: ${name} <${email}>\n${message || ''}`);
  return res.status(200).json({ ok: true });
};
