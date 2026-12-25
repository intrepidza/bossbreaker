// Fastest kills, kept in Supabase. The key is the public one, made to be shipped in a page;
// what visitors may do is decided by the table rules in supabase/leaderboard.sql.
const URL_ = 'https://dlsculbrnzdonhfgcmgs.supabase.co', KEY = 'sb_publishable_Wxb9pZDklMQbAqlhfaeA7w_qVxd1VDN', TABLE = 'boss_times';
export const TOP = 10;
export const net = { blocked: false }; // some hosts (claude.ai pages) forbid any outside connection, so retrying is pointless
addEventListener('securitypolicyviolation', e => { if (e.blockedURI.startsWith(URL_) || URL_.startsWith(e.blockedURI)) net.blocked = true; });

async function call(query, opt = {}) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
  try {
    const r = await fetch(`${URL_}/rest/v1/${TABLE}${query}`, { ...opt, signal: stop.signal, headers: { apikey: KEY, 'Content-Type': 'application/json', ...opt.headers } });
    if (!r.ok) { const e = new Error(`leaderboard ${r.status}`); e.status = r.status; throw e; }
    return { rows: await r.json(), total: +(r.headers.get('content-range') || '').split('/')[1] || 0 };
  } finally { clearTimeout(timer); }
}
export const cleanName = s => s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
export const fastest = async () => (await call(`?select=id,name,time_ms&order=time_ms.asc,id.asc&limit=${TOP}`)).rows;
export async function submit(name, ms) { // -> { id, rank }
  const { rows: [row] } = await call('?select=id,time_ms', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ name, time_ms: ms }) });
  let rank = 0; try { rank = (await call(`?select=id&time_ms=lt.${ms}&limit=1`, { headers: { Prefer: 'count=exact' } })).total + 1; } catch { /* saved; the place is a nicety */ }
  return { id: row.id, rank };
}
export const clock = ms => { const c = Math.floor(ms / 10); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
