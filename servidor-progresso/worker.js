// Progresso do FlowDesk na nuvem (curso Vida de QA), grátis no plano free da Cloudflare (Workers + D1).
// O aluno não tem senha aqui: tem um código de progresso (ex.: FD7K-2M9Q-XA4T-PW3E). Quem tem o código continua de onde parou.
// O código é aleatório (80 bits) e só o hash dele fica no banco.
// Rotas: POST /novo · GET /progresso?c=CODIGO · POST /progresso {c, conta, dados, bestiario}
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
export default {
  async fetch(req, env) {
    const o = req.headers.get('origin') || '', ok = ORIGENS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o), h = ok ? cors(o) : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers: h });
    if (!ok) return J({ erro: 'origem não permitida' }, 403, h);
    const u = new URL(req.url);
    try {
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
    } catch (e) { return J({ erro: 'Falha no servidor' }, 500, h); }
  },
  // limpa o contador de pedidos dos dias anteriores
  async scheduled(_ev, env) { await env.DB.prepare('DELETE FROM limite').run(); },
};
