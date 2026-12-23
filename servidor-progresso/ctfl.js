// Sala de Prova do CTFL (simulado do FlowDesk): sorteio da prova, correção e cartão de acesso.
// O banco de questões e o segredo dos códigos ficam em ctfl_banco.js (segredo: está no .gitignore, igual aos lendários).
// Rotas (todas POST, com {t} = a sessão): /ctfl/eu · /ctfl/prova {modo} · /ctfl/resp {id, n, r} · /ctfl/fim {id, respostas} · /ctfl/ativar {codigo}
//        /ctfl/inscricao {} · /ctfl/entrar {numero} · /ctfl/adota {ids} · /ctfl/girar {id} · /ctfl/giros {ids} · /ctfl/colecao {} · /ctfl/arte {n, tam}
//        /ctfl/curso {curso} · /ctfl/pedidos {} (só número, curso e data) · /ctfl/hall {} · /ctfl/hall/entrar {nome, aceite, id} · /ctfl/hall/sair {}
// Inscrição: no lugar do e-mail e da senha, a pessoa ganha um número (VINI-7K2P-93QX). Aqui fica só o hash dele. Quem criou conta com e-mail continua entrando.
// Roleta: a prova cronometrada aprovada (dentro do tempo, conferido aqui) vale 1 giro, e o gabarito vale 2. Cada giro sorteia aqui
// uma das artes do Vini (as repetidas podem sair). No máximo GIROS_SEMANA giros por semana por inscrição, e GIROS_REDE por internet.
// Quem acha a lendária escolhe um curso de graça, uma vez por pessoa: o pedido avisa o Vinícius, e o cupom de 100% aparece só pra ela.
// Quem junta as 11 artes abre a arte secreta e entra pros colecionadores. Quem gabarita ganha o cartão dourado e um lugar no Hall.
// Grátis: 1 prova por dia, sem as explicações. Com o cartão (código que vem dentro do curso na Udemy): provas sem limite, modo estudo e as explicações do Vini.
// "S" é o armazenamento (as funções estão no worker.js).

// a divisão oficial da prova (ISTQB, CTFL v4.0): 40 questões por capítulo e nível K
export const PLANO = { '1|1': 2, '1|2': 6, '2|1': 2, '2|2': 4, '3|1': 2, '3|2': 2, '4|2': 6, '4|3': 5, '5|1': 1, '5|2': 5, '5|3': 3, '6|1': 1, '6|2': 1 };
export const TEMPO = 60 * 60, CORTE = 26;
// a coleção: a chance de cada raridade (em %), dividida entre as artes dela. Os nomes e as imagens ficam no servidor (ctfl_premios.js e o D1).
export const CHANCE = { comum: 65, rara: 30, lendaria: 5 };
export const GIROS_SEMANA = 1, GIROS_REDE = 6;
const VALE_GIRO = 14 * 864e5;  // 14 dias sempre pegam duas segundas: o segundo giro do gabarito dá pra usar na semana seguinte
const SECRETA = 12;  // a arte de quem completa as 11: não entra no sorteio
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

// a mistura de formatos por prova, medida nos simulados oficiais do ISTQB (A, B e D) que o BSTQB publica:
// duas = pede duas respostas · combina = associar, combinar ou ordenar · nega = "qual NÃO é" · quadro = com tabela, diagrama, história ou código
export const FORMATOS = { duas: 2, combina: 4, nega: 3, quadro: 5 };
const temQuadro = (q) => !!q.fig && q.fig.tipo !== 'lista' && q.fig.tipo !== 'pares';
const formato = (q) => (q.fmt === 'duas' || q.fmt === 'combina' || q.fmt === 'nega' ? q.fmt : temQuadro(q) ? 'quadro' : 'simples');

// monta uma prova de 40 questões na divisão oficial (capítulo e nível K) e com a mistura oficial de formatos
// vistas: os ids que a pessoa já viu, da mais antiga pra mais recente. Saem primeiro as que ela nunca viu e, depois, as que viu há mais tempo
export function montaProva(banco, vistas = []) {
  const vez = new Map(vistas.map((id, i) => [id, i + 1])), quando = (q) => vez.get(q.id) || 0;
  const vaga = { ...PLANO }, chave = (q) => `${q.cap}|${q.k}`, qs = [], usadas = new Set(), los = new Map();
  // o mesmo objetivo só se repete quando não tem outra opção
  const fila = (l) => embaralha(l).sort((a, b) => quando(a) - quando(b));
  const pega = (l, n) => {
    const novas = l.filter((q) => !quando(q)), velhas = l.filter(quando);
    for (const [lista, teto] of [[novas, 1], [novas, 2], [velhas, 1], [velhas, 2], [novas, 99], [velhas, 99]]) for (const q of lista) {
      if (n <= 0) return;
      if (usadas.has(q.id) || !vaga[chave(q)] || (los.get(q.lo) || 0) >= teto) continue;
      qs.push(q); usadas.add(q.id); los.set(q.lo, (los.get(q.lo) || 0) + 1); vaga[chave(q)]--; n--;
    }
  };
  for (const [f, n] of Object.entries(FORMATOS)) pega(fila(banco.filter((q) => formato(q) === f)), n);
  // o que faltar vem das questões simples; se não der, de qualquer uma
  for (const c of Object.keys(PLANO)) pega(fila(banco.filter((q) => chave(q) === c && formato(q) === 'simples')), vaga[c]);
  for (const c of Object.keys(PLANO)) { pega(fila(banco.filter((q) => chave(q) === c)), vaga[c]); if (vaga[c]) throw new Error(`banco sem questões suficientes em ${c}`); }
  // na prova real as questões vêm na ordem dos capítulos (dentro de cada capítulo, a ordem muda)
  const porCap = [1, 2, 3, 4, 5, 6].flatMap((c) => embaralha(qs.filter((q) => q.cap === c)));
  return porCap.map((base, i) => {
    const q = base.gen && GERA[base.gen] ? GERA[base.gen](base) : base;
    const alt = embaralha(q.alt), certas = alt.flatMap((a, j) => (a.ok ? [j] : []));
    return { n: i + 1, id: base.id, cap: base.cap, k: base.k, lo: base.lo, sec: base.sec, q: q.q, ...(q.fig ? { fig: q.fig } : {}), ...(q.q2 ? { q2: q.q2 } : {}), ...(certas.length > 1 ? { sel: certas.length } : {}),
      alt: alt.map((a) => a.t), pq: alt.map((a) => a.pq), certa: certas.length > 1 ? certas : certas[0], vini: q.vini || base.vini };
  });
}
const publica = (p) => p.map((q) => ({ n: q.n, q: q.q, ...(q.fig ? { fig: q.fig } : {}), ...(q.q2 ? { q2: q.q2 } : {}), ...(q.sel ? { sel: q.sel } : {}), alt: q.alt }));
const explica = (q) => ({ certa: q.certa, pq: q.pq, vini: q.vini, sec: q.sec, lo: q.lo });
// a resposta de uma questão: um número, ou uma lista em ordem quando ela pede duas. Inválida vira null (em branco)
export function limpaResposta(q, r) {
  const vale = (x) => Number.isInteger(x) && x >= 0 && x < q.alt.length;
  if (!q.sel) return vale(r) ? r : null;
  const l = [...new Set((Array.isArray(r) ? r : [r]).filter(vale))].sort((a, b) => a - b);
  return l.length && l.length <= q.sel ? l : null;
}
// nas de duas respostas, só vale o ponto quem marcou as duas certas (igual na prova oficial)
export const acertou = (q, r) => (q.sel ? Array.isArray(r) && r.length === q.certa.length && r.every((x, i) => x === q.certa[i]) : r === q.certa);

// ---------- o cartão: um código fixo, tirado do segredo (não muda com o mês: o arquivo da aula de Setup nunca vence) ----------
// Se o código vazar: some mais uma edição na lista e tire a antiga (quem já ativou o cartão continua com ele)
const EDICOES = ['curso-1'];
async function codigoDaEdicao(segredo, edicao) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('ctfl|' + edicao)));
  const A = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  return 'CTFL-' + [...b.slice(0, 6)].map((x) => A[x % A.length]).join('');
}
export const codigosValidos = (segredo) => Promise.all(EDICOES.map((e) => codigoDaEdicao(segredo, e)));
// semana de segunda a domingo, no horário de Brasília
const semanaBR = (ms) => { const d = new Date(ms - 3 * 3600e3); const dia = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - dia); return d.toISOString().slice(0, 10); };
const diaBR = (ms) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
// prova grátis: 1 por dia por pessoa (a inscrição, ou o navegador de quem ainda não tem), e no máximo 15 por rede no dia
// (limpar o navegador não vira prova grátis sem fim; o 15 deixa folga pra quem divide a internet, como escritório e celular)
const PROVAS_POR_REDE = 15;
const daRede = (ipH, dia) => Array.from({ length: PROVAS_POR_REDE }, (_, i) => `${ipH}|${dia}|c${i + 1}`);
// 'sim', 'fez' (essa pessoa já fez) ou 'rede' (essa internet já usou todas)
async function podeGratis(S, eh, nav, ipH, dia) {
  if (await S.usouGratis(`${eh || nav}|${dia}`)) return 'fez';
  return (await S.quantosGratis(daRede(ipH, dia))) < PROVAS_POR_REDE ? 'sim' : 'rede';
}
async function marcaGratis(S, eh, nav, ipH, dia) {
  if (eh) await S.marcaGratis(`${eh}|${dia}`);
  await S.marcaGratis(`${nav}|${dia}`);  // quem sai da inscrição não ganha outra prova neste navegador
  const n = await S.quantosGratis(daRede(ipH, dia)); await S.marcaGratis(`${ipH}|${dia}|c${n + 1}`);
}
const proximaSegunda = (ms) => { const d = new Date(semanaBR(ms) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 10); };

// ---------- a coleção ----------
// quantos giros a prova vale: aprovada na prova cronometrada, dentro do tempo, vale 1; o gabarito vale 2
export const girosDa = (p) => (p && p.modo === 'prova' && p.fim && p.fim.noPrazo ? (p.fim.acertos === p.qs.length ? 2 : p.fim.acertos >= CORTE ? 1 : 0) : 0);
const gabaritou = (p) => !!(p && p.modo === 'prova' && p.fim && p.fim.noPrazo && p.fim.acertos === p.qs.length);
export function sorteiaArte(todas, sorte = rnd()) {
  const artes = sorteaveis(todas);
  const quantas = (r) => artes.filter((a) => a.r === r).length;
  const peso = (a) => (CHANCE[a.r] || 0) / quantas(a.r);
  let x = sorte * artes.reduce((s, a) => s + peso(a), 0);
  for (const a of artes) { x -= peso(a); if (x < 0) return a; }
  return artes[artes.length - 1];
}
const inicioDaSemanaBR = (ms) => new Date(semanaBR(ms) + 'T03:00:00Z').getTime();  // segunda, meia-noite de Brasília
const sorteaveis = (artes) => artes.filter((a) => CHANCE[a.r]);
// a prova grátis pode ter sido feita antes de entrar na conta: vale a do mesmo lugar
// quem ainda não tem inscrição é reconhecido pelo navegador, não pela internet: dá pra começar no Wi-Fi e entregar no 4G
const ehDono = (p, eh, nav, ipH) => !!p && (p.dono === eh || p.dono === nav || p.dono === ipH);
async function garanteDourado(S, eh, p, id) {
  if (!gabaritou(p)) return false;
  const pm = await S.premio(eh);
  if (pm && pm.premio === 'dourado') return true;
  if (!pm) await S.poePremio(eh, { premio: 'dourado', quando: Date.now() }, id);
  const de = await S.premio(eh);
  return !!de && de.premio === 'dourado';
}

// ---------- a inscrição ----------
const ALFA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';  // sem 0/O, 1/I/L
const novoNumero = () => { let r = ''; while (r.length < 8) { const x = crypto.getRandomValues(new Uint8Array(1))[0]; if (x < 248) r += ALFA[x % 31]; } return `VINI-${r.slice(0, 4)}-${r.slice(4)}`; };
const limpaNumero = (n) => { const x = String(n || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^VINI/, ''); return /^[2-9A-HJKMNP-Z]{8}$/.test(x) ? `VINI-${x.slice(0, 4)}-${x.slice(4)}` : null; };
const sha = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, '0')).join('');
const hashNumero = (n) => sha('ctfl-insc|' + n);
// juntou as 11: abre a arte secreta (uma vez) e entra pros colecionadores
async function garanteAlbum(S, eh, artes, col) {
  const falta = sorteaveis(artes).some((a) => !col.some((c) => c.arte === a.n));
  if (falta || !artes.some((a) => a.n === SECRETA)) return false;
  return await S.poeAlbum(eh, SECRETA);  // true só na primeira vez
}
const hojeBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const opcoesCurso = (acesso) => Object.keys(CURSOS).filter((k) => CURSOS[k].slug && !(acesso && k === 'ctfl')).map((k) => ({ curso: k, nome: CURSOS[k].nome }));

// ---------- rotas ----------
export async function rotasCtfl(u, req, ctx) {
  const { J, h, S, quem, ipH, banco, segredo, artes = [], passa = async () => true, abreSessao } = ctx;
  if (!u.pathname.startsWith('/ctfl/') || req.method !== 'POST') return null;
  let b = {}; try { b = JSON.parse((await req.text()).slice(0, 20000) || '{}'); } catch { return J({ erro: 'Pedido inválido' }, 400, h); }
  const eh = b.t ? await quem(b.t) : null;
  if (b.t && !eh) return J({ erro: 'Sua sessão acabou. Entre de novo.' }, 401, h);
  const acesso = eh ? await S.temAcesso(eh) : false;
  const nav = /^[0-9a-f]{32}$/.test(String(b.nav || '')) ? await sha(`ctfl-nav|${b.nav}`) : ipH;

  if (u.pathname === '/ctfl/eu') {
    const agora = Date.now(), col = eh ? await S.colecao(eh) : [], pm = eh ? await S.premio(eh) : null, dourado = !!pm && pm.premio === 'dourado', album = eh ? !!(await S.album(eh)) : false;
    const pode = await podeGratis(S, eh, nav, ipH, diaBR(agora));
    // proxima: a segunda em que os giros liberam de novo (a prova grátis libera todo dia)
    return J({ conta: !!eh, acesso, ritmo: 'dia', gratis: pode === 'sim', rede: pode === 'rede', proxima: proximaSegunda(agora), dourado, album, hall: eh && (dourado || album) ? await S.noHall(eh) : null,
      lendaria: eh ? !!(await S.lendaria(eh)) : false, giros: { usados: eh ? await S.girosDesde(eh, inicioDaSemanaBR(agora)) : 0, limite: GIROS_SEMANA },
      colecao: { tem: col.filter((c) => c.arte !== SECRETA).length, total: sorteaveis(artes).length } }, 200, h);
  }
  // ---------- a inscrição ----------
  if (u.pathname === '/ctfl/inscricao') {
    if (eh) return J({ erro: 'Você já tem uma inscrição.' }, 409, h);
    if (!(await passa('ctfl-insc', 20))) return J({ erro: 'Muitas inscrições novas hoje nesta internet. Tente amanhã.' }, 429, h);
    for (let i = 0; i < 5; i++) { const n = novoNumero(), hn = await hashNumero(n); if (await S.poeInscricao(hn)) return J({ token: await abreSessao(hn), numero: n }, 201, h); }
    return J({ erro: 'Não consegui criar a inscrição agora. Tente de novo.' }, 500, h);
  }
  if (u.pathname === '/ctfl/entrar') {
    if (!(await passa('ctfl-ent', 30))) return J({ erro: 'Muitas tentativas hoje nesta internet. Tente amanhã.' }, 429, h);
    const n = limpaNumero(b.numero), hn = n ? await hashNumero(n) : null;
    if (!hn || !(await S.temInscricao(hn))) return J({ erro: 'Não achei essa inscrição. Confira o número no seu cartão.' }, 404, h);
    return J({ token: await abreSessao(hn), numero: n }, 200, h);
  }
  // as provas feitas antes de ter a inscrição, neste mesmo lugar, passam pra ela (junto com os giros e a prova grátis do dia)
  if (u.pathname === '/ctfl/adota') {
    if (!eh) return J({ erro: 'Entre com a sua inscrição.' }, 401, h);
    let n = 0;
    for (const id of (Array.isArray(b.ids) ? b.ids : []).slice(0, 10).map(String)) {
      const pr = await S.prova(id); if (!pr || pr.dono === eh || !ehDono(pr, eh, nav, ipH)) continue;
      pr.dono = eh; await S.poeProva(id, pr); await S.trocaDono(id, eh); n++;
      if (!pr.acesso && diaBR(pr.criado) === diaBR(Date.now())) await S.marcaGratis(`${eh}|${diaBR(Date.now())}`);
      await garanteDourado(S, eh, pr, id);
    }
    return J({ ok: true, adotadas: n }, 200, h);
  }
  // ---------- os Halls (público: só o nome que a pessoa escolheu, a data e em qual ela está) ----------
  if (u.pathname === '/ctfl/hall') {
    const l = await S.hall();
    return J({ gabaritos: l.filter((x) => x.g).map((x) => ({ nome: x.nome, quando: x.g })).sort((a, b2) => a.quando - b2.quando).slice(0, 1000),
      colecionadores: l.filter((x) => x.c).map((x) => ({ nome: x.nome, quando: x.c })).sort((a, b2) => a.quando - b2.quando).slice(0, 1000) }, 200, h);
  }
  if (u.pathname === '/ctfl/hall/entrar' || u.pathname === '/ctfl/hall/sair') {
    if (!eh) return J({ erro: 'Entre com a sua inscrição.' }, 401, h);
    // o dourado vem com o gabarito: quem gabaritou sem conta e entrou depois manda o id da prova
    let dourado = false; const pm = await S.premio(eh);
    if (pm && pm.premio === 'dourado') dourado = true;
    else if (b.id) { const pg = await S.prova(String(b.id)); if (ehDono(pg, eh, nav, ipH)) dourado = await garanteDourado(S, eh, pg, String(b.id)); }
    if (!dourado && !(await S.album(eh))) return J({ erro: 'O Hall é pra quem gabaritou a prova cronometrada ou completou o álbum.' }, 403, h);
    if (u.pathname === '/ctfl/hall/sair') { await S.tiraHall(eh); return J({ ok: true, hall: null }, 200, h); }
    if (b.aceite !== true) return J({ erro: 'Marque que aceita mostrar seu nome no Hall.' }, 400, h);
    const nome = String(b.nome || '').normalize('NFC').replace(/\s+/g, ' ').trim();
    if (!/^[\p{L}][\p{L} .'-]{1,23}$/u.test(nome)) return J({ erro: 'Use só letras, de 2 a 24, do jeito que quer aparecer no Hall.' }, 400, h);
    await S.poeHall(eh, nome);
    return J({ ok: true, hall: nome }, 200, h);
  }
  // ---------- a coleção (fica guardada na conta) ----------
  if (u.pathname === '/ctfl/colecao' || u.pathname === '/ctfl/premio') {
    if (!eh) return J({ erro: 'Entre com a sua inscrição pra ver a sua coleção.' }, 401, h);
    let col = await S.colecao(eh); if (await garanteAlbum(S, eh, artes, col)) col = await S.colecao(eh);
    const pm = await S.premio(eh), le = await S.lendaria(eh), porN = {};
    for (const c of col) porN[c.arte] = c;
    const d = { total: sorteaveis(artes).length, acesso, cartas: artes.map((a) => (porN[a.n] ? { n: a.n, r: a.r, nome: a.nome, qtd: porN[a.n].qtd, quando: porN[a.n].quando } : { n: a.n, r: a.r })),
      dourado: !!pm && pm.premio === 'dourado', album: !!(await S.album(eh)), hall: null, lendaria: null };
    if (d.dourado || d.album) d.hall = await S.noHall(eh);
    if (le) {
      const pe = await S.pedido(eh), c = pe && CURSOS[pe.curso];
      d.lendaria = { quando: le.quando, opcoes: opcoesCurso(acesso), pedido: c ? { curso: pe.curso, nome: c.nome, quando: pe.quando, codigo: pe.codigo || null, ate: pe.ate || null, vencido: !!pe.codigo && pe.ate < hojeBR(),
        link: pe.codigo ? `https://www.udemy.com/course/${c.slug}/?couponCode=${encodeURIComponent(pe.codigo)}` : null } : null };
    }
    return J(d, 200, h);
  }
  // o curso de graça de quem achou a lendária: a pessoa escolhe, o Vinícius é avisado e libera um cupom só dela
  if (u.pathname === '/ctfl/curso') {
    if (!eh) return J({ erro: 'Entre com a sua inscrição.' }, 401, h);
    if (!(await S.lendaria(eh))) return J({ erro: 'O curso de graça é pra quem achou uma arte lendária.' }, 403, h);
    if (!opcoesCurso(acesso).some((o) => o.curso === b.curso)) return J({ erro: 'Escolha um dos cursos da lista.' }, 400, h);
    const pe = await S.pedido(eh);
    if (pe && pe.codigo && pe.ate >= hojeBR()) return J({ erro: 'O seu cupom já saiu e ainda está valendo.' }, 409, h);
    if (!pe || pe.codigo || pe.curso !== b.curso) await S.poePedido(eh, b.curso, ipH);
    return J({ ok: true }, 200, h);
  }
  // os pedidos sem cupom, pro aviso por e-mail: só o número do pedido, o curso e a data
  if (u.pathname === '/ctfl/pedidos') return J({ pedidos: (await S.pedidosAbertos()).map((x) => ({ id: x.id, curso: x.curso, nome: (CURSOS[x.curso] || {}).nome || x.curso, quando: x.quando, rede: x.rede })) }, 200, h);
  if (u.pathname === '/ctfl/arte') {
    if (!eh) return J({ erro: 'Entre com a sua inscrição.' }, 401, h);
    const n = +b.n, tam = b.tam === 'p' ? 'p' : 'g';
    if (!artes.some((a) => a.n === n) || !(await S.colecao(eh)).some((c) => c.arte === n)) return J({ erro: 'Essa arte ainda não é sua.' }, 403, h);
    const img = await S.arte(n, tam);
    if (!img) return J({ erro: 'Essa arte ainda não chegou no servidor.' }, 404, h);
    return new Response(img, { status: 200, headers: { ...h, 'content-type': 'image/webp', 'cache-control': 'private, max-age=86400' } });
  }
  if (u.pathname === '/ctfl/roleta') return J({ erro: 'A roleta mudou. Recarregue a página.' }, 410, h);
  // os giros guardados: os da inscrição (valem em qualquer navegador) e os das provas que este navegador lembra
  if (u.pathname === '/ctfl/giros') {
    const ids = [...new Set([...(eh ? await S.provasDe(eh, Date.now() - VALE_GIRO) : []), ...(Array.isArray(b.ids) ? b.ids : []).slice(0, 10).map(String)])].slice(0, 30), r = [];
    for (const id of ids) {
      const pr = await S.prova(id), giros = girosDa(pr);
      if (!ehDono(pr, eh, nav, ipH) || !giros || Date.now() - pr.fim.quando > VALE_GIRO) continue;
      let resta = 0; for (let i = 1; i <= giros; i++) if (!(await S.giroUsado(`${id}#${i}`))) resta++;
      if (resta) r.push({ id, restantes: resta, gabarito: gabaritou(pr), ate: pr.fim.quando + VALE_GIRO });
    }
    return J({ provas: r }, 200, h);
  }
  if (u.pathname === '/ctfl/girar') {
    if (!eh) return J({ erro: 'Entre com a sua inscrição pra girar. A arte fica guardada nela.' }, 401, h);
    const id = String(b.id || ''), pr = id ? await S.prova(id) : null;
    if (!ehDono(pr, eh, nav, ipH)) return J({ erro: 'Prova não encontrada.' }, 404, h);
    const giros = girosDa(pr);
    if (!giros) return J({ erro: 'O giro é pra quem passa na prova cronometrada, dentro do tempo.' }, 403, h);
    if (Date.now() - pr.fim.quando > VALE_GIRO) return J({ erro: 'Os giros valem até 14 dias depois da prova.' }, 403, h);
    if (!artes.length) return J({ erro: 'As artes ainda estão chegando. Seus giros ficam guardados por 14 dias.' }, 503, h);
    const seg = inicioDaSemanaBR(Date.now()), lib = proximaSegunda(Date.now()).split('-').reverse().slice(0, 2).join('/');
    if ((await S.girosDesde(eh, seg)) >= GIROS_SEMANA) return J({ erro: `Você já usou o seu giro desta semana. Na segunda, ${lib}, libera outro.`, limite: true }, 429, h);
    if ((await S.girosRede(ipH, seg)) >= GIROS_REDE) return J({ erro: `Esta internet já usou os ${GIROS_REDE} giros da semana. Na segunda, ${lib}, libera de novo.`, limite: true }, 429, h);
    // gasta um giro da prova (a chave é única: dois pedidos juntos não gastam o mesmo giro)
    let k = 0;
    for (let i = 1; i <= giros && !k; i++) if (await S.usaGiro(`${id}#${i}`)) k = i;
    if (!k) return J({ erro: 'Os giros desta prova já foram usados.', restantes: 0 }, 409, h);
    const dourado = await garanteDourado(S, eh, pr, id);
    const a = sorteiaArte(artes, ctx.sorte ? ctx.sorte() : rnd());  // ctx.sorte só existe no teste local
    await S.poeArte(eh, a.n, id); await S.contaRede(ipH);
    let curso = false;
    if (a.r === 'lendaria' && !(await S.lendaria(eh))) { await S.poeLendaria(eh); curso = true; }
    const col = await S.colecao(eh), minha = col.find((c) => c.arte === a.n), sec = artes.find((x) => x.n === SECRETA);
    const album = await garanteAlbum(S, eh, artes, col);
    return J({ arte: { n: a.n, r: a.r, nome: a.nome }, qtd: minha ? minha.qtd : 1, tem: col.filter((c) => c.arte !== SECRETA).length, total: sorteaveis(artes).length, restantes: giros - k, curso, dourado,
      semana: Math.max(0, GIROS_SEMANA - (await S.girosDesde(eh, seg))), album: album ? { n: sec.n, r: sec.r, nome: sec.nome } : null }, 200, h);
  }
  if (u.pathname === '/ctfl/ativar') {
    if (!eh) return J({ erro: 'Entre com a sua inscrição pra ativar o cartão.' }, 401, h);
    const cod = String(b.codigo || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^CTFL/, 'CTFL-');
    if (!(await codigosValidos(segredo)).includes(cod)) return J({ erro: 'Esse código não vale. Confira o código nos recursos da aula de Setup do curso.' }, 400, h);
    await S.poeAcesso(eh, cod);
    return J({ ok: true, acesso: true }, 200, h);
  }
  if (u.pathname === '/ctfl/prova') {
    const modo = b.modo === 'estudo' ? 'estudo' : 'prova';
    if (modo === 'estudo' && !acesso) return J({ erro: 'O modo estudo é pra quem tem o cartão de acesso.' }, 403, h);
    const dia = diaBR(Date.now());
    const pode = acesso ? 'sim' : await podeGratis(S, eh, nav, ipH, dia);
    if (pode !== 'sim') return J({ erro: pode === 'rede' ? 'Esta internet já usou todas as provas grátis de hoje.' : 'A prova grátis de hoje já foi feita. Amanhã libera outra.', proxima: proximaSegunda(Date.now()) }, 429, h);
    // quem entrou com a inscrição leva junto o que este navegador já viu
    const vistas = [...new Set([...(eh ? await S.vistas(nav) : []), ...(await S.vistas(eh || nav))].reverse())].reverse();
    const p = montaProva(banco, vistas), id = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');
    await S.poeProva(id, { dono: eh || nav, modo, acesso, criado: Date.now(), qs: p });
    const novas = p.map((q) => q.id); await S.poeVistas(eh || nav, [...vistas.filter((x) => !novas.includes(x)), ...novas]);
    if (!acesso) await marcaGratis(S, eh, nav, ipH, dia);
    return J({ id, modo, acesso, tempo: TEMPO, corte: CORTE, total: p.length, questoes: publica(p) }, 200, h);
  }
  const p = b.id ? await S.prova(String(b.id)) : null;
  if (!ehDono(p, eh, nav, ipH)) return J({ erro: 'Prova não encontrada.' }, 404, h);
  if (u.pathname === '/ctfl/resp') {
    if (p.modo !== 'estudo' || !p.acesso) return J({ erro: 'Só no modo estudo.' }, 403, h);
    const q = p.qs.find((x) => x.n === +b.n); if (!q) return J({ erro: 'Questão não encontrada.' }, 404, h);
    const r = limpaResposta(q, Array.isArray(b.r) ? b.r : +b.r);
    if (r == null || (q.sel && r.length < q.sel)) return J({ erro: 'Resposta inválida.' }, 400, h);
    return J({ n: q.n, certo: acertou(q, r), ...explica(q) }, 200, h);
  }
  if (u.pathname === '/ctfl/fim') {
    // a primeira entrega fica gravada: entregar de novo devolve o mesmo resultado (não dá pra corrigir depois de ver o gabarito)
    if (!p.fim) {
      const r = Array.isArray(b.respostas) ? b.respostas : [];
      const resp = p.qs.map((q, i) => limpaResposta(q, r[i]));
      p.fim = { resp, acertos: resp.filter((x, i) => acertou(p.qs[i], x)).length, quando: Date.now(), noPrazo: Date.now() - p.criado <= TEMPO * 1000 + FOLGA };
      await S.poeProva(String(b.id), p);
    }
    const itens = p.qs.map((q, i) => ({ n: q.n, cap: q.cap, resposta: p.fim.resp[i], certo: acertou(q, p.fim.resp[i]), ...(p.acesso ? explica(q) : { certa: q.certa, sec: q.sec }) }));
    const acertos = p.fim.acertos, caps = {};
    for (const x of itens) { caps[x.cap] = caps[x.cap] || { certas: 0, total: 0 }; caps[x.cap].total++; if (x.certo) caps[x.cap].certas++; }
    const giros = girosDa(p);
    let restantes = 0;
    if (giros && Date.now() - p.fim.quando <= VALE_GIRO) for (let i = 1; i <= giros; i++) if (!(await S.giroUsado(`${b.id}#${i}`))) restantes++;
    if (giros) await S.poeAprovada(String(b.id), p.dono, p.fim.quando);
    if (eh && gabaritou(p)) await garanteDourado(S, eh, p, String(b.id));
    return J({ acertos, total: itens.length, aprovado: acertos >= CORTE, corte: CORTE, caps, itens, acesso: p.acesso, gabaritou: gabaritou(p), giros, restantes }, 200, h);
  }
  return J({ erro: 'Rota não encontrada' }, 404, h);
}
