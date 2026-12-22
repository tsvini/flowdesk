// Sala de Prova do CTFL (simulado do FlowDesk): sorteio da prova, correção e cartão de acesso.
// O banco de questões e o segredo dos códigos ficam em ctfl_banco.js (segredo: está no .gitignore, igual aos lendários).
// Rotas: POST /ctfl/eu {t} · POST /ctfl/prova {t, modo} · POST /ctfl/resp {t, id, n, r} · POST /ctfl/fim {t, id, respostas} · POST /ctfl/ativar {t, codigo}
//        POST /ctfl/girar {t, id} · POST /ctfl/giros {t, ids} · POST /ctfl/colecao {t} · POST /ctfl/arte {t, n, tam} · POST /ctfl/hall {} · POST /ctfl/hall/entrar {t, nome, aceite, id} · POST /ctfl/hall/sair {t}
// Roleta: a prova cronometrada aprovada (dentro do tempo, conferido aqui) vale 1 giro, e o gabarito vale 2. Cada giro sorteia aqui
// uma das artes do Vini (as repetidas podem sair). Quem acha a lendária ganha um curso de graça, uma vez por pessoa.
// Quem gabarita também ganha o cartão dourado e um lugar no Hall. No máximo GIROS_DIA giros por dia por conta.
// Grátis: 1 prova por semana, sem as explicações. Com o cartão (código que vem dentro do curso na Udemy): provas sem limite, modo estudo e as explicações do Vini.
// "S" é o armazenamento (o worker passa o D1; o teste local passa um Map): S.prova(id) / S.poeProva(id, o) / S.temAcesso(eh) / S.poeAcesso(eh, cod) / S.usouGratis(k) / S.marcaGratis(k)
//   S.premio(eh) / S.poePremio(eh, o, prova) / S.hall() / S.noHall(eh) / S.poeHall(eh, nome) / S.tiraHall(eh)
//   S.usaGiro(chave) (true só na primeira vez) / S.giroUsado(chave) / S.girosDesde(eh, ms) / S.poeArte(eh, n, prova) / S.colecao(eh) [{arte, qtd, quando}]
//   S.lendaria(eh) / S.poeLendaria(eh) / S.arte(n, tam) (os bytes da imagem ou null)

// a divisão oficial da prova (ISTQB, CTFL v4.0): 40 questões por capítulo e nível K
export const PLANO = { '1|1': 2, '1|2': 6, '2|1': 2, '2|2': 4, '3|1': 2, '3|2': 2, '4|2': 6, '4|3': 5, '5|1': 1, '5|2': 5, '5|3': 3, '6|1': 1, '6|2': 1 };
export const TEMPO = 60 * 60, CORTE = 26;
// a coleção: a chance de cada raridade (em %), dividida entre as artes dela. Os nomes e as imagens ficam no servidor (ctfl_premios.js e o D1).
export const CHANCE = { comum: 65, rara: 30, lendaria: 5 };
export const GIROS_DIA = 2;
const SETE_DIAS = 7 * 864e5;
const FOLGA = 120e3;  // a prova entregue até 2 minutos depois dos 60 ainda vale (rede lenta)
export const CURSOS = { ctfl: { nome: 'Simulado CTFL 4.0', slug: '' },  'vida-de-qa': { nome: 'Vida de QA', slug: 'vida-de-qa' }, cypress: { nome: 'Cypress para leigos', slug: 'cypress-para-leigos-testes-automatizados-do-zero' }, playwright: { nome: 'Playwright para leigos', slug: 'playwright-para-leigos-testes-automatizados-do-zero' } };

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
        q: `Para estimar o teste do módulo de relatórios, o Vinícius (QA) usou a estimativa de três pontos: otimista de ${a} dias, mais provável de ${m} dias e pessimista de ${b} dias. Qual é a estimativa (E)?`,
        alt: [
          { t: `${num(e)} dias.`, ok: true, pq: `E = (otimista + 4 × mais provável + pessimista) / 6 = (${a} + ${4 * m} + ${b}) / 6 = ${num(e)}.` },
          { t: `${num(media)} dias.`, pq: `Essa é a média simples dos três valores. A fórmula dá peso 4 ao mais provável.` },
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
// prova grátis: 1 por semana por conta (ou por rede, pra quem não tem conta), e no máximo 3 contas por rede na semana
// (criar contas novas não vira prova grátis sem fim; o 3 deixa folga pra quem divide a internet, como escritório e celular)
const CONTAS_POR_REDE = 3;
async function podeGratis(S, eh, ipH, sem) {
  if (await S.usouGratis(`${eh || ipH}|${sem}`)) return false;
  if (!eh) return true;
  for (let n = 1; n <= CONTAS_POR_REDE; n++) if (!(await S.usouGratis(`${ipH}|${sem}|c${n}`))) return true;
  return false;
}
async function marcaGratis(S, eh, ipH, sem) {
  await S.marcaGratis(`${eh || ipH}|${sem}`);
  if (!eh) return;
  for (let n = 1; n <= CONTAS_POR_REDE; n++) if (!(await S.usouGratis(`${ipH}|${sem}|c${n}`))) { await S.marcaGratis(`${ipH}|${sem}|c${n}`); return; }
}
const proximaSegunda = (ms) => { const d = new Date(semanaBR(ms) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 10); };

// ---------- a coleção ----------
// quantos giros a prova vale: aprovada na prova cronometrada, dentro do tempo, vale 1; o gabarito vale 2
export const girosDa = (p) => (p && p.modo === 'prova' && p.fim && p.fim.noPrazo ? (p.fim.acertos === p.qs.length ? 2 : p.fim.acertos >= CORTE ? 1 : 0) : 0);
const gabaritou = (p) => !!(p && p.modo === 'prova' && p.fim && p.fim.noPrazo && p.fim.acertos === p.qs.length);
export function sorteiaArte(artes, sorte = rnd()) {
  const quantas = (r) => artes.filter((a) => a.r === r).length;
  const peso = (a) => (CHANCE[a.r] || 0) / quantas(a.r);
  let x = sorte * artes.reduce((s, a) => s + peso(a), 0);
  for (const a of artes) { x -= peso(a); if (x < 0) return a; }
  return artes[artes.length - 1];
}
const inicioDoDiaBR = (ms) => { const d = new Date(ms - 3 * 3600e3); d.setUTCHours(0, 0, 0, 0); return d.getTime() + 3 * 3600e3; };
// a prova grátis pode ter sido feita antes de entrar na conta: vale a do mesmo lugar
const ehDono = (p, eh, ipH) => !!p && (p.dono === eh || p.dono === ipH);
async function garanteDourado(S, eh, p, id) {
  if (!gabaritou(p)) return false;
  const pm = await S.premio(eh);
  if (pm && pm.premio === 'dourado') return true;
  if (!pm) await S.poePremio(eh, { premio: 'dourado', quando: Date.now() }, id);
  const de = await S.premio(eh);
  return !!de && de.premio === 'dourado';
}

// ---------- rotas ----------
export async function rotasCtfl(u, req, ctx) {
  const { J, h, S, quem, ipH, banco, segredo, cupons = [], artes = [] } = ctx;
  if (!u.pathname.startsWith('/ctfl/') || req.method !== 'POST') return null;
  let b = {}; try { b = JSON.parse((await req.text()).slice(0, 20000) || '{}'); } catch { return J({ erro: 'Pedido inválido' }, 400, h); }
  const eh = b.t ? await quem(b.t) : null;
  if (b.t && !eh) return J({ erro: 'Sua sessão acabou. Entre de novo.' }, 401, h);
  const acesso = eh ? await S.temAcesso(eh) : false;

  if (u.pathname === '/ctfl/eu') {
    const col = eh ? await S.colecao(eh) : [], pm = eh ? await S.premio(eh) : null;
    return J({ conta: !!eh, acesso, gratis: await podeGratis(S, eh, ipH, semanaBR(Date.now())), proxima: proximaSegunda(Date.now()),
      dourado: !!pm && pm.premio === 'dourado', lendaria: eh ? !!(await S.lendaria(eh)) : false, colecao: { tem: col.length, total: artes.length } }, 200, h);
  }
  // ---------- Hall dos gabaritos (público: só o nome que a pessoa escolheu e a data) ----------
  if (u.pathname === '/ctfl/hall') return J({ itens: (await S.hall()).slice(0, 100) }, 200, h);
  if (u.pathname === '/ctfl/hall/entrar' || u.pathname === '/ctfl/hall/sair') {
    if (!eh) return J({ erro: 'Entre na sua conta.' }, 401, h);
    // o dourado vem com o gabarito: quem gabaritou sem conta e entrou depois manda o id da prova
    let dourado = false; const pm = await S.premio(eh);
    if (pm && pm.premio === 'dourado') dourado = true;
    else if (b.id) { const pg = await S.prova(String(b.id)); if (ehDono(pg, eh, ipH)) dourado = await garanteDourado(S, eh, pg, String(b.id)); }
    if (!dourado) return J({ erro: 'O Hall é pra quem gabaritou a prova cronometrada.' }, 403, h);
    if (u.pathname === '/ctfl/hall/sair') { await S.tiraHall(eh); return J({ ok: true, hall: null }, 200, h); }
    if (b.aceite !== true) return J({ erro: 'Marque que aceita mostrar seu nome no Hall.' }, 400, h);
    const nome = String(b.nome || '').normalize('NFC').replace(/\s+/g, ' ').trim();
    if (!/^[\p{L}][\p{L} .'-]{1,23}$/u.test(nome)) return J({ erro: 'Use só letras, de 2 a 24, do jeito que quer aparecer no Hall.' }, 400, h);
    await S.poeHall(eh, nome);
    return J({ ok: true, hall: nome }, 200, h);
  }
  // ---------- a coleção (fica guardada na conta) ----------
  if (u.pathname === '/ctfl/colecao' || u.pathname === '/ctfl/premio') {
    if (!eh) return J({ erro: 'Entre na sua conta pra ver a sua coleção.' }, 401, h);
    const col = await S.colecao(eh), pm = await S.premio(eh), le = await S.lendaria(eh), porN = {};
    for (const c of col) porN[c.arte] = c;
    const d = { total: artes.length, acesso, cartas: artes.map((a) => (porN[a.n] ? { n: a.n, r: a.r, nome: a.nome, qtd: porN[a.n].qtd, quando: porN[a.n].quando } : { n: a.n, r: a.r })),
      dourado: !!pm && pm.premio === 'dourado', hall: null, lendaria: null };
    if (d.dourado) d.hall = await S.noHall(eh);
    if (le) {
      // o curso grátis de quem achou a lendária: sem o cartão de acesso, o do CTFL; com o cartão, os outros cursos
      const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
      d.lendaria = { quando: le.quando, cursos: cupons.filter((x) => CURSOS[x.curso] && x.ate >= hoje && (acesso ? x.curso !== 'ctfl' : x.curso === 'ctfl')).map((x) => {
        const slug = x.slug || CURSOS[x.curso].slug;
        return { curso: x.curso, nome: CURSOS[x.curso].nome, codigo: x.codigo, ate: x.ate, link: slug ? `https://www.udemy.com/course/${slug}/?couponCode=${encodeURIComponent(x.codigo)}` : null };
      }) };
    }
    return J(d, 200, h);
  }
  if (u.pathname === '/ctfl/arte') {
    if (!eh) return J({ erro: 'Entre na sua conta.' }, 401, h);
    const n = +b.n, tam = b.tam === 'p' ? 'p' : 'g';
    if (!artes.some((a) => a.n === n) || !(await S.colecao(eh)).some((c) => c.arte === n)) return J({ erro: 'Essa arte ainda não é sua.' }, 403, h);
    const img = await S.arte(n, tam);
    if (!img) return J({ erro: 'Essa arte ainda não chegou no servidor.' }, 404, h);
    return new Response(img, { status: 200, headers: { ...h, 'content-type': 'image/webp', 'cache-control': 'private, max-age=86400' } });
  }
  if (u.pathname === '/ctfl/roleta') return J({ erro: 'A roleta mudou. Recarregue a página.' }, 410, h);
  // os giros guardados: o navegador lembra os ids das provas aprovadas, e aqui confere quantos giros cada uma ainda tem
  if (u.pathname === '/ctfl/giros') {
    const ids = (Array.isArray(b.ids) ? b.ids : []).slice(0, 10).map(String), r = [];
    for (const id of ids) {
      const pr = await S.prova(id), giros = girosDa(pr);
      if (!ehDono(pr, eh, ipH) || !giros || Date.now() - pr.fim.quando > SETE_DIAS) continue;
      let resta = 0; for (let i = 1; i <= giros; i++) if (!(await S.giroUsado(`${id}#${i}`))) resta++;
      if (resta) r.push({ id, restantes: resta, gabarito: gabaritou(pr), ate: pr.fim.quando + SETE_DIAS });
    }
    return J({ provas: r }, 200, h);
  }
  if (u.pathname === '/ctfl/girar') {
    if (!eh) return J({ erro: 'Entre na sua conta pra girar. A arte fica guardada nela.' }, 401, h);
    const id = String(b.id || ''), pr = id ? await S.prova(id) : null;
    if (!ehDono(pr, eh, ipH)) return J({ erro: 'Prova não encontrada.' }, 404, h);
    const giros = girosDa(pr);
    if (!giros) return J({ erro: 'O giro é pra quem passa na prova cronometrada, dentro do tempo.' }, 403, h);
    if (Date.now() - pr.fim.quando > SETE_DIAS) return J({ erro: 'Os giros valem até 7 dias depois da prova.' }, 403, h);
    if (!artes.length) return J({ erro: 'As artes ainda estão chegando. Seus giros ficam guardados por 7 dias.' }, 503, h);
    if ((await S.girosDesde(eh, inicioDoDiaBR(Date.now()))) >= GIROS_DIA) return J({ erro: `Hoje você já girou ${GIROS_DIA} vezes. Volte amanhã: os giros desta prova ficam guardados por 7 dias.` }, 429, h);
    // gasta um giro da prova (a chave é única: dois pedidos juntos não gastam o mesmo giro)
    let k = 0;
    for (let i = 1; i <= giros && !k; i++) if (await S.usaGiro(`${id}#${i}`)) k = i;
    if (!k) return J({ erro: 'Os giros desta prova já foram usados.', restantes: 0 }, 409, h);
    const dourado = await garanteDourado(S, eh, pr, id);
    const a = sorteiaArte(artes, ctx.sorte ? ctx.sorte() : rnd());  // ctx.sorte só existe no teste local
    await S.poeArte(eh, a.n, id);
    let curso = false;
    if (a.r === 'lendaria' && !(await S.lendaria(eh))) { await S.poeLendaria(eh); curso = true; }
    const col = await S.colecao(eh), minha = col.find((c) => c.arte === a.n);
    return J({ arte: { n: a.n, r: a.r, nome: a.nome }, qtd: minha ? minha.qtd : 1, tem: col.length, total: artes.length, restantes: giros - k, curso, dourado }, 200, h);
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
    const sem = semanaBR(Date.now());
    if (!acesso && !(await podeGratis(S, eh, ipH, sem))) return J({ erro: 'A prova grátis desta semana já foi feita.', proxima: proximaSegunda(Date.now()) }, 429, h);
    const p = montaProva(banco), id = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');
    await S.poeProva(id, { dono: eh || ipH, modo, acesso, criado: Date.now(), qs: p });
    if (!acesso) await marcaGratis(S, eh, ipH, sem);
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
    // a primeira entrega fica gravada: entregar de novo devolve o mesmo resultado (não dá pra corrigir depois de ver o gabarito)
    if (!p.fim) {
      const r = Array.isArray(b.respostas) ? b.respostas : [];
      const resp = p.qs.map((q, i) => (Number.isInteger(r[i]) && r[i] >= 0 && r[i] < q.alt.length ? r[i] : null));
      p.fim = { resp, acertos: resp.filter((x, i) => x === p.qs[i].certa).length, quando: Date.now(), noPrazo: Date.now() - p.criado <= TEMPO * 1000 + FOLGA };
      await S.poeProva(String(b.id), p);
    }
    const itens = p.qs.map((q, i) => ({ n: q.n, cap: q.cap, resposta: p.fim.resp[i], certo: p.fim.resp[i] === q.certa, ...(p.acesso ? explica(q) : { certa: q.certa, sec: q.sec }) }));
    const acertos = p.fim.acertos, caps = {};
    for (const x of itens) { caps[x.cap] = caps[x.cap] || { certas: 0, total: 0 }; caps[x.cap].total++; if (x.certo) caps[x.cap].certas++; }
    const giros = girosDa(p);
    let restantes = 0;
    if (giros && Date.now() - p.fim.quando <= SETE_DIAS) for (let i = 1; i <= giros; i++) if (!(await S.giroUsado(`${b.id}#${i}`))) restantes++;
    if (eh && gabaritou(p)) await garanteDourado(S, eh, p, String(b.id));
    return J({ acertos, total: itens.length, aprovado: acertos >= CORTE, corte: CORTE, caps, itens, acesso: p.acesso, gabaritou: gabaritou(p), giros, restantes }, 200, h);
  }
  return J({ erro: 'Rota não encontrada' }, 404, h);
}
