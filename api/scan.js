// GET /api/scan — cron hằng ngày (xem vercel.json), bảo vệ bằng CRON_SECRET.
// Quét watchlist (env SCAN_WATCHLIST, cách nhau bằng dấu phẩy) qua RDAP + DNS-over-HTTPS,
// chấm điểm minh bạch, lưu vào bảng opportunities nếu có DATABASE_URL, báo Telegram nếu có tên điểm cao còn trống.
const TLD_HEAT = { '.com': 100, '.ai': 92, '.io': 85, '.xyz': 82, '.agent': 78, '.art': 70, '.bond': 66, '.fun': 62, '.store': 58, '.net': 55, '.org': 52, '.cyou': 48 };
const KEYWORDS = ['crypto', 'bitcoin', 'coin', 'domain', 'agent', 'pay', 'ai', 'hub', 'lab', 'verse', 'credit', 'assets', 'rank'];

function scoreDomain(name) {
  const base = name.slice(0, name.indexOf('.'));
  const tld = name.slice(name.indexOf('.'));
  const len = base.length;
  const length = len <= 4 ? 100 : len <= 6 ? 92 : len <= 8 ? 82 : len <= 10 ? 70 : len <= 13 ? 56 : 42;
  const vowels = (base.match(/[aeiou]/g) || []).length;
  let read = 62 + (vowels >= 2 ? 14 : vowels === 0 ? -22 : 0) - (/\d/.test(base) ? 8 : 0) - (base.includes('-') ? 16 : 0);
  read = Math.max(5, Math.min(100, read));
  const hits = KEYWORDS.filter(k => base.includes(k));
  const kw = hits.length ? Math.min(100, 58 + hits.length * 18) : 30;
  const heat = TLD_HEAT[tld] || 45;
  return Math.round(length * .3 + read * .25 + kw * .25 + heat * .2);
}

async function checkDomain(name) {
  // Ưu tiên RDAP; nếu RDAP không rõ thì hỏi DNS-over-HTTPS.
  try {
    const r = await fetch('https://rdap.org/domain/' + encodeURIComponent(name), { headers: { accept: 'application/rdap+json' } });
    if (r.status === 404) return 'available';
    if (r.ok) return 'registered';
  } catch (e) { /* rơi xuống DNS */ }
  try {
    const r = await fetch('https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(name) + '&type=A',
      { headers: { accept: 'application/dns-json' } });
    const j = await r.json();
    if (j.Status === 3) return 'available';
    if (j.Status === 0 && j.Answer && j.Answer.length) return 'registered';
  } catch (e) { /* unknown */ }
  return 'unknown';
}

module.exports = async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  if (secret && auth !== 'Bearer ' + secret) return res.status(401).json({ error: 'Unauthorized' });

  const watch = (process.env.SCAN_WATCHLIST || 'agenthub.xyz,getagent.bond,orbitpay.xyz,domainverse.art')
    .split(',').map(s => s.trim().toLowerCase()).filter(s => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s))
    .slice(0, 200);

  const results = [];
  for (const name of watch) {
    const status = await checkDomain(name);
    results.push({ name, status, score: scoreDomain(name) });
  }

  let stored = false;
  if (process.env.DATABASE_URL) {
    try {
      const { Client } = require('pg');
      const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
      await client.connect();
      for (const r of results) {
        await client.query(
          `INSERT INTO opportunities (domain, status, score, source, checked_at)
           VALUES ($1,$2,$3,'cron-scan',now())
           ON CONFLICT (domain) DO UPDATE SET status=EXCLUDED.status, score=EXCLUDED.score, checked_at=now()`,
          [r.name, r.status, r.score]
        );
      }
      await client.end();
      stored = true;
    } catch (e) { stored = false; }
  }

  const hot = results.filter(r => r.status === 'available' && r.score >= 75);
  if (hot.length && process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    try {
      await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: process.env.TELEGRAM_CHAT_ID,
          text: '🎯 Radar: tên có thể còn trống, điểm cao:\n' + hot.map(r => `${r.name} (${r.score}/100)`).join('\n') + '\nKiểm chứng lại ở registrar trước khi mua.',
        }),
      });
    } catch (e) { /* bỏ qua */ }
  }

  return res.status(200).json({ ok: true, checked: results.length, stored, results });
};
