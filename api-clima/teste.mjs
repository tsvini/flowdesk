import * as W from './worker.js';
let ok = 0, falhas = 0; const t = (n, c) => { if (c) ok++; else { falhas++; console.log('FALHOU', n); } };
const AGORA = Date.parse('2026-12-03T15:20:00Z');
const pedidos = [];
function fixture(lat) {
  const ts = [], h0 = Math.floor(AGORA / 36e5) * 36e5; const sims = ['clearsky_day', 'cloudy', 'lightrain', 'heavyrainandthunder', 'snow', 'fog'];
  for (let i = 0; i < 60; i++) { const ms = h0 + i * 36e5; ts.push({ time: new Date(ms).toISOString().replace('.000', ''), data: { instant: { details: { air_temperature: 10 + 5 * Math.sin(i / 4) + lat / 100, relative_humidity: 80.4, wind_speed: 3 } }, next_1_hours: { summary: { symbol_code: sims[i % 6] } }, next_6_hours: { summary: { symbol_code: 'rain' }, details: { air_temperature_max: 14, air_temperature_min: 6 } } } }); }
  for (let i = 60; i < 220; i += 6) { const ms = h0 + i * 36e5; ts.push({ time: new Date(ms).toISOString().replace('.000', ''), data: { instant: { details: { air_temperature: 8, relative_humidity: 70, wind_speed: 2 } }, next_6_hours: { summary: { symbol_code: 'partlycloudy_day' }, details: { air_temperature_max: 12.34, air_temperature_min: 3.21 } } } }); }
  return { type: 'Feature', geometry: { coordinates: [0, lat, 25] }, properties: { meta: {}, timeseries: ts } };
}
globalThis.fetch = async (u, o) => { pedidos.push({ u, ua: o?.headers?.['User-Agent'] }); const lat = +new URL(u).searchParams.get('lat'); return new Response(JSON.stringify(fixture(lat)), { headers: { Expires: new Date(Date.now() + 1200e3).toUTCString() } }); };
const store = new Map(); globalThis.caches = { default: { match: async (u) => store.get(u)?.clone(), put: async (u, r) => store.set(u, r) } };
const kv = new Map(); const env = { DIAS: { get: async (k, ty) => (kv.has(k) ? JSON.parse(kv.get(k)) : null), put: async (k, v) => kv.set(k, v) } };
const FIL = [[-27.6, -48.55], [40.71, -74], [51.5, -0.12], [64.15, -21.9], [25.2, 55.27], [1.35, 103.8], [35.68, 139.69], [-33.87, 151.2]];
const base = `https://x/v1/forecast?latitude=${FIL.map((f) => f[0]).join(',')}&longitude=${FIL.map((f) => f[1]).join(',')}&timezone=auto`;
// guarda um dia passado de Londres, como se o robô de hora em hora já tivesse rodado
kv.set('d:51.5,-0.12:2026-12-02', JSON.stringify({ max: 9.6, min: 4.1, cod: 63 }));
const r1 = await (await W.forecast(new URL(base + '&current=temperature_2m,weather_code,is_day,relative_humidity_2m,wind_speed_10m'), env, null, AGORA)).json();
t('8 pontos', Array.isArray(r1) && r1.length === 8);
t('campos do current', ['temperature_2m', 'weather_code', 'is_day', 'relative_humidity_2m', 'wind_speed_10m'].every((k) => k in r1[2].current));
t('hora local de Londres', r1[2].current.time === '2026-12-03T15:15');
t('hora local de Tóquio', r1[6].current.time === '2026-12-04T00:15');
t('vento em km/h', r1[2].current.wind_speed_10m === 10.8);
t('Tóquio de noite, Londres de dia', r1[6].current.is_day === 0 && r1[2].current.is_day === 1);
t('user-agent identificado', pedidos.every((p) => p.ua && p.ua.startsWith('FlowDeskLab/')));
t('8 chamadas à MET', pedidos.length === 8);
const r2 = await (await W.forecast(new URL(base + '&daily=weather_code,temperature_2m_max,temperature_2m_min&past_days=2&forecast_days=4'), env, null, AGORA)).json();
const L = r2[2].daily; console.log('Londres daily', JSON.stringify(L));
t('6 dias', L.time.length === 6 && L.temperature_2m_max.length === 6);
t('dias certos', L.time[0] === '2026-12-01' && L.time[2] === '2026-12-03' && L.time[5] === '2026-12-06');
t('dia passado guardado aparece', L.temperature_2m_max[1] === 9.6 && L.weather_code[1] === 63);
t('dia passado sem dado vem vazio', L.temperature_2m_max[0] === null);
t('hoje tem tempestade (código mais forte)', L.weather_code[2] === 95);
t('cache: sem nova chamada à MET', pedidos.length === 8);
await W.guarda(env, AGORA);
t('guarda o dia de cada filial', [...kv.keys()].filter((k) => k.endsWith('2026-12-03')).length === 8 || [...kv.keys()].filter((k) => /2026-12-0[34]$/.test(k)).length >= 8);
const e = await W.forecast(new URL('https://x/v1/forecast?latitude=1,2&longitude=3'), env, null, AGORA);
t('erro 400 com mensagem', e.status === 400 && (await e.json()).error === true);
const s = await (await W.forecast(new URL('https://x/v1/forecast?latitude=51.5&longitude=-0.12&current=temperature_2m'), env, null, AGORA)).json();
t('um ponto devolve objeto', !Array.isArray(s) && s.current.temperature_2m != null && !('weather_code' in s.current));
t('códigos', W.codigo('clearsky_night') === 0 && W.codigo('lightrainshowers_day') === 80 && W.codigo('rainandthunder') === 95 && W.codigo('heavysnow') === 75 && W.codigo('fog') === 45);
console.log(`${ok} ok, ${falhas} falhas`); process.exitCode = falhas ? 1 : 0;
