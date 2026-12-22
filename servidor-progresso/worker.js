// Progresso do FlowDesk na nuvem (curso Vida de QA), grátis no plano free da Cloudflare (Workers + D1).
// O aluno não tem senha aqui: tem um código de progresso (ex.: FD7K-2M9Q-XA4T-PW3E). Quem tem o código continua de onde parou.
// O código é aleatório (80 bits) e só o hash dele fica no banco.
// Rotas: POST /novo · GET /progresso?c=CODIGO · POST /progresso {c, conta, dados, bestiario}
// Lendários do mês: POST /lend/mes {t, raros} · POST /lend/pista {t, raros, k} · POST /lend/foto {t, raros, nome, snap}
// Público: GET /vitrine (números da landing) · POST /erro (aviso de erros do site) · GET /mit/rosto/N (foto de quem está no hall)
// O mítico: POST /mit/estado {t, cap} · POST /mit/voo {t, cap} · POST /mit/foto {t, cap, nome, snap}
// Conta de aluno (e-mail e senha): POST /conta/criar {email, chave} · POST /conta/entrar {email, chave} · POST /conta/salvar {t, conta, dados, bestiario}
// A "chave" é a senha já derivada no navegador (PBKDF2, 100 mil voltas): a senha nunca chega aqui. O e-mail fica só como hash.
import { LEND, RAROS, MIT } from './lendarios.js';  // segredo: fica só no servidor (está no .gitignore)
import { rotasCtfl } from './ctfl.js';  // Sala de Prova do CTFL (simulado)
import { BANCO as CTFL_BANCO, SEGREDO as CTFL_SEGREDO } from './ctfl_banco.js';  // segredo: questões e códigos do cartão (está no .gitignore)
import { ARTES as CTFL_ARTES } from './ctfl_premios.js';  // segredo: os nomes das artes da roleta do CTFL (está no .gitignore)
const ORIGENS = ['https://tsvini.github.io'];
const MAX = 400 * 1024;  // 400 KB por aluno
const ALFA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';  // sem 0/O, 1/I/L
const cors = (o) => ({ 'access-control-allow-origin': o, 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' });
const J = (o, s, h) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', ...h } });
const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const limpo = (c) => String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
function novoCodigo() { const r = crypto.getRandomValues(new Uint8Array(16)); let s = ''; for (const b of r) s += ALFA[b % ALFA.length]; return s.match(/.{4}/g).join('-'); }
// no máximo N pedidos por IP por dia em cada rota (protege o plano grátis)
async function passa(env, req, rota, n) {
  const ip = req.headers.get('cf-connecting-ip') || 'x', dia = new Date().toISOString().slice(0, 10), quem = await sha(`${rota}|${ip}|${dia}`);
  const r = await env.DB.prepare('INSERT INTO limite (quem, vezes) VALUES (?1, 1) ON CONFLICT(quem) DO UPDATE SET vezes = vezes + 1 RETURNING vezes').bind(quem).first();
  return (r && r.vezes) <= n;
}

const emailH = (e) => sha('email|' + String(e || '').trim().toLowerCase());
const chaveOk = (k) => typeof k === 'string' && /^[0-9a-f]{64}$/.test(k);
const emailOk = (e) => typeof e === 'string' && e.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
function novoToken() { return [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join(''); }
const mudou = (r) => ((r && r.meta) || {}).changes > 0;
async function abreSessao(env, eh) { const t = novoToken(); await env.DB.prepare('INSERT INTO sessoes (token_h, email_h, criado) VALUES (?1, ?2, ?3)').bind(await sha(t), eh, Date.now()).run(); return t; }
const lerCorpo = async (req) => { const txt = await req.text(); if (txt.length > MAX + 400) throw new Error('grande'); return JSON.parse(txt); };
async function contaRotas(u, req, env, h) {
  if (u.pathname === '/conta/criar' && req.method === 'POST') {
    if (!(await passa(env, req, 'criar', 20))) return J({ erro: 'Muitas contas novas hoje neste lugar. Tenta amanhã.' }, 429, h);
    const b = await lerCorpo(req); if (!emailOk(b.email) || !chaveOk(b.chave)) return J({ erro: 'E-mail ou senha inválidos' }, 400, h);
    const eh = await emailH(b.email), sal = novoToken().slice(0, 32), agora = Date.now();
    const r = await env.DB.prepare('INSERT INTO contas (email_h, sal, senha_h, criado) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(email_h) DO NOTHING').bind(eh, sal, await sha(sal + b.chave), agora).run();
    if (!r.meta || !r.meta.changes) return J({ erro: 'Já existe uma conta com esse e-mail' }, 409, h);
    await env.DB.prepare('INSERT INTO progresso (chave, dados, tamanho, criado, atualizado) VALUES (?1, ?2, 2, ?3, ?3) ON CONFLICT(chave) DO NOTHING').bind(await sha('conta|' + eh), '{}', agora).run();
    return J({ token: await abreSessao(env, eh) }, 201, h);
  }
  if (u.pathname === '/conta/entrar' && req.method === 'POST') {
    if (!(await passa(env, req, 'entrar', 60))) return J({ erro: 'Muitas tentativas hoje. Tenta amanhã.' }, 429, h);
    const b = await lerCorpo(req); if (!emailOk(b.email) || !chaveOk(b.chave)) return J({ erro: 'E-mail ou senha incorretos' }, 401, h);
    const eh = await emailH(b.email);
    if (!(await passa(env, req, 'entrar-' + eh, 15))) return J({ erro: 'Muitas tentativas nessa conta hoje. Tenta amanhã.' }, 429, h);
    const c = await env.DB.prepare('SELECT sal, senha_h FROM contas WHERE email_h = ?1').bind(eh).first();
    if (!c || (await sha(c.sal + b.chave)) !== c.senha_h) return J({ erro: 'E-mail ou senha incorretos' }, 401, h);
    const p = await env.DB.prepare('SELECT dados, atualizado FROM progresso WHERE chave = ?1').bind(await sha('conta|' + eh)).first();
    return J({ token: await abreSessao(env, eh), ...(p ? JSON.parse(p.dados) : {}), atualizado: p ? p.atualizado : 0 }, 200, h);
  }
  if (u.pathname === '/conta/salvar' && req.method === 'POST') {
    if (!(await passa(env, req, 'salvar', 3000))) return J({ erro: 'Muitos salvamentos hoje.' }, 429, h);
    const b = await lerCorpo(req); if (typeof b.t !== 'string' || b.t.length !== 48) return J({ erro: 'Sessão inválida' }, 401, h);
    const s = await env.DB.prepare('SELECT email_h FROM sessoes WHERE token_h = ?1').bind(await sha(b.t)).first();
    if (!s) return J({ erro: 'Sessão inválida' }, 401, h);
    const corpo = JSON.stringify({ conta: b.conta || null, dados: b.dados || null, bestiario: b.bestiario || null, versao: b.versao || 1 });
    if (corpo.length > MAX) return J({ erro: 'Progresso grande demais' }, 413, h);
    await env.DB.prepare('UPDATE progresso SET dados = ?2, tamanho = ?3, atualizado = ?4 WHERE chave = ?1').bind(await sha('conta|' + s.email_h), corpo, corpo.length, Date.now()).run();
    return J({ ok: true }, 200, h);
  }
  return null;
}
// ---------- lendários do mês ----------
// Cada raro que o aluno pegou vale 1 pista no mês (no máximo 9: 3 lendários x 3 charadas). Ele escolhe em qual lendário usar.
// A foto chega como um retrato genérico da tela; só aqui se decide se o lendário está nela. O primeiro de cada lendário ganha um código.
const mesSP = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 7);
// Cada mês tem os seus lendários novos. Junto vem 1 que ninguém pegou num mês anterior (o que espera há mais tempo), com o selo "voltou".
// A escolha de quem volta é feita uma vez no mês e fica guardada (lend_mes), pra não mudar no meio do mês.
const LEND_ORIGEM = {}; for (const [mk, l] of Object.entries(LEND)) for (const x of l) if (!LEND_ORIGEM[x.id]) LEND_ORIGEM[x.id] = { mes: mk, x };
async function escolheVolta(env, m) {
  const cands = Object.entries(LEND_ORIGEM).filter(([, o]) => o.mes < m).map(([id, o]) => ({ id, ultima: o.mes, ordem: o.x.k }));
  if (!cands.length) return '';
  const pegos = new Set(((await env.DB.prepare('SELECT DISTINCT l FROM lend_cap').all()).results || []).map((r) => r.l));
  const voltas = (await env.DB.prepare('SELECT mes, volta FROM lend_mes WHERE mes < ?1').bind(m).all()).results || [];
  for (const c of cands) for (const v of voltas) if (v.volta === c.id && v.mes > c.ultima) c.ultima = v.mes;
  const fila = cands.filter((c) => !pegos.has(c.id)).sort((a, b) => a.ultima.localeCompare(b.ultima) || a.ordem - b.ordem);
  return fila.length ? fila[0].id : '';
}
async function conjunto(env) {
  const m = mesSP(), L = (LEND[m] || []).map((x) => ({ ...x }));
  let r = await env.DB.prepare('SELECT volta FROM lend_mes WHERE mes = ?1').bind(m).first();
  if (!r) { await env.DB.prepare('INSERT OR IGNORE INTO lend_mes (mes, volta, quando) VALUES (?1, ?2, ?3)').bind(m, await escolheVolta(env, m), Date.now()).run(); r = await env.DB.prepare('SELECT volta FROM lend_mes WHERE mes = ?1').bind(m).first(); }
  const o = r && r.volta && LEND_ORIGEM[r.volta];
  if (o && !L.some((x) => x.id === r.volta)) L.push({ ...o.x, k: Math.max(0, ...L.map((x) => x.k)) + 1, volta: o.mes });
  return [m, L];
}
async function quem(env, t) { if (typeof t !== 'string' || t.length !== 48) return null; const s = await env.DB.prepare('SELECT email_h FROM sessoes WHERE token_h = ?1').bind(await sha(t)).first(); return s ? s.email_h : null; }
const nomeOk = (x) => String(x || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30) || 'Caçador sem nome';
const contaRaros = (r, nL = 3) => Math.min(3 * nL, new Set((Array.isArray(r) ? r : []).filter((x) => RAROS.includes(x))).size);
function codigoPremio() { const r = crypto.getRandomValues(new Uint8Array(8)); let c = ''; for (const b of r) c += ALFA[b % ALFA.length]; return 'VQA2-' + c.slice(0, 4) + '-' + c.slice(4); }
async function estadoLend(env, eh, raros) {
  const [mes, L] = await conjunto(env);
  const todos = async (sql, ...v) => (await env.DB.prepare(sql).bind(...v).all()).results || [];
  const ps = await todos('SELECT l, n FROM lend_pista WHERE email_h = ?1 AND mes = ?2', eh, mes);
  // o lendário que voltou guarda as pistas que o aluno já tinha aberto nele no mês de antes
  const psTudo = await todos('SELECT l, SUM(n) AS n FROM lend_pista WHERE email_h = ?1 GROUP BY l', eh);
  const caps = await todos('SELECT l, quando, ordem, codigo FROM lend_cap WHERE email_h = ?1 AND mes = ?2', eh, mes);
  const hall = await todos('SELECT l, COUNT(*) AS n FROM lend_cap WHERE mes = ?1 GROUP BY l', mes);
  const prim = await todos('SELECT l, nome FROM lend_cap WHERE mes = ?1 AND ordem = 1', mes);
  const nr = contaRaros(raros, L.length), usadas = ps.reduce((a, p) => a + p.n, 0);
  return { mes, raros: nr, usadas, disponiveis: Math.max(0, nr - usadas), lend: L.map((x) => {
    const p = psTudo.find((y) => y.l === x.id), c = caps.find((y) => y.l === x.id), h = hall.find((y) => y.l === x.id), pr = prim.find((y) => y.l === x.id);
    return { k: x.k, volta: x.volta || null, pistas: x.charadas.slice(0, c ? 3 : p ? Math.min(3, p.n) : 0), cacadores: h ? h.n : 0, primeiro: pr ? pr.nome : null,
      ...(c ? { cap: { id: x.id, nome: x.nome, fam: x.fam, fala: x.fala, oque: x.oque, arte: x.arte, quando: c.quando, ordem: c.ordem, codigo: c.codigo || null } } : {}) };
  }) };
}
async function lendRotas(u, req, env, h) {
  if (req.method !== 'POST' || !['/lend/mes', '/lend/pista', '/lend/foto'].includes(u.pathname)) return null;
  if (!(await passa(env, req, 'lend', 2000))) return J({ erro: 'Muitos pedidos hoje.' }, 429, h);
  const b = await lerCorpo(req), eh = await quem(env, b.t);
  if (!eh) return J({ erro: 'Sessão inválida' }, 401, h);
  const [mes, L] = await conjunto(env);
  if (u.pathname === '/lend/pista') {
    const x = L.find((y) => y.k === Number(b.k)); if (!x) return J({ erro: 'Lendário não existe' }, 400, h);
    const st = await estadoLend(env, eh, b.raros), eu = st.lend.find((y) => y.k === x.k);
    if (eu.cap || eu.pistas.length >= 3) return J({ erro: 'Esse lendário já tem todas as pistas', ...st }, 409, h);
    if (st.disponiveis <= 0) return J({ erro: 'Você não tem pista pra usar. Cada raro que você pega vale uma.', ...st }, 409, h);
    await env.DB.prepare('INSERT INTO lend_pista (email_h, mes, l, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT(email_h, mes, l) DO UPDATE SET n = n + 1').bind(eh, mes, x.id).run();
  }
  if (u.pathname === '/lend/foto') {
    if (!(await passa(env, req, 'lfoto-' + eh, 60))) return J({ erro: 'Muitas fotos hoje.' }, 429, h);
    const s = b.snap && typeof b.snap === 'object' ? b.snap : {};
    const ja = ((await env.DB.prepare('SELECT l FROM lend_cap WHERE email_h = ?1 AND mes = ?2').bind(eh, mes).all()).results || []).map((r) => r.l);
    let x = null; for (const y of L) { if (ja.includes(y.id)) continue; let ok = false; try { ok = !!y.ve(s); } catch (e) { ok = false; } if (ok) { x = y; break; } }
    if (x) {
      await env.DB.prepare('INSERT INTO lend_cap (mes, l, email_h, nome, quando, ordem, codigo) SELECT ?1, ?2, ?3, ?4, ?5, (SELECT COUNT(*) FROM lend_cap WHERE mes = ?1 AND l = ?2) + 1, NULL ON CONFLICT(mes, l, email_h) DO NOTHING')
        .bind(mes, x.id, eh, nomeOk(b.nome), Date.now()).run();
      const c = await env.DB.prepare('SELECT ordem, codigo FROM lend_cap WHERE mes = ?1 AND l = ?2 AND email_h = ?3').bind(mes, x.id, eh).first();
      if (c && c.ordem === 1 && !c.codigo) await env.DB.prepare('UPDATE lend_cap SET codigo = ?4 WHERE mes = ?1 AND l = ?2 AND email_h = ?3').bind(mes, x.id, eh, codigoPremio()).run();
    }
    const st = await estadoLend(env, eh, b.raros);
    return J({ pegou: x ? x.k : null, ...st }, 200, h);
  }
  return J(await estadoLend(env, eh, b.raros), 200, h);
}
// ---------- o mítico ----------
// Libera quando o aluno tem todos os comuns e raros (ele manda a lista do que pegou). Ganha 1 verso ao liberar e mais 1 a cada 7 dias.
// A foto precisa juntar as 3 condições; com 2 delas, o servidor só diz que "o ar ficou estranho". Hall dos míticos pra sempre.
// A arte e o voo só saem daqui pra quem já liberou.
const DIA = 86400e3;
const capOk = (c) => { const s = new Set(Array.isArray(c) ? c : []); return MIT.comuns.every((x) => s.has(x)) && RAROS.every((x) => s.has(x)); };
async function estadoMit(env, eh, novo) {
  const r = await env.DB.prepare('SELECT liberado, quando, ordem FROM mit WHERE email_h = ?1').bind(eh).first();
  const hall = (await env.DB.prepare('SELECT m.nome, m.quando, m.ordem, f.quando AS f FROM mit m LEFT JOIN mit_foto f ON f.email_h = m.email_h WHERE m.quando IS NOT NULL ORDER BY m.ordem LIMIT 60').all()).results || [];
  const tot = await env.DB.prepare('SELECT COUNT(*) AS n FROM mit WHERE quando IS NOT NULL').first();
  const out = { liberado: !!r, novo: !!novo, hall, total: tot ? tot.n : 0, versos: [], proximo: null, cap: null };
  if (r) {
    const dias = Math.floor((Date.now() - r.liberado) / DIA), nv = r.quando ? MIT.versos.length : Math.min(MIT.versos.length, 1 + Math.floor(dias / 7));
    out.versos = MIT.versos.slice(0, nv); out.proximo = nv < MIT.versos.length ? 7 * nv - dias : null;
    if (r.quando) { const f = await env.DB.prepare('SELECT quando FROM mit_foto WHERE email_h = ?1').bind(eh).first(); out.cap = { nome: MIT.nome, fam: MIT.fam, fala: MIT.fala, oque: MIT.oque, arte: MIT.arte, quando: r.quando, ordem: r.ordem, foto: f ? f.quando : null }; }
  }
  return out;
}
async function mitRotas(u, req, env, h) {
  if (req.method !== 'POST' || !['/mit/estado', '/mit/voo', '/mit/foto', '/mit/rosto'].includes(u.pathname)) return null;
  if (!(await passa(env, req, 'mit', 2000))) return J({ erro: 'Muitos pedidos hoje.' }, 429, h);
  const b = await lerCorpo(req), eh = await quem(env, b.t);
  if (!eh) return J({ erro: 'Sessão inválida' }, 401, h);
  let r = await env.DB.prepare('SELECT liberado, quando FROM mit WHERE email_h = ?1').bind(eh).first(), novo = false;
  if (!r && capOk(b.cap)) { await env.DB.prepare('INSERT INTO mit (email_h, liberado) VALUES (?1, ?2) ON CONFLICT(email_h) DO NOTHING').bind(eh, Date.now()).run(); r = { liberado: Date.now(), quando: null }; novo = true; }
  if (u.pathname === '/mit/voo') {
    if (!r) return J({ erro: 'O mítico ainda não acordou pra você.' }, 403, h);
    return J({ voo: 'data:image/webp;base64,' + MIT.voo }, 200, h);
  }
  if (u.pathname === '/mit/rosto') {
    // a foto do aluno (Configurações). Qualquer conta guarda a sua; ela só fica pública no hall, e só pra quem pegou o mítico.
    // O site manda pequena (192px, webp ou jpeg). {pegar:true} devolve a própria foto (computador novo).
    if (b.pegar) { const f = await env.DB.prepare('SELECT img, quando FROM mit_foto WHERE email_h = ?1').bind(eh).first(); return J({ img: f ? f.img : null, quando: f ? f.quando : null }, 200, h); }
    if (!(await passa(env, req, 'mrosto-' + eh, 20))) return J({ erro: 'Muitas trocas de foto hoje. Tenta amanhã.' }, 429, h);
    if (b.tirar) await env.DB.prepare('DELETE FROM mit_foto WHERE email_h = ?1').bind(eh).run();
    else {
      const img = typeof b.img === 'string' ? b.img : '';
      if (img.length > 60000 || !/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(img)) return J({ erro: 'Foto inválida.' }, 400, h);
      // confere se é imagem de verdade: começo de JPEG (FF D8 FF) ou de WEBP (RIFF....WEBP)
      let ini = ''; try { ini = atob(img.slice(img.indexOf(',') + 1, img.indexOf(',') + 17)); } catch (e) { ini = ''; }
      const ehJpg = ini.charCodeAt(0) === 0xff && ini.charCodeAt(1) === 0xd8 && ini.charCodeAt(2) === 0xff, ehWebp = ini.slice(0, 4) === 'RIFF' && ini.slice(8, 12) === 'WEBP';
      if (!ehJpg && !ehWebp) return J({ erro: 'Foto inválida.' }, 400, h);
      await env.DB.prepare('INSERT INTO mit_foto (email_h, img, quando) VALUES (?1, ?2, ?3) ON CONFLICT(email_h) DO UPDATE SET img = ?2, quando = ?3').bind(eh, img, Date.now()).run();
    }
    const fv = await env.DB.prepare('SELECT quando FROM mit_foto WHERE email_h = ?1').bind(eh).first();
    return J({ ...(await estadoMit(env, eh, false)), foto: fv ? fv.quando : null }, 200, h);
  }
  if (u.pathname === '/mit/foto') {
    if (!r) return J({ erro: 'O mítico ainda não acordou pra você.', ...(await estadoMit(env, eh, false)) }, 403, h);
    if (r.quando) return J({ ja: true, ...(await estadoMit(env, eh, false)) }, 200, h);
    if (!(await passa(env, req, 'mfoto-' + eh, 60))) return J({ erro: 'Muitas fotos hoje.' }, 429, h);
    const s = b.snap && typeof b.snap === 'object' ? b.snap : {};
    let c = [false, false, false]; try { c = MIT.conds(s, new Date().toISOString()).map(Boolean); } catch (e) { /* retrato estranho: não conta */ }
    const nOk = c.filter(Boolean).length;
    if (nOk === 3) await env.DB.prepare('UPDATE mit SET quando = ?2, nome = ?3, ordem = (SELECT COUNT(*) FROM mit WHERE quando IS NOT NULL) + 1 WHERE email_h = ?1 AND quando IS NULL').bind(eh, Date.now(), nomeOk(b.nome)).run();
    return J({ pegou: nOk === 3, quente: nOk === 2, ...(await estadoMit(env, eh, novo)) }, 200, h);
  }
  return J(await estadoMit(env, eh, novo), 200, h);
}
// ---------- aviso de erros: o site manda o erro e a página (nada do aluno, nem o IP fica guardado) ----------
// Erros iguais viram uma linha só, com a contagem. No máximo 500 tipos diferentes; o ver-erros.ps1 mostra a lista.
async function anotaErro(req, env, h) {
  const nada = new Response(null, { status: 204, headers: h });
  if (!(await passa(env, req, 'erro', 60))) return nada;
  let b; try { b = await lerCorpo(req); } catch (e) { return nada; }
  const s = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
  const msg = s(b.msg, 300), fonte = s(b.fonte, 160), linha = parseInt(b.linha, 10) || 0, pg = s(b.pg, 60), v = s(b.v, 20), nav = s(b.nav, 30);
  if (!msg) return nada;
  const k = await sha([msg, fonte, linha, pg].join('|')), agora = Date.now();
  await env.DB.prepare('INSERT INTO erros (h, msg, fonte, linha, pg, v, nav, n, primeiro, ultimo) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, ?8, ?8 WHERE (SELECT COUNT(*) FROM erros) < 500 ON CONFLICT(h) DO UPDATE SET n = n + 1, ultimo = ?8, v = ?6, nav = ?7')
    .bind(k, msg, fonte, linha, pg, v, nav, agora).run();
  return nada;
}
// ---------- vitrine da landing: quantos lendários do mês ainda estão soltos e quantos pegaram o mítico (só números) ----------
async function vitrine(req, env, h) {
  const cc = typeof caches !== 'undefined' ? caches.default : null, chave = new Request('https://cache.flowdesk/vitrine');
  if (cc) { const hit = await cc.match(chave); if (hit) return new Response(hit.body, { status: 200, headers: { ...h, 'content-type': 'application/json; charset=utf-8' } }); }
  const [mes, L] = await conjunto(env);
  const pegos = await env.DB.prepare('SELECT COUNT(DISTINCT l) AS n FROM lend_cap WHERE mes = ?1').bind(mes).first();
  const mit = await env.DB.prepare('SELECT COUNT(*) AS n FROM mit WHERE quando IS NOT NULL').first();
  const o = { mes, lendTotal: L.length, lendSoltos: Math.max(0, L.length - (pegos ? pegos.n : 0)), miticos: mit ? mit.n : 0 };
  if (cc) await cc.put(chave, new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } }));
  return J(o, 200, h);
}
// a foto do caçador é pública (o hall é público): sai como imagem, com cache na borda
async function rosto(req, u, env) {
  const cc = typeof caches !== 'undefined' ? caches.default : null;
  if (cc) { const hit = await cc.match(req); if (hit) return hit; }
  const o = parseInt(u.pathname.split('/').pop(), 10);
  const f = o > 0 ? await env.DB.prepare('SELECT f.img FROM mit m JOIN mit_foto f ON f.email_h = m.email_h WHERE m.ordem = ?1 AND m.quando IS NOT NULL').bind(o).first() : null;
  if (!f) return new Response('sem foto', { status: 404, headers: { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=60' } });
  const [cab, b64] = f.img.split(','), bin = atob(b64), by = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) by[i] = bin.charCodeAt(i);
  const res = new Response(by, { headers: { 'content-type': cab.slice(5, cab.indexOf(';')), 'access-control-allow-origin': '*', 'cache-control': u.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'public, max-age=300' } });
  if (cc) await cc.put(req, res.clone());
  return res;
}
export default {
  async fetch(req, env) {
    if (req.method === 'GET') { const u0 = new URL(req.url); if (/^\/mit\/rosto\/\d+$/.test(u0.pathname)) return rosto(req, u0, env); }
    const o = req.headers.get('origin') || '', ok = ORIGENS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o), h = ok ? cors(o) : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers: h });
    if (!ok) return J({ erro: 'origem não permitida' }, 403, h);
    const u = new URL(req.url);
    try {
      if (u.pathname.startsWith('/conta/')) { const r = await contaRotas(u, req, env, h); if (r) return r; }
      if (u.pathname.startsWith('/lend/')) { const r = await lendRotas(u, req, env, h); if (r) return r; }
      if (u.pathname.startsWith('/mit/')) { const r = await mitRotas(u, req, env, h); if (r) return r; }
      if (u.pathname.startsWith('/ctfl/')) {
        if (!(await passa(env, req, 'ctfl', 1500))) return J({ erro: 'Muitos pedidos hoje neste lugar. Tenta amanhã.' }, 429, h);
        const S = {
          prova: async (id) => { const r = await env.DB.prepare('SELECT dados FROM ctfl_provas WHERE id = ?1').bind(id).first(); return r ? JSON.parse(r.dados) : null; },
          poeProva: async (id, o) => { await env.DB.prepare('INSERT INTO ctfl_provas (id, dados, criado) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET dados = excluded.dados').bind(id, JSON.stringify(o), Date.now()).run(); if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM ctfl_provas WHERE criado < ?1').bind(Date.now() - 30 * 864e5).run(); },
          temAcesso: async (eh) => !!(await env.DB.prepare('SELECT 1 FROM ctfl_acesso WHERE email_h = ?1').bind(eh).first()),
          poeAcesso: async (eh, c) => env.DB.prepare('INSERT INTO ctfl_acesso (email_h, codigo, quando) VALUES (?1, ?2, ?3) ON CONFLICT(email_h) DO NOTHING').bind(eh, c, Date.now()).run(),
          usouGratis: async (k) => !!(await env.DB.prepare('SELECT 1 FROM ctfl_gratis WHERE quem = ?1').bind(await sha(k)).first()),
          quantosGratis: async (ks) => { const l = await Promise.all(ks.map(sha)); return ((await env.DB.prepare('SELECT COUNT(*) AS n FROM ctfl_gratis WHERE quem IN (' + l.map((_, i) => '?' + (i + 1)).join(',') + ')').bind(...l).first()) || {}).n || 0; },
          marcaGratis: async (k) => { await env.DB.prepare('INSERT INTO ctfl_gratis (quem, quando) VALUES (?1, ?2) ON CONFLICT(quem) DO NOTHING').bind(await sha(k), Date.now()).run(); if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM ctfl_gratis WHERE quando < ?1').bind(Date.now() - 30 * 864e5).run(); },
          // as questões já vistas só ajudam o sorteio: se der erro aqui, a prova sai do mesmo jeito
          vistas: async (k) => { try { const r = await env.DB.prepare('SELECT ids FROM ctfl_vistas WHERE dono = ?1').bind(k).first(); const l = r ? JSON.parse(r.ids) : []; return Array.isArray(l) ? l : []; } catch { return []; } },
          poeVistas: async (k, l) => { try { await env.DB.prepare('INSERT INTO ctfl_vistas (dono, ids, quando) VALUES (?1, ?2, ?3) ON CONFLICT(dono) DO UPDATE SET ids = excluded.ids, quando = excluded.quando').bind(k, JSON.stringify(l.slice(-400)), Date.now()).run(); } catch {} },
          premio: async (eh) => { const r = await env.DB.prepare('SELECT premio, quando FROM ctfl_premio WHERE email_h = ?1').bind(eh).first(); return r ? { premio: r.premio, quando: r.quando } : null; },
          poePremio: async (eh, o, prova) => env.DB.prepare('INSERT INTO ctfl_premio (email_h, premio, prova, quando) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(email_h) DO NOTHING').bind(eh, o.premio, prova, o.quando).run(),
          // g = quando gabaritou, c = quando completou o álbum
          hall: async () => ((await env.DB.prepare("SELECT h.nome AS nome, p.quando AS g, a.quando AS c FROM ctfl_hall h LEFT JOIN ctfl_premio p ON p.email_h = h.email_h AND p.premio = 'dourado' LEFT JOIN ctfl_album a ON a.email_h = h.email_h ORDER BY h.quando LIMIT 2000").all()).results || []),
          noHall: async (eh) => { const r = await env.DB.prepare('SELECT nome FROM ctfl_hall WHERE email_h = ?1').bind(eh).first(); return r ? r.nome : null; },
          poeHall: async (eh, nome) => env.DB.prepare('INSERT INTO ctfl_hall (email_h, nome, quando) VALUES (?1, ?2, ?3) ON CONFLICT(email_h) DO UPDATE SET nome = excluded.nome').bind(eh, nome, Date.now()).run(),
          tiraHall: async (eh) => env.DB.prepare('DELETE FROM ctfl_hall WHERE email_h = ?1').bind(eh).run(),
          // a coleção de artes: cada giro gasta uma chave única da prova; as imagens ficam no D1 em pedaços de base64 (fora do código do worker)
          usaGiro: async (k) => (((await env.DB.prepare('INSERT INTO ctfl_giro (chave, quando) VALUES (?1, ?2) ON CONFLICT(chave) DO NOTHING').bind(k, Date.now()).run()).meta || {}).changes || 0) > 0,
          giroUsado: async (k) => !!(await env.DB.prepare('SELECT 1 FROM ctfl_giro WHERE chave = ?1').bind(k).first()),
          girosDesde: async (eh, ms) => ((await env.DB.prepare('SELECT COUNT(*) AS n FROM ctfl_colecao WHERE email_h = ?1 AND quando >= ?2 AND arte < 12').bind(eh, ms).first()) || {}).n || 0,
          girosRede: async (ip, ms) => ((await env.DB.prepare('SELECT COUNT(*) AS n FROM ctfl_giro_rede WHERE ip_h = ?1 AND quando >= ?2').bind(ip, ms).first()) || {}).n || 0,
          contaRede: async (ip) => env.DB.prepare('INSERT INTO ctfl_giro_rede (ip_h, quando) VALUES (?1, ?2)').bind(ip, Date.now()).run(),
          poeArte: async (eh, n, prova) => env.DB.prepare('INSERT INTO ctfl_colecao (email_h, arte, prova, quando) VALUES (?1, ?2, ?3, ?4)').bind(eh, n, prova, Date.now()).run(),
          colecao: async (eh) => ((await env.DB.prepare('SELECT arte, COUNT(*) AS qtd, MIN(quando) AS quando FROM ctfl_colecao WHERE email_h = ?1 GROUP BY arte').bind(eh).all()).results || []),
          lendaria: async (eh) => (await env.DB.prepare('SELECT quando FROM ctfl_lendaria WHERE email_h = ?1').bind(eh).first()) || null,
          poeLendaria: async (eh) => env.DB.prepare('INSERT INTO ctfl_lendaria (email_h, quando) VALUES (?1, ?2) ON CONFLICT(email_h) DO NOTHING').bind(eh, Date.now()).run(),
          // a inscrição (só o hash do número), as provas aprovadas de cada uma, o álbum completo e o pedido do curso de graça
          poeInscricao: async (hn) => mudou(await env.DB.prepare('INSERT INTO ctfl_inscricao (num_h, quando) VALUES (?1, ?2) ON CONFLICT(num_h) DO NOTHING').bind(hn, Date.now()).run()),
          temInscricao: async (hn) => !!(await env.DB.prepare('SELECT 1 FROM ctfl_inscricao WHERE num_h = ?1').bind(hn).first()),
          poeAprovada: async (id, dono, quando) => env.DB.prepare('INSERT INTO ctfl_aprovada (prova, dono, quando) VALUES (?1, ?2, ?3) ON CONFLICT(prova) DO NOTHING').bind(id, dono, quando).run(),
          trocaDono: async (id, dono) => env.DB.prepare('UPDATE ctfl_aprovada SET dono = ?2 WHERE prova = ?1').bind(id, dono).run(),
          provasDe: async (dono, desde) => ((await env.DB.prepare('SELECT prova FROM ctfl_aprovada WHERE dono = ?1 AND quando >= ?2 ORDER BY quando DESC LIMIT 20').bind(dono, desde).all()).results || []).map((x) => x.prova),
          album: async (eh) => (await env.DB.prepare('SELECT quando FROM ctfl_album WHERE email_h = ?1').bind(eh).first()) || null,
          poeAlbum: async (eh, n) => {
            if (!mudou(await env.DB.prepare('INSERT INTO ctfl_album (email_h, quando) VALUES (?1, ?2) ON CONFLICT(email_h) DO NOTHING').bind(eh, Date.now()).run())) return false;
            await env.DB.prepare("INSERT INTO ctfl_colecao (email_h, arte, prova, quando) VALUES (?1, ?2, 'album', ?3)").bind(eh, n, Date.now()).run(); return true;
          },
          pedido: async (eh) => (await env.DB.prepare('SELECT id, curso, codigo, ate, quando FROM ctfl_pedido WHERE email_h = ?1 ORDER BY id DESC LIMIT 1').bind(eh).first()) || null,
          poePedido: async (eh, curso, ip) => { await env.DB.prepare('DELETE FROM ctfl_pedido WHERE email_h = ?1 AND codigo IS NULL').bind(eh).run(); await env.DB.prepare('INSERT INTO ctfl_pedido (email_h, curso, ip_h, quando) VALUES (?1, ?2, ?3, ?4)').bind(eh, curso, ip, Date.now()).run(); },
          pedidosAbertos: async () => ((await env.DB.prepare('SELECT p.id AS id, p.curso AS curso, p.quando AS quando, (SELECT COUNT(DISTINCT o.email_h) FROM ctfl_pedido o WHERE o.ip_h = p.ip_h) AS rede FROM ctfl_pedido p WHERE p.codigo IS NULL ORDER BY p.id LIMIT 50').all()).results || []),
          arte: async (n, tam) => {
            const rs = (await env.DB.prepare('SELECT dados FROM ctfl_arte WHERE n = ?1 AND tam = ?2 ORDER BY parte').bind(n, tam).all()).results || [];
            if (!rs.length) return null;
            const b64 = rs.map((x) => x.dados).join('');
            if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(b64);  // nativo: gasta quase nada de CPU
            const bin = atob(b64), u8 = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
            return u8;
          },
        };
        const ipH = await sha('ctfl-ip|' + (req.headers.get('cf-connecting-ip') || 'x'));
        const r = await rotasCtfl(u, req, { J, h, S, quem: (t) => quem(env, t), ipH, banco: CTFL_BANCO, segredo: CTFL_SEGREDO, artes: CTFL_ARTES, passa: (rota, n) => passa(env, req, rota, n), abreSessao: (x) => abreSessao(env, x), sorte: env.SORTE ? () => +env.SORTE : undefined });
        if (r) return r;
      }
      if (u.pathname === '/erro' && req.method === 'POST') return await anotaErro(req, env, h);
      if (u.pathname === '/vitrine' && req.method === 'GET') return await vitrine(req, env, h);
      // efetivações (júnior/pleno) de quem salva na nuvem: só o nível e a data, nada de aluno (o contador do site importa as de antes de 17/12)
      if (u.pathname === '/efetivacoes' && req.method === 'GET') {
        const r = await env.DB.prepare("SELECT json_extract(dados, '$.dados.efetivadoEm') AS j, json_extract(dados, '$.dados.promovidoEm') AS p FROM progresso WHERE j IS NOT NULL OR p IS NOT NULL").all();
        const itens = (r.results || []).flatMap((x) => [x.j && { quando: String(x.j), nivel: 'junior' }, x.p && { quando: String(x.p), nivel: 'pleno' }].filter(Boolean)).sort((a, b) => (a.quando < b.quando ? -1 : 1));
        return J({ itens }, 200, { ...h, 'cache-control': 'public, max-age=300' });
      }
      if (u.pathname === '/novo' && req.method === 'POST') {
        if (!(await passa(env, req, 'novo', 20))) return J({ erro: 'Muitas contas novas hoje. Tenta amanhã.' }, 429, h);
        const c = novoCodigo(), agora = Date.now();
        await env.DB.prepare('INSERT INTO progresso (chave, dados, tamanho, criado, atualizado) VALUES (?1, ?2, 2, ?3, ?3)').bind(await sha(limpo(c)), '{}', agora).run();
        return J({ codigo: c }, 201, h);
      }
      if (u.pathname === '/progresso' && req.method === 'GET') {
        if (!(await passa(env, req, 'ler', 300))) return J({ erro: 'Muitas tentativas hoje.' }, 429, h);
        const c = limpo(u.searchParams.get('c')); if (c.length !== 16) return J({ erro: 'Código inválido' }, 400, h);
        const r = await env.DB.prepare('SELECT dados, atualizado FROM progresso WHERE chave = ?1').bind(await sha(c)).first();
        if (!r) return J({ erro: 'Não achei esse código' }, 404, h);
        return J({ ...JSON.parse(r.dados), atualizado: r.atualizado }, 200, h);
      }
      if (u.pathname === '/progresso' && req.method === 'POST') {
        if (!(await passa(env, req, 'salvar', 3000))) return J({ erro: 'Muitos salvamentos hoje.' }, 429, h);
        const txt = await req.text(); if (txt.length > MAX + 200) return J({ erro: 'Progresso grande demais' }, 413, h);
        let b; try { b = JSON.parse(txt); } catch (e) { return J({ erro: 'JSON inválido' }, 400, h); }
        const c = limpo(b.c); if (c.length !== 16) return J({ erro: 'Código inválido' }, 400, h);
        const corpo = JSON.stringify({ conta: b.conta || null, dados: b.dados || null, bestiario: b.bestiario || null, versao: b.versao || 1 });
        if (corpo.length > MAX) return J({ erro: 'Progresso grande demais' }, 413, h);
        const r = await env.DB.prepare('UPDATE progresso SET dados = ?2, tamanho = ?3, atualizado = ?4 WHERE chave = ?1').bind(await sha(c), corpo, corpo.length, Date.now()).run();
        if (!r.meta || !r.meta.changes) return J({ erro: 'Não achei esse código' }, 404, h);
        return J({ ok: true }, 200, h);
      }
      return J({ erro: 'rota não existe' }, 404, h);
    } catch (e) { return J({ erro: e && e.message === 'grande' ? 'Progresso grande demais' : 'Falha no servidor' }, e && e.message === 'grande' ? 413 : 500, h); }
  },
  // limpa o contador de pedidos dos dias anteriores
  async scheduled(_ev, env) { await env.DB.prepare('DELETE FROM limite').run(); await env.DB.prepare('DELETE FROM erros WHERE ultimo < ?1').bind(Date.now() - 45 * 86400e3).run(); },
};
