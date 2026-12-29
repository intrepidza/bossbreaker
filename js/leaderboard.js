// Fastest kills, kept in Supabase. The key is the public one, made to be shipped in a page;
// what visitors may do is decided by the table rules in supabase/leaderboard.sql, replays.sql and bosses.sql. Each boss has a top ten of his own.
const URL_ = 'https://dlsculbrnzdonhfgcmgs.supabase.co', KEY = 'sb_publishable_Wxb9pZDklMQbAqlhfaeA7w_qVxd1VDN', TABLE = 'boss_times';
export const TOP = 10;
export const net = { blocked: false }; // some hosts (claude.ai pages) forbid any outside connection, so retrying is pointless
addEventListener('securitypolicyviolation', e => { if (e.blockedURI.startsWith(URL_) || URL_.startsWith(e.blockedURI)) net.blocked = true; });

const call = (query, opt) => ask(TABLE + query, opt);
async function ask(path, opt = {}, patience = 8000) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), patience);
  try {
    const r = await fetch(`${URL_}/rest/v1/${path}`, { ...opt, signal: stop.signal, headers: { apikey: KEY, 'Content-Type': 'application/json', ...opt.headers } });
    if (!r.ok) { const e = new Error(`leaderboard ${r.status}`); e.status = r.status; throw e; }
    return { rows: await r.json(), total: +(r.headers.get('content-range') || '').split('/')[1] || 0 };
  } finally { clearTimeout(timer); }
}
export const cleanName = s => s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
// Until bosses.sql has been run the table knows only Skarn, and refuses the word boss: his list then works as it always did, and the others say they are not open yet
async function per(boss, ask) { try { return await ask(true); } catch (e) { if (e.status !== 400) throw e; if (boss !== 'skarn') { e.closed = true; throw e; } return ask(false); } }
const of = (boss, known) => known ? `&boss=eq.${boss}` : '';
export const fastest = boss => per(boss, async k => (await call(`?select=id,name,time_ms${of(boss, k)}&order=time_ms.asc,id.asc&limit=${TOP}`)).rows);
export const submit = (name, ms, boss) => per(boss, async k => { // -> { id, rank }
  const { rows: [row] } = await call('?select=id,time_ms', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ name, time_ms: ms, ...k && { boss } }) });
  let rank = 0; try { rank = (await call(`?select=id${of(boss, k)}&time_ms=lt.${ms}&limit=1`, { headers: { Prefer: 'count=exact' } })).total + 1; } catch { /* saved; the place is a nicety */ }
  return { id: row.id, rank };
});
// ---------- replays of the fastest ----------
// id of the time -> the version of the game that can play it. None at all if the table has not been made yet
export const replays = async () => new Map((await ask('boss_replays?select=time_id,kind&limit=90')).rows.map(r => [r.time_id, r.kind]));
export async function fetchReplay(id) { const { rows: [row] } = await ask(`boss_replays?select=data&time_id=eq.${+id}`, {}, 40000); if (!row) throw new Error('That replay is gone.'); return new Blob([Uint8Array.from(atob(row.data), c => c.charCodeAt(0))]); }
export async function keepReplay(id, kind, blob) { // true if the database wanted it
  const b = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 24576) s += btoa(String.fromCharCode(...b.subarray(i, i + 24576))); /* a multiple of three, so the pieces join up */ if (s.length > 6e6) return false;
  return (await ask('rpc/save_replay', { method: 'POST', body: JSON.stringify({ p_time: id, p_kind: kind, p_data: s }) }, 60000)).rows === true;
}
export const clock = ms => { const c = Math.floor(ms / 10); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
