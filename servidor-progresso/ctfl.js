// Sala de Prova do CTFL (simulado do FlowDesk): sorteio da prova, correção e cartão de acesso.
// O banco de questões e o segredo dos códigos ficam em ctfl_banco.js (segredo: está no .gitignore, igual aos lendários).
// Rotas: POST /ctfl/eu {t} · POST /ctfl/prova {t, modo} · POST /ctfl/resp {t, id, n, r} · POST /ctfl/fim {t, id, respostas} · POST /ctfl/ativar {t, codigo}
// Grátis: 1 prova por semana, sem as explicações. Com o cartão (código que vem dentro do curso na Udemy): provas sem limite, modo estudo e as explicações do Vini.
// "S" é o armazenamento (o worker passa o D1; o teste local passa um Map): S.prova(id) / S.poeProva(id, o) / S.temAcesso(eh) / S.poeAcesso(eh, cod) / S.usouGratis(k) / S.marcaGratis(k)

// a divisão oficial da prova (ISTQB, CTFL v4.0): 40 questões por capítulo e nível K
export const PLANO = { '1|1': 2, '1|2': 6, '2|1': 2, '2|2': 4, '3|1': 2, '3|2': 2, '4|2': 6, '4|3': 5, '5|1': 1, '5|2': 5, '5|3': 3, '6|1': 1, '6|2': 1 };
export const TEMPO = 60 * 60, CORTE = 26;

const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const entre = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const um = (l) => l[Math.floor(rnd() * l.length)];
function embaralha(l) { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const num = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace('.', ','));
const lista = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);

// ---------- questões de técnica geradas na hora (números novos a cada prova) ----------
export const GERA = {
  particao(base) {
    const campo = um(['quantidade de usuários do plano', 'número de anexos por card', 'prazo do card, em dias']);
    const mn = entre(1, 20), mx = mn + entre(20, 80), meio = entre(mn + 2, mx - 2);
    return { ...base,
      q: `No FlowDesk, o campo "${campo}" aceita números inteiros de ${mn} a ${mx}. Valores fora disso são rejeitados. Usando particionamento de equivalência, só com números inteiros, qual conjunto de valores cobre todas as partições com o MENOR número de testes?`,
      alt: [
        { t: `${lista([mn - 1, meio, mx + 1])}.`, ok: true, pq: `São três partições: abaixo de ${mn} (inválida), de ${mn} a ${mx} (válida) e acima de ${mx} (inválida). Um valor de cada partição basta.` },
        { t: `${lista([mn, mx])}.`, pq: `Os dois valores estão na mesma partição válida. Faltam as duas partições inválidas.` },
        { t: `${lista([mn - 1, mn, mx, mx + 1])}.`, pq: `Cobre as três partições, mas com quatro testes. O mínimo é três.` },
        { t: `${lista([mn - 6, mn - 1, mx + 1])}.`, pq: `Falta a partição válida, de ${mn} a ${mx}. O ${mn - 6} e o ${mn - 1} estão na mesma partição.` }] };
  },
  limite2(base) {
    const mn = entre(5, 30), mx = mn + entre(15, 120);
    return { ...base,
      q: `O desconto do FlowDesk vale para pedidos de ${mn} a ${mx} itens (números inteiros). Usando a análise do valor limite de 2 valores, quais são os itens de cobertura?`,
      alt: [
        { t: `${lista([mn - 1, mn, mx, mx + 1])}.`, ok: true, pq: `Os limites são ${mn} e ${mx}. No método de 2 valores, cada limite vem junto do vizinho mais próximo da partição ao lado: ${mn - 1} e ${mx + 1}.` },
        { t: `${lista([mn, mx])}.`, pq: `Faltam os vizinhos das partições inválidas, ${mn - 1} e ${mx + 1}.` },
        { t: `${lista([mn - 1, mn, mn + 1, mx - 1, mx, mx + 1])}.`, pq: `Esse é o método de 3 valores, que pega os dois vizinhos de cada limite.` },
        { t: `${lista([0, mn, mx, mx * 10])}.`, pq: `0 e ${mx * 10} não são vizinhos dos limites. A técnica olha exatamente as bordas.` }] };
  },
  tres_pontos(base) {
    for (;;) {
      const a = entre(2, 6), m = a + entre(2, 6), b = m + entre(4, 14), s = a + 4 * m + b;
      if (s % 6) continue;
      const e = s / 6, media = (a + m + b) / 3, meio = (a + b) / 2, dp = (b - a) / 6;
      const vals = [e, media, m, meio].map(num);
      if (new Set(vals).size < 4) continue;
      return { ...base,
        q: `Pra estimar o teste do módulo de relatórios, o Vinícius (QA) usou a estimativa de três pontos: otimista de ${a} dias, mais provável de ${m} dias e pessimista de ${b} dias. Qual é a estimativa (E)?`,
        alt: [
          { t: `${num(e)} dias.`, ok: true, pq: `E = (otimista + 4 × mais provável + pessimista) / 6 = (${a} + ${4 * m} + ${b}) / 6 = ${num(e)}.` },
          { t: `${num(media)} dias.`, pq: `Essa é a média simples dos três valores. A fórmula dá peso 4 pro mais provável.` },
          { t: `${m} dias.`, pq: `Esse é só o valor mais provável, sem a fórmula.` },
          { t: `${num(meio)} dias.`, pq: `Essa é a média do otimista com o pessimista.` }],
        vini: `Fórmula da prova: E = (a + 4m + b) / 6. O desvio padrão é (b − a) / 6. Aqui deu ${num(e)} dias, com desvio de ${num(dp)}.` };
    }
  },
};

// monta uma prova de 40 questões na divisão oficial; a ordem das alternativas muda a cada prova
export function montaProva(banco) {
  const qs = [];
  for (const [chave, n] of Object.entries(PLANO)) {
    const [cap, k] = chave.split('|').map(Number);
    const pool = embaralha(banco.filter((q) => q.cap === cap && q.k === k));
    if (pool.length < n) throw new Error(`banco sem questões suficientes em ${chave}`);
    qs.push(...pool.slice(0, n));
  }
  // na prova real as questões vêm na ordem dos capítulos (dentro de cada capítulo, a ordem muda)
  const porCap = [1, 2, 3, 4, 5, 6].flatMap((c) => embaralha(qs.filter((q) => q.cap === c)));
  return porCap.map((base, i) => {
    const q = base.gen && GERA[base.gen] ? GERA[base.gen](base) : base;
    const alt = embaralha(q.alt);
    return { n: i + 1, id: base.id, cap: base.cap, k: base.k, lo: base.lo, sec: base.sec, q: q.q, alt: alt.map((a) => a.t), pq: alt.map((a) => a.pq), certa: alt.findIndex((a) => a.ok), vini: q.vini || base.vini };
  });
}
const publica = (p) => p.map((q) => ({ n: q.n, q: q.q, alt: q.alt }));
const explica = (q) => ({ certa: q.certa, pq: q.pq, vini: q.vini, sec: q.sec, lo: q.lo });

// ---------- o cartão: um código por mês, tirado do segredo (vale o do mês e o do mês anterior) ----------
async function codigoDoMes(segredo, ym) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('ctfl|' + ym)));
  const A = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  return 'CTFL-' + [...b.slice(0, 6)].map((x) => A[x % A.length]).join('');
}
const mesBR = (ms) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 7);
export async function codigosValidos(segredo, agora = Date.now()) {
  const d = new Date(agora - 3 * 3600e3); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1);
  return [await codigoDoMes(segredo, mesBR(agora)), await codigoDoMes(segredo, d.toISOString().slice(0, 7))];
}
// semana de segunda a domingo, no horário de Brasília
const semanaBR = (ms) => { const d = new Date(ms - 3 * 3600e3); const dia = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - dia); return d.toISOString().slice(0, 10); };
const proximaSegunda = (ms) => { const d = new Date(semanaBR(ms) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 10); };

// ---------- rotas ----------
export async function rotasCtfl(u, req, ctx) {
  const { J, h, S, quem, ipH, banco, segredo } = ctx;
  if (!u.pathname.startsWith('/ctfl/') || req.method !== 'POST') return null;
  let b = {}; try { b = JSON.parse((await req.text()).slice(0, 20000) || '{}'); } catch { return J({ erro: 'Pedido inválido' }, 400, h); }
  const eh = b.t ? await quem(b.t) : null;
  if (b.t && !eh) return J({ erro: 'Sua sessão acabou. Entre de novo.' }, 401, h);
  const acesso = eh ? await S.temAcesso(eh) : false;

  if (u.pathname === '/ctfl/eu') {
    return J({ conta: !!eh, acesso, gratis: !(await S.usouGratis(`${eh || ipH}|${semanaBR(Date.now())}`)), proxima: proximaSegunda(Date.now()) }, 200, h);
  }
  if (u.pathname === '/ctfl/ativar') {
    if (!eh) return J({ erro: 'Entre na sua conta pra ativar o cartão.' }, 401, h);
    const cod = String(b.codigo || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^CTFL/, 'CTFL-');
    if (!(await codigosValidos(segredo)).includes(cod)) return J({ erro: 'Esse código não vale. Confira o código na mensagem de boas-vindas do curso na Udemy.' }, 400, h);
    await S.poeAcesso(eh, cod);
    return J({ ok: true, acesso: true }, 200, h);
  }
  if (u.pathname === '/ctfl/prova') {
    const modo = b.modo === 'estudo' ? 'estudo' : 'prova';
    if (modo === 'estudo' && !acesso) return J({ erro: 'O modo estudo é pra quem tem o cartão de acesso.' }, 403, h);
    const k = `${eh || ipH}|${semanaBR(Date.now())}`;
    if (!acesso && (await S.usouGratis(k))) return J({ erro: 'A prova grátis desta semana já foi feita.', proxima: proximaSegunda(Date.now()) }, 429, h);
    const p = montaProva(banco), id = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');
    await S.poeProva(id, { dono: eh || ipH, modo, acesso, criado: Date.now(), qs: p });
    if (!acesso) await S.marcaGratis(k);
    return J({ id, modo, acesso, tempo: TEMPO, corte: CORTE, total: p.length, questoes: publica(p) }, 200, h);
  }
  const p = b.id ? await S.prova(String(b.id)) : null;
  if (!p || p.dono !== (eh || ipH)) return J({ erro: 'Prova não encontrada.' }, 404, h);
  if (u.pathname === '/ctfl/resp') {
    if (p.modo !== 'estudo' || !p.acesso) return J({ erro: 'Só no modo estudo.' }, 403, h);
    const q = p.qs.find((x) => x.n === +b.n); if (!q) return J({ erro: 'Questão não encontrada.' }, 404, h);
    return J({ n: q.n, certo: +b.r === q.certa, ...explica(q) }, 200, h);
  }
  if (u.pathname === '/ctfl/fim') {
    const r = Array.isArray(b.respostas) ? b.respostas : [];
    const itens = p.qs.map((q, i) => ({ n: q.n, cap: q.cap, resposta: Number.isInteger(r[i]) ? r[i] : null, certo: r[i] === q.certa, ...(p.acesso ? explica(q) : { certa: q.certa, sec: q.sec }) }));
    const acertos = itens.filter((x) => x.certo).length, caps = {};
    for (const x of itens) { caps[x.cap] = caps[x.cap] || { certas: 0, total: 0 }; caps[x.cap].total++; if (x.certo) caps[x.cap].certas++; }
    return J({ acertos, total: itens.length, aprovado: acertos >= CORTE, corte: CORTE, caps, itens, acesso: p.acesso }, 200, h);
  }
  return J({ erro: 'Rota não encontrada' }, 404, h);
}
