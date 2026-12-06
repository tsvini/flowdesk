// Progresso do FlowDesk na nuvem (curso Vida de QA), grátis no plano free da Cloudflare (Workers + D1).
// O aluno não tem senha aqui: tem um código de progresso (ex.: FD7K-2M9Q-XA4T-PW3E). Quem tem o código continua de onde parou.
// O código é aleatório (80 bits) e só o hash dele fica no banco.
// Rotas: POST /novo · GET /progresso?c=CODIGO · POST /progresso {c, conta, dados, bestiario}
// Conta de aluno (e-mail e senha): POST /conta/criar {email, chave} · POST /conta/entrar {email, chave} · POST /conta/salvar {t, conta, dados, bestiario}
// A "chave" é a senha já derivada no navegador (PBKDF2, 100 mil voltas): a senha nunca chega aqui. O e-mail fica só como hash.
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
export default {
  async fetch(req, env) {
    const o = req.headers.get('origin') || '', ok = ORIGENS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o), h = ok ? cors(o) : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers: h });
    if (!ok) return J({ erro: 'origem não permitida' }, 403, h);
    const u = new URL(req.url);
    try {
      if (u.pathname.startsWith('/conta/')) { const r = await contaRotas(u, req, env, h); if (r) return r; }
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
  async scheduled(_ev, env) { await env.DB.prepare('DELETE FROM limite').run(); },
};
