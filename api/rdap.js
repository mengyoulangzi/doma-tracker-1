// GET /api/rdap?domain=example.xyz — proxy RDAP lookup, có cache.
// Trả { domain, registered, status, expires, registrar } — registered=null nghĩa là chưa rõ.
module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const domain = String((req.query && req.query.domain) || '').toLowerCase().trim();
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) {
    return res.status(400).json({ error: 'Invalid domain' });
  }
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  try {
    const r = await fetch('https://rdap.org/domain/' + encodeURIComponent(domain), {
      headers: { accept: 'application/rdap+json' },
      redirect: 'follow',
    });
    if (r.status === 404) {
      return res.status(200).json({ domain, registered: false, note: 'RDAP không có bản ghi — có thể còn trống, kiểm chứng ở registrar.' });
    }
    if (!r.ok) return res.status(200).json({ domain, registered: null, note: 'RDAP trả lỗi ' + r.status });
    const j = await r.json();
    const events = Array.isArray(j.events) ? j.events : [];
    const exp = events.find(e => e.eventAction === 'expiration');
    let registrar = null;
    const ent = (j.entities || []).find(e => (e.roles || []).includes('registrar'));
    if (ent && ent.vcardArray && ent.vcardArray[1]) {
      const fn = ent.vcardArray[1].find(v => v[0] === 'fn');
      if (fn) registrar = fn[3];
    }
    return res.status(200).json({
      domain,
      registered: true,
      status: j.status || [],
      expires: exp ? exp.eventDate : null,
      registrar,
    });
  } catch (e) {
    return res.status(200).json({ domain, registered: null, note: 'Không gọi được RDAP.' });
  }
};
