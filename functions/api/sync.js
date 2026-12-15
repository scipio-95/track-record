// Sync codes for Track Record: link your own devices (phone, laptop) without accounts.
//   POST   /api/sync              body {keys}        -> { code, doc }   create a new code holding this device's progress
//   GET    /api/sync?code=X                          -> { doc }         read the progress stored under a code
//   PUT    /api/sync?code=X       body {keys}        -> { doc }         merge changes (newest wins, key by key)
//   DELETE /api/sync?code=X                          -> { ok }          delete the stored copy
// doc = { keys: { <localStorage key>: { t: <ms>, v: <string> } }, at: <ms> }
// Needs a KV namespace bound as SYNC. Reused from Specula (scipio-95/markets-dashboard).
// The client does the clever merging (best stars per lesson, XP kept per device) so this stays a dumb store.
// Codes are three random words plus a number (about 1.6 billion combinations); wrong codes are answered slowly.
const WORDS = ('amber anchor apple arch arrow aspen atlas autumn badge bamboo banner barley basil beacon bear beetle birch bison blaze bloom bluff bolt bonsai border bramble brass breeze brick bridge brook bronze cabin cactus camel canal candle canyon cape cargo cedar cellar chalk charm cherry chess cider cinder citrus cliff clover cobalt comet copper coral cosmos cotton crane crater crest crown crystal cypress dahlia dawn delta desert dingo dolphin dove dragon drift dune eagle ember emerald falcon fern ferry fig finch fjord flame flint forest fossil fox frost galaxy garnet gecko geyser ginger glacier glade granite grove gull harbor hawk hazel heron hickory hollow honey horizon ibis indigo iris island ivory jade jasper jetty juniper kelp kestrel kiwi lagoon lantern larch lark lava lemon lilac lime linden lotus lynx magnet mango maple marble marlin meadow mesa meteor mint mist monsoon moss nectar nebula nickel oak oasis ocean olive onyx opal orbit orchid osprey otter oyster palm panda papaya pearl pebble pepper petal phoenix pine plume polar poppy prairie prism puffin quartz quill raven reef ridge river robin ruby saffron sage salmon sapphire satin savanna sequoia shadow shore sienna silver slate sparrow spruce squall stone storm summit swallow tango teal thistle thunder tide tiger timber topaz tulip tundra umber valley velvet violet walnut willow wren yarrow zephyr zinc').split(' ');
const KEYOK = /^[a-z0-9_]{1,24}$/;
const MAXB = 256 * 1024;
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const pick = n => { const a = new Uint32Array(n); crypto.getRandomValues(a); return [...a]; };
export function newCode() { const r = pick(4); return [WORDS[r[0] % WORDS.length], WORDS[r[1] % WORDS.length], WORDS[r[2] % WORDS.length], String(10 + r[3] % 90)].join('-').toUpperCase(); }
export const norm = c => (c || '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
const valid = c => /^[A-Z]+-[A-Z]+-[A-Z]+-\d{2}$/.test(c);
const clean = keys => { const out = {}; for (const [k, x] of Object.entries(keys || {})) if (KEYOK.test(k) && x && typeof x.v === 'string' && Number.isFinite(x.t)) out[k] = { t: Math.min(x.t, Date.now() + 60000), v: x.v }; return out; };
export function merge(doc, keys) {
  const out = { keys: { ...(doc && doc.keys || {}) }, at: Date.now() };
  for (const [k, x] of Object.entries(keys)) if (!out.keys[k] || x.t > out.keys[k].t) out.keys[k] = x;
  return out;
}
const slow = () => new Promise(r => setTimeout(r, 400));

export async function onRequest({ request, env }) {
  if (!env.SYNC) return json({ error: 'nokv', message: 'Sync is not set up on the server yet (no SYNC store).' }, 200);
  const url = new URL(request.url), m = request.method;
  const code = norm(url.searchParams.get('code'));
  const body = async () => { const t = await request.text(); if (t.length > MAXB) throw new Error('Progress too large'); return JSON.parse(t || '{}'); };
  try {
    if (m === 'POST') {
      const keys = clean((await body()).keys);
      let c = newCode();
      for (let i = 0; i < 3 && await env.SYNC.get('s:' + c); i++) c = newCode();
      const doc = merge(null, keys);
      await env.SYNC.put('s:' + c, JSON.stringify(doc));
      return json({ code: c, doc });
    }
    if (!valid(code)) { await slow(); return json({ error: 'badcode', message: 'That code doesn\'t look right: it is three words and a number, like AMBER-FALCON-OTTER-42.' }, 200); }
    const raw = await env.SYNC.get('s:' + code);
    if (!raw && m !== 'PUT') { await slow(); return json({ error: 'notfound', message: 'No progress is stored under that code.' }, 200); }
    if (!raw) { await slow(); return json({ error: 'notfound', message: 'No progress is stored under that code.' }, 200); }
    const doc = JSON.parse(raw);
    if (m === 'GET') return json({ doc });
    if (m === 'PUT') {
      const merged = merge(doc, clean((await body()).keys));
      const s = JSON.stringify(merged); if (s.length > MAXB) return json({ error: 'toolarge', message: 'Progress too large to sync.' }, 200);
      await env.SYNC.put('s:' + code, s);
      return json({ doc: merged });
    }
    if (m === 'DELETE') { await env.SYNC.delete('s:' + code); return json({ ok: true }); }
    return json({ error: 'method' }, 405);
  } catch (e) { return json({ error: 'failed', message: e.message }, 200); }
}
