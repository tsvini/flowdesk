// API de clima do FlowDesk.
// Busca o clima na MET Norway (api.met.no, licença CC BY 4.0) na hora de cada pedido
// e devolve no mesmo formato que o /lab usa (os campos da Open-Meteo: temperature_2m, weather_code...).
// A MET só tem previsão, então os dias que já passaram vêm do que esta API guardou (KV "DIAS").

const UA = 'FlowDeskLab/1.0 https://tsvini.github.io/flowdesk/lab/';
const FONTE = 'Dados: MET Norway (api.met.no), CC BY 4.0';
// fuso de cada filial do /lab (o pedido usa timezone=auto, como na Open-Meteo)
const FUSOS = [
  [-27.6, -48.55, 'America/Sao_Paulo'], [40.71, -74, 'America/New_York'], [51.5, -0.12, 'Europe/London'],
  [64.15, -21.9, 'Atlantic/Reykjavik'], [25.2, 55.27, 'Asia/Dubai'], [1.35, 103.8, 'Asia/Singapore'],
  [35.68, 139.69, 'Asia/Tokyo'], [-33.87, 151.2, 'Australia/Sydney'],
];
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': '*' };

// símbolo da MET -> código WMO (o mesmo que a Open-Meteo usa)
export function codigo(simbolo) {
  const s = String(simbolo || '').replace(/_(day|night|polartwilight)$/, '');
  if (s.includes('thunder')) return 95;
  const t = {
    clearsky: 0, fair: 1, partlycloudy: 2, cloudy: 3, fog: 45,
    lightrain: 61, rain: 63, heavyrain: 65, lightrainshowers: 80, rainshowers: 81, heavyrainshowers: 82,
    lightsleet: 66, sleet: 67, heavysleet: 67, lightsleetshowers: 80, sleetshowers: 81, heavysleetshowers: 82,
    lightsnow: 71, snow: 73, heavysnow: 75, lightsnowshowers: 85, snowshowers: 85, heavysnowshowers: 86,
  };
  return s in t ? t[s] : 3;
}
export function fusoDe(lat, lon) {
  let melhor = null, d = 1e9;
  for (const [a, b, tz] of FUSOS) { const x = Math.hypot(a - lat, b - lon); if (x < d) { d = x; melhor = tz; } }
  return d < 1 ? melhor : null; // fora das filiais: fuso aproximado pela longitude
}
function partes(ms, tz, lon) {
  if (!tz) { const off = Math.round(lon / 15) * 3600e3; const d = new Date(ms + off); return { data: d.toISOString().slice(0, 10), hora: d.toISOString().slice(11, 16), off: off / 1000 }; }
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const data = `${p.year}-${p.month}-${p.day}`, hora = `${p.hour}:${p.minute}`;
  const off = Math.round((Date.parse(`${data}T${hora}:00Z`) - Math.floor(ms / 60e3) * 60e3) / 60e3) * 60;
  return { data, hora, off };
}
// o sol está acima do horizonte? (fórmula simples da posição do sol)
export function ehDia(lat, lon, ms) {
  const d = new Date(ms), rad = Math.PI / 180;
  const dia = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const dec = -23.44 * Math.cos(rad * (360 / 365) * (dia + 10));
  const horaSolar = d.getUTCHours() + d.getUTCMinutes() / 60 + lon / 15;
  const ha = (horaSolar - 12) * 15;
  const el = Math.asin(Math.sin(lat * rad) * Math.sin(dec * rad) + Math.cos(lat * rad) * Math.cos(dec * rad) * Math.cos(ha * rad)) / rad;
  return el > -0.833 ? 1 : 0;
}
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
const somaDias = (data, n) => new Date(Date.parse(data + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

async function met(lat, lon, ctx) {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`;
  const cache = caches.default;
  let r = await cache.match(url);
  if (!r) {
    r = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error(`MET Norway respondeu ${r.status}`);
    const exp = Date.parse(r.headers.get('Expires') || '') || Date.now() + 1800e3;
    const ttl = Math.max(60, Math.min(3600, Math.round((exp - Date.now()) / 1000)));
    r = new Response(r.body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${ttl}` } });
    ctx && ctx.waitUntil ? ctx.waitUntil(cache.put(url, r.clone())) : await cache.put(url, r.clone());
  }
  return r.json();
}
// resumo de cada dia (máxima, mínima e o tempo mais forte) a partir da previsão
export function dias(serie, tz, lon) {
  const out = {};
  const junta = (data, t, cod) => {
    const d = (out[data] ||= { max: -1e9, min: 1e9, cod: 0 });
    if (t != null) { d.max = Math.max(d.max, t); d.min = Math.min(d.min, t); }
    if (cod != null) d.cod = Math.max(d.cod, cod);
  };
  for (const p of serie) {
    const ms = Date.parse(p.time), { data } = partes(ms, tz, lon), dt = p.data || {};
    const t = dt.instant?.details?.air_temperature;
    if (dt.next_1_hours) junta(data, t, codigo(dt.next_1_hours.summary?.symbol_code));
    else if (dt.next_6_hours) {
      junta(data, t, codigo(dt.next_6_hours.summary?.symbol_code));
      const d6 = dt.next_6_hours.details || {};
      if (d6.air_temperature_max != null) junta(data, d6.air_temperature_max, null);
      if (d6.air_temperature_min != null) junta(data, d6.air_temperature_min, null);
    } else junta(data, t, null);
  }
  for (const k in out) { if (out[k].max === -1e9) { out[k].max = null; out[k].min = null; } }
  return out;
}
const chave = (lat, lon, data) => `d:${lat},${lon}:${data}`;
function junta(a, b) {
  if (!a) return b; if (!b) return a;
  return { max: Math.max(a.max ?? -1e9, b.max ?? -1e9), min: Math.min(a.min ?? 1e9, b.min ?? 1e9), cod: Math.max(a.cod ?? 0, b.cod ?? 0) };
}

async function local(lat, lon, q, env, ctx, agora) {
  const tz = fusoDe(lat, lon), j = await met(lat, lon, ctx), serie = j.properties?.timeseries || [];
  if (!serie.length) throw new Error('MET Norway sem dados pra esse ponto');
  const hoje = partes(agora, tz, lon);
  const o = { latitude: lat, longitude: lon, generationtime_ms: 0, utc_offset_seconds: hoje.off, timezone: tz || 'GMT', timezone_abbreviation: tz || 'GMT', elevation: j.geometry?.coordinates?.[2] ?? 0, fonte: FONTE };
  if (q.current) {
    let p = serie[0];
    for (const x of serie) { if (Date.parse(x.time) <= agora) p = x; else break; }
    const det = p.data.instant.details, sim = p.data.next_1_hours?.summary?.symbol_code || p.data.next_6_hours?.summary?.symbol_code;
    const min15 = Math.floor(agora / 900e3) * 900e3, h = partes(min15, tz, lon);
    const tudo = { temperature_2m: r1(det.air_temperature), weather_code: codigo(sim), is_day: ehDia(lat, lon, agora), relative_humidity_2m: Math.round(det.relative_humidity ?? 0), wind_speed_10m: r1((det.wind_speed ?? 0) * 3.6) };
    const un = { temperature_2m: '°C', weather_code: 'wmo code', is_day: '', relative_humidity_2m: '%', wind_speed_10m: 'km/h' };
    o.current_units = { time: 'iso8601', interval: 'seconds' }; o.current = { time: `${h.data}T${h.hora}`, interval: 900 };
    for (const v of q.current) if (v in tudo) { o.current[v] = tudo[v]; o.current_units[v] = un[v]; }
  }
  if (q.daily) {
    const prev = dias(serie, tz, lon), passados = Math.min(q.past_days, 7), futuros = Math.min(Math.max(q.forecast_days, 1), 9);
    const datas = []; for (let i = -passados; i < futuros; i++) datas.push(somaDias(hoje.data, i));
    const guardados = env.DIAS ? await Promise.all(datas.map((d) => (d <= hoje.data ? env.DIAS.get(chave(lat, lon, d), 'json') : null))) : datas.map(() => null);
    const res = datas.map((d, i) => (d < hoje.data ? guardados[i] : d === hoje.data ? junta(guardados[i], prev[d]) : prev[d]) || { max: null, min: null, cod: null });
    const tudo = { weather_code: res.map((x) => x.cod), temperature_2m_max: res.map((x) => r1(x.max)), temperature_2m_min: res.map((x) => r1(x.min)) };
    const un = { weather_code: 'wmo code', temperature_2m_max: '°C', temperature_2m_min: '°C' };
    o.daily_units = { time: 'iso8601' }; o.daily = { time: datas };
    for (const v of q.daily) if (v in tudo) { o.daily[v] = tudo[v]; o.daily_units[v] = un[v]; }
  }
  return o;
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Fonte': FONTE, ...CORS } });
const trunc = (v) => Math.trunc(v * 1e4) / 1e4;

export async function forecast(url, env, ctx, agora = Date.now()) {
  const p = url.searchParams, num = (s) => String(s || '').split(',').filter(Boolean).map(Number);
  const lat = num(p.get('latitude')), lon = num(p.get('longitude'));
  if (!lat.length || lat.length !== lon.length || [...lat, ...lon].some((v) => !Number.isFinite(v)) || lat.some((v) => Math.abs(v) > 90) || lon.some((v) => Math.abs(v) > 180))
    return json({ error: true, reason: 'Parâmetros latitude e longitude são obrigatórios, com a mesma quantidade de valores.' }, 400);
  if (lat.length > 20) return json({ error: true, reason: 'No máximo 20 pontos por pedido.' }, 400);
  const lista = (k) => (p.get(k) ? p.get(k).split(',').filter(Boolean) : null);
  const q = { current: lista('current'), daily: lista('daily'), past_days: +p.get('past_days') || 0, forecast_days: p.get('forecast_days') ? +p.get('forecast_days') : 7 };
  try {
    const r = await Promise.all(lat.map((a, i) => local(trunc(a), trunc(lon[i]), q, env, ctx, agora)));
    return json(r.length === 1 ? r[0] : r);
  } catch (e) {
    return json({ error: true, reason: e.message }, 502);
  }
}

// de hora em hora: guarda o resumo do dia de cada filial, pra a API ter os dias que já passaram
export async function guarda(env, agora = Date.now()) {
  for (const [lat, lon, tz] of FUSOS) {
    const j = await met(trunc(lat), trunc(lon), null), serie = j.properties?.timeseries || [];
    const hoje = partes(agora, tz, lon).data, prev = dias(serie, tz, lon)[hoje];
    if (!prev) continue;
    const k = chave(trunc(lat), trunc(lon), hoje), velho = await env.DIAS.get(k, 'json');
    await env.DIAS.put(k, JSON.stringify(junta(velho, prev)), { expirationTtl: 40 * 864e2 });
  }
}

export default {
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    if (url.pathname === '/v1/forecast') return forecast(url, env, ctx);
    if (url.pathname === '/') return json({ nome: 'API de clima do FlowDesk', uso: '/v1/forecast?latitude=51.5&longitude=-0.12&current=temperature_2m,weather_code', fonte: FONTE });
    return json({ error: true, reason: 'Endereço não encontrado. Use /v1/forecast.' }, 404);
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(guarda(env)); },
};
