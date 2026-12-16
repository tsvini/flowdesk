// o retrato da MET: o lab não espera a MET quando ela demora
import * as W from './worker.js';
let ok = 0, falhas = 0; const t = (n, c) => { if (c) ok++; else { falhas++; console.log('FALHOU', n); } };
const AGORA = Date.parse('2026-12-03T15:20:00Z');
function fixture(lat) {
  const ts = [], h0 = Math.floor(AGORA / 36e5) * 36e5; const sims = ['clearsky_day', 'cloudy', 'lightrain', 'heavyrainandthunder', 'snow', 'fog'];
  for (let i = 0; i < 60; i++) { const ms = h0 + i * 36e5; ts.push({ time: new Date(ms).toISOString().replace('.000', ''), data: { instant: { details: { air_temperature: 10 + 5 * Math.sin(i / 4) + lat / 100, relative_humidity: 80.4, wind_speed: 3, air_pressure_at_sea_level: 1010 } }, next_1_hours: { summary: { symbol_code: sims[i % 6] }, details: { precipitation_amount: 0.4 } }, next_6_hours: { summary: { symbol_code: 'rain' }, details: { air_temperature_max: 14, air_temperature_min: 6, precipitation_amount: 2.1 } }, next_12_hours: { summary: { symbol_code: 'rain' } } } }); }
  for (let i = 60; i < 220; i += 6) { const ms = h0 + i * 36e5; ts.push({ time: new Date(ms).toISOString().replace('.000', ''), data: { instant: { details: { air_temperature: 8, relative_humidity: 70, wind_speed: 2 } }, next_6_hours: { summary: { symbol_code: 'partlycloudy_day' }, details: { air_temperature_max: 12.34, air_temperature_min: 3.21 } } } }); }
  return { type: 'Feature', geometry: { coordinates: [0, lat, 25] }, properties: { meta: { units: {} }, timeseries: ts } };
}
let modo = 'rapida', chamadas = 0;
globalThis.fetch = (u, o) => {
  chamadas++;
  const lat = +new URL(u).searchParams.get('lat');
  const resp = () => new Response(JSON.stringify(fixture(lat)), { headers: { Expires: new Date(Date.now() + 1200e3).toUTCString() } });
  if (modo === 'rapida') return Promise.resolve(resp());
  return new Promise((ok, nao) => { o?.signal?.addEventListener('abort', () => { const e = new Error('abortado'); e.name = 'AbortError'; nao(e); }); });
};
const kv = new Map(); let leituras = 0;
const env = { DIAS: { get: async (k) => { leituras++; return kv.has(k) ? JSON.parse(kv.get(k)) : null; }, put: async (k, v) => kv.set(k, v) } };
const FIL = [[-27.6, -48.55], [40.71, -74], [51.5, -0.12], [64.15, -21.9], [25.2, 55.27], [1.35, 103.8], [35.68, 139.69], [-33.87, 151.2]];
const base = `https://x/v1/forecast?latitude=${FIL.map((f) => f[0]).join(',')}&longitude=${FIL.map((f) => f[1]).join(',')}&timezone=auto`;
const CUR = base + '&current=temperature_2m,weather_code,is_day,relative_humidity_2m,wind_speed_10m';
const DAI = base + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&past_days=2&forecast_days=4';
const pega = async (u) => (await W.forecast(new URL(u), env, null, AGORA)).json();

// 1) o mesmo resultado direto da MET e pelo retrato (o retrato enxuto não perde nada)
W.esquece(); const direto = [await pega(CUR), await pega(DAI)];
await W.atualizaRetrato(env, AGORA);
chamadas = 0; await W.atualizaRetrato(env, AGORA);
t('retrato ainda válido: não busca a MET de novo', chamadas === 0);
t('retrato guardado numa chave só', kv.has('met:lab') && Object.keys(JSON.parse(kv.get('met:lab')).pontos).length === 8);
W.esquece(); chamadas = 0; modo = 'trava';
let t0 = Date.now(); const pelo = [await pega(CUR), await pega(DAI)];
t('com retrato novo, nem chama a MET', chamadas === 0);
t('com retrato novo, responde na hora', Date.now() - t0 < 500);
t('resultado igual ao da MET', JSON.stringify(pelo) === JSON.stringify(direto));
// 2) retrato vencido e MET travada: espera no máximo 4 s e usa o retrato
const r = JSON.parse(kv.get('met:lab')); for (const k in r.pontos) r.pontos[k].ate = Date.now() - 1000; kv.set('met:lab', JSON.stringify(r));
W.esquece(); t0 = Date.now(); const venc = await pega(CUR); const dt = Date.now() - t0;
t('retrato vencido + MET travada: responde em até ~4 s', dt >= 3900 && dt < 5500);
t('retrato vencido + MET travada: mesmos dados', JSON.stringify(venc) === JSON.stringify(direto[0]));
// 3) os dias guardados não são lidos do KV a cada pedido
modo = 'rapida'; W.esquece(); await pega(DAI); leituras = 0; await pega(DAI); await pega(DAI);
t('dias guardados ficam na memória', leituras === 0);
// 4) o robô: de 10 em 10 min só o retrato; no minuto 0 também os dias
const ctx = { esperas: [], waitUntil(p) { this.esperas.push(p); } };
const antes = [...kv.keys()].filter((k) => k.startsWith('d:')).length;
await W.default.scheduled({ scheduledTime: Date.parse('2026-12-03T15:10:00Z') }, { ...env, BANCO: null }, ctx); await Promise.all(ctx.esperas);
t('minuto 10: não guarda os dias', [...kv.keys()].filter((k) => k.startsWith('d:')).length === antes);
console.log(`${ok} ok, ${falhas} falhas`); process.exitCode = falhas ? 1 : 0;
