// FlowDesk: site de treino do curso Vida de QA.
// Cada aluno cria a própria conta. Tudo fica salvo só no navegador dele (localStorage).
// A sprint muda sozinha: começa na 14 (com os bugs da sprint) e vira 15 quando o aluno termina a missão do EP08.
// ?versao=14, 15 ou 16 na URL força uma versão só naquela visita (pra testar).
'use strict';

// ---------- armazenamento ----------
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* navegador sem armazenamento */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } },
};
const qs = new URLSearchParams(location.search);
const LIMITE_ANEXO = 5 * 1024 * 1024;
const FORMATOS = ['pdf', 'png', 'jpg', 'jpeg'];

const contas = () => LS.get('fd:contas', {});
const sessao = () => LS.get('fd:sessao', null);
const chaveDados = () => 'fd:dados:' + sessao();
let D = null;
// versões novas do site completam o que faltar nos dados antigos, sem apagar nada do aluno
const migra = (d) => { if (!d) return d; const base = semente(); for (const k of Object.keys(base)) if (d[k] === undefined) d[k] = base[k]; for (const k of Object.keys(base.chat || {})) if (d.chat && !d.chat[k]) d.chat[k] = base.chat[k]; return d; };
const garanteDia2 = (d) => { const f = (d.cards || []).find((c) => c.id === 'FD-101'); if (!f || f.coluna !== 'dev') return;
  const dia2 = d.dia2 || (d.conquistas || []).some((c) => c !== 'ep00') || ((d.planos || {})['FD-101'] || []).length > 0;
  if (!dia2) return; f.coluna = 'qa'; const tp = (d.chat || {})['time-produto']; if (tp && !tp.some((m) => /pronto pra QA/.test(m.tx))) tp.push({ de: 'gabriela', tx: 'Bom dia! O FD-101 tá pronto pra QA, pode testar quando quiser 🚀', quando: agora() }); };
const dados = () => { if (!D) { D = migra(LS.get(chaveDados(), null)); anotaBase(); if (D) { garanteDia2(D); andaSprint(D); garanteDesafio(D); garanteD2(D); } } return D; };
// ---------- várias abas abertas ----------
// Cada aba guarda uma cópia do progresso (D). Antes de salvar, a aba junta o que as outras gravaram, em vez de passar por cima.
// _base é o progresso como esta aba viu pela última vez: comparando com ele dá pra saber o que mudou aqui e o que mudou lá.
let _base = null, _baseDe = null, _digitou = false;
const ABAS = !window.Cypress;  // nos testes do aluno tem uma aba só, e o próprio teste mexe no armazenamento
const cru = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
function anotaBase() { _baseDe = chaveDados(); _base = cru(_baseDe); }
const _obj = (x) => !!x && typeof x === 'object';
const _igual = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const _comId = (l) => l.every((x) => _obj(x) && x.id !== undefined);
function junta(base, meu, deles) {
  if (_igual(meu, base) || _igual(meu, deles)) return deles;
  if (_igual(deles, base)) return meu;
  if (Array.isArray(meu) && Array.isArray(deles)) {
    const b = Array.isArray(base) ? base : [], id = _comId(meu) && _comId(deles) && _comId(b), k = (x) => (id ? String(x.id) : JSON.stringify(x));
    if (!id && b.length && [...b, ...meu, ...deles].every(_obj) && meu.length >= b.length && deles.length >= b.length) {  // lista sem id (cenários do plano, mensagens): a posição vale, porque a rodada aponta pra ela
      const r = b.map((x, i) => junta(x, meu[i], deles[i])), novos = deles.slice(b.length), tem = new Set(novos.map(k));
      return [...r, ...novos, ...meu.slice(b.length).filter((x) => !tem.has(k(x)))];
    }
    const mb = new Map(b.map((x) => [k(x), x])), mm = new Map(meu.map((x) => [k(x), x])), md = new Set(deles.map(k)), r = [];
    for (const x of deles) { const c = k(x); if (mm.has(c)) r.push(id ? junta(mb.get(c), mm.get(c), x) : x); else if (!mb.has(c) || (id && !_igual(x, mb.get(c)))) r.push(x); }  // apagado aqui e parado lá: sai
    for (const x of meu) { const c = k(x); if (!md.has(c) && (!mb.has(c) || (id && !_igual(x, mb.get(c))))) r.push(x); }
    return r;
  }
  if (_obj(meu) && _obj(deles) && !Array.isArray(meu) && !Array.isArray(deles)) {
    const b = _obj(base) ? base : {}, r = {};
    for (const c of new Set([...Object.keys(deles), ...Object.keys(meu)])) { const v = junta(b[c], meu[c], deles[c]); if (v !== undefined) r[c] = v; }
    return r;
  }
  return meu === undefined ? deles : meu;
}
// passa o resultado pra dentro do mesmo objeto, porque a tela aberta segura referências pra ele (o card, a lista de cenários...)
function passaPra(alvo, novo) {
  const cabe = (a, n) => _obj(a) && _obj(n) && Array.isArray(a) === Array.isArray(n);
  if (Array.isArray(alvo)) {
    const id = _comId(alvo) && _comId(novo), m = new Map(alvo.map((x) => [id ? x.id : JSON.stringify(x), x]));
    const l = novo.map((n) => { const a = m.get(id ? n.id : JSON.stringify(n)); return cabe(a, n) ? passaPra(a, n) : n; });
    alvo.length = 0; for (const x of l) alvo.push(x); return alvo;
  }
  for (const c of Object.keys(alvo)) if (!(c in novo)) delete alvo[c];
  for (const c of Object.keys(novo)) { if (cabe(alvo[c], novo[c])) passaPra(alvo[c], novo[c]); else alvo[c] = novo[c]; }
  return alvo;
}
// traz pra esta aba o que as outras gravaram; devolve true se veio coisa nova
function juntaAbas() {
  if (!ABAS || !D || _baseDe !== chaveDados()) return false;
  const la = cru(_baseDe); if (!la || la === _base) return false;
  try { const deles = JSON.parse(la); if (!_obj(deles)) return false; const antes = JSON.stringify(D);
    passaPra(D, JSON.parse(JSON.stringify(junta(_base ? JSON.parse(_base) : {}, JSON.parse(antes), deles)))); _base = la; return JSON.stringify(D) !== antes;
  } catch (e) { return false; }
}
const salvar = () => {
  if (ABAS && _baseDe && _baseDe !== chaveDados() && _base) { location.reload(); return; }  // outra aba trocou de conta: não grava o progresso de um aluno na conta do outro
  juntaAbas(); LS.set(chaveDados(), D); anotaBase(); _digitou = false; nuvemSalva();
};
// outra aba gravou: junta na hora e, quando o aluno voltar pra cá, mostra a tela atualizada (sem perder o que ele estiver digitando)
let _abaVelha = false;
if (ABAS) {
  addEventListener('input', () => { _digitou = true; }, true);
  const digitando = () => _digitou || [...document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"], .modal-fundo')].some((m) => m.getClientRects().length && getComputedStyle(m).visibility !== 'hidden' && getComputedStyle(m).opacity !== '0');
  const mostra = () => {
    if (!_abaVelha || document.visibilityState !== 'visible' || !document.hasFocus()) return;
    if (!digitando()) { _abaVelha = false; location.reload(); return; }
    if (document.querySelector('[data-test="aba-atualizar"]')) return;
    const b = document.createElement('div'); b.className = 'toast'; b.dataset.test = 'aba-atualizar'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>Seu progresso mudou em outra aba. Termina o que está fazendo e atualiza a página.</span><button type="button" class="toast-x" aria-label="Fechar mensagem">×</button>';
    b.querySelector('button').onclick = () => b.remove(); document.body.appendChild(b); setTimeout(() => b.remove(), 12000);
  };
  addEventListener('storage', (e) => {
    const s = sessao();
    if (e.key === 'fd:sessao') { if (_baseDe) _abaVelha = true; mostra(); return; }
    if (!s || (e.key !== chaveDados() && e.key !== 'fd:bestiario:' + s)) return;
    if (e.key === chaveDados() ? juntaAbas() : e.oldValue !== e.newValue) _abaVelha = true;
  });
  addEventListener('focus', () => setTimeout(mostra, 60)); document.addEventListener('visibilitychange', () => setTimeout(mostra, 60));
}
// sem ninguém logado (tela de login), a versão é a mais nova que este navegador já viu
const _conq = (LS.get(chaveDados(), null) || {}).conquistas || Object.keys(localStorage).filter((k) => k.startsWith('fd:dados:')).flatMap((k) => (LS.get(k, null) || {}).conquistas || []);
const VERSAO = qs.get('versao') ? Math.min(18, Math.max(14, +qs.get('versao') || 14)) : (_conq.includes('ep20') ? 18 : _conq.includes('d1') ? 17 : _conq.includes('ep12') ? 16 : _conq.includes('ep08') ? 15 : 14);
// modo regressão (módulo 4): ?regressao=duplicado,rascunho,periodo,layout traz bugs antigos de volta nesta aba; ?regressao= (vazio) desliga
const REGR_OPCOES = ['duplicado', 'rascunho', 'periodo', 'layout', 'rotulo', 'foco', 'ordem', 'acessibilidade', 'cor', 'lista-lenta'];
// módulo 8: a tela nova do novo chamado (botão só com ícone) chega depois do incidente do módulo 7
const M8 = _conq.includes('ep51');
const REGR = (() => { try { if (qs.has('regressao')) sessionStorage.setItem('fd:regressao', qs.get('regressao') || ''); return new Set((sessionStorage.getItem('fd:regressao') || '').split(',').map((x) => x.trim()).filter((x) => REGR_OPCOES.includes(x))); } catch (e) { return new Set(); } })();
// bugs plantados por versão
const BUG = {
  tituloSoEspacos: VERSAO < 15,  // aceita título só com espaços (não usa trim)
  anexo5mbExato: VERSAO < 15,    // recusa o arquivo de exatamente 5 MB (usa >= em vez de >)
  titulo100: VERSAO === 15,      // regressão da correção: com o trim, o limite virou < 100 em vez de <= 100
  duplicado: VERSAO === 17 || REGR.has('duplicado'),      // o botão só trava depois que o servidor responde: com rede lenta, dois cliques criam dois chamados
  buscaAcento: VERSAO === 17,    // o servidor tira o acento dos títulos, mas não o da busca
  buscaEmoji: VERSAO === 17,     // a tela corta a busca em 30 posições e pode partir um emoji no meio (URIError)
  rascunho: VERSAO === 17 || REGR.has('rascunho'),  // o rascunho do novo chamado fica numa chave só do navegador e não sai no logout
  periodo: REGR.has('periodo'),  // volta o bug do Desafio 1: "últimos 7 dias" deixa hoje de fora
  layout: REGR.has('layout'),    // no celular, o botão "+ Novo chamado" some da lista de chamados
};
// bestiário de bugs (js/bestiario.js): ligado pra todo mundo desde o lançamento. ?bestiario=0 desliga neste navegador, ?bestiario=1 liga de novo.
// Ligado: o bestiário entra no lugar da caça (menu e início) e a câmera de evidência aparece em todas as telas.
// No Cypress e em navegador automatizado ele fica desligado (a câmera não cobre nada nos testes do aluno), a não ser com ?bestiario=1.
const BEST = (() => { try { if (qs.has('bestiario')) localStorage.setItem('fd:bestiario-on', qs.get('bestiario') === '0' ? '0' : '1'); const v = localStorage.getItem('fd:bestiario-on'); if (v === '1') return true; if (v === '0' || v === '') return false; return !(window.Cypress || navigator.webdriver); } catch (e) { return false; } })();
const BS_TOTAL = 39;  // criaturas comuns e raras do js/bestiario.js (os 3 lendários do mês e os 6 chefões dos desafios ficam à parte)
const BS_CHEFOES = ['filtro-distraido', 'ladrao-de-hoje', 'esquecido', 'comilao', 'camera-muda', 'pesadao'];
// o Bosstiário (chefões) abre no Desafio 1; o Bestiário, no EP22 (começo do módulo 4)
const bsBossLib = (d = dados()) => !!d && (d.conquistas || []).includes('ep14');
const bsBestLib = (d = dados()) => !!d && (d.conquistas || []).includes('ep20');
const APP_V = (document.currentScript && (document.currentScript.src.split('v=')[1] || '')) || '';
const bsCap = () => (LS.get('fd:bestiario:' + sessao(), null) || {}).cap || {};
const bsCapturados = () => Object.keys(bsCap()).filter((k) => !BS_CHEFOES.includes(k)).length;
const bsChefoes = () => BS_CHEFOES.filter((k) => bsCap()[k]).length;
// progresso na nuvem (servidor-progresso/, Cloudflare grátis): a conta (e-mail e senha) também existe no servidor, e o FlowDesk salva sozinho.
// Entrando com o mesmo e-mail e senha em outro computador, tudo volta. A senha nunca sai do navegador: vai só a chave derivada (PBKDF2).
const NUVEM_URL = 'https://flowdesk-progresso.tsvini111.workers.dev';
const NUVEM = BEST && !window.Cypress && !navigator.webdriver && /^https?:$/.test(location.protocol) && !!(window.crypto && crypto.subtle);
const SO_LOCAL = ['lucas@flowdesk.com', 'aluno@teste.com'];  // contas de teste do time: ficam só no navegador
// aviso de erros: quando o site quebra no navegador de um aluno, o servidor anota o erro e a página (nada do aluno).
// Só no site de verdade (fora do Cypress e de navegador automatizado), no máximo 5 avisos por página aberta.
(() => {
  if (window.Cypress || navigator.webdriver || !/\.github\.io$/.test(location.hostname)) return;
  const ua = navigator.userAgent, nav = (/Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Outro') + (/Mobi|Android/.test(ua) ? ' celular' : '');
  let n = 0; const vistos = new Set();
  const manda = (msg, fonte, linha) => {
    msg = String(msg || '').slice(0, 300); fonte = String(fonte || '');
    if (!msg || n >= 5 || /ResizeObserver loop|^Script error\.?$/i.test(msg) || /-extension:\/\//.test(fonte)) return;
    const k = msg + '|' + fonte + '|' + linha; if (vistos.has(k)) return; vistos.add(k); n++;
    const corpo = JSON.stringify({ msg, fonte: fonte.replace(location.origin, '').slice(0, 160), linha: +linha || 0, pg: (document.body && document.body.dataset.page) || location.pathname, v: APP_V, nav });
    try { if (navigator.sendBeacon) navigator.sendBeacon(NUVEM_URL + '/erro', new Blob([corpo], { type: 'text/plain' })); else fetch(NUVEM_URL + '/erro', { method: 'POST', body: corpo, keepalive: true }).catch(() => {}); } catch (x) { /* sem rede */ }
  };
  addEventListener('error', (e) => { if (!e.message) return; manda(e.message, e.filename, e.lineno); });
  addEventListener('unhandledrejection', (e) => { const r = e.reason, st = r && r.stack ? String(r.stack).split('\n').find((l) => /\.js/.test(l)) || '' : ''; const m = st.match(/(https?:\/\/[^\s)]+?):(\d+):\d+/); manda('Promise: ' + ((r && r.message) || r), m ? m[1] : '', m ? m[2] : 0); });
})();
const contaNuvem = () => contas()[sessao()] || {};
async function chaveDe(email, senha) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('flowdesk|' + email.trim().toLowerCase()), iterations: 100000 }, k, 256);
  return [...new Uint8Array(bits)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function nuvemPede(rota, corpo) { const r = await fetch(NUVEM_URL + rota, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(corpo) }); let j = {}; try { j = await r.json(); } catch (x) { /* resposta vazia */ } return { status: r.status, ok: r.ok, j }; }
const pesoDe = (d, b) => ((d && d.conquistas) || []).length * 10 + Object.keys((b && b.cap) || {}).length;
const guardaConta = (e, mudanca) => { const cs = contas(); cs[e] = { ...(cs[e] || {}), ...mudanca }; LS.set('fd:contas', cs); };
// liga a conta deste navegador à nuvem: cria lá com a mesma senha, ou entra se ela já existir
async function nuvemLiga(e) {
  const c = contas()[e]; if (!c || !(c.senha || c.chave) || c.token || c.nuvem === 'ocupado' || SO_LOCAL.includes(e)) return;
  try {
    const chave = c.chave || await chaveDe(e, c.senha);
    if (c.senha) { const cs = contas(); delete cs[e].senha; cs[e].chave = chave; LS.set('fd:contas', cs); }  // a senha não fica mais guardada em texto
    let r = await nuvemPede('/conta/criar', { email: e, chave });
    if (r.status === 409) {
      r = await nuvemPede('/conta/entrar', { email: e, chave });
      if (!r.ok) { guardaConta(e, { nuvem: r.status === 401 ? 'ocupado' : undefined }); return; }
      // a mesma conta já tinha progresso na nuvem: fica o que estiver mais adiantado
      if (pesoDe(r.j.dados, r.j.bestiario) > pesoDe(LS.get('fd:dados:' + e, null), LS.get('fd:bestiario:' + e, null))) { if (r.j.dados) LS.set('fd:dados:' + e, r.j.dados); if (r.j.bestiario) LS.set('fd:bestiario:' + e, r.j.bestiario); D = null; }
    }
    if (r.ok && r.j.token) guardaConta(e, { token: r.j.token, nuvem: 'ok' });
  } catch (x) { /* sem conexão: tenta de novo na próxima vez */ }
}
let _nuvemT = null;
function nuvemSalva(ja) { if (!NUVEM || !sessao()) return; clearTimeout(_nuvemT); _nuvemT = setTimeout(() => { _nuvemT = null; nuvemEnvia(); }, ja ? 50 : 15000); }
async function nuvemEnvia(beacon) {
  const e = sessao(); if (!NUVEM || !contas()[e] || SO_LOCAL.includes(e)) return;
  if (!contas()[e].token) { if (beacon) return; await nuvemLiga(e); if (!contas()[e].token) return; }
  const c = contas()[e], corpo = JSON.stringify({ t: c.token, conta: { nome: c.nome, criadaEm: c.criadaEm }, dados: LS.get('fd:dados:' + e, null), bestiario: LS.get('fd:bestiario:' + e, null) });
  if (beacon && navigator.sendBeacon) { navigator.sendBeacon(NUVEM_URL + '/conta/salvar', new Blob([corpo], { type: 'text/plain' })); return; }
  try { const r = await fetch(NUVEM_URL + '/conta/salvar', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: corpo, keepalive: corpo.length < 60000 }); if (r.status === 401) guardaConta(e, { token: undefined }); } catch (x) { /* sem conexão */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && _nuvemT) { clearTimeout(_nuvemT); _nuvemT = null; nuvemEnvia(true); } });
// caça aos bugs: endereço do Worker (vazio = temporada ainda não aberta)
const CACA_API = 'https://flowdesk-caca-bugs.tsvini111.workers.dev';  // caça aos bugs aberta (temporada 1)
// ajuste fino por contexto (compatibilidade entre telas)
const _K = [[2521, 2396, 2958], [3223, 3349, 3525], [2641, 3778, 1525]];
const _hk = (k) => { let h = 7; for (const ch of k) h = (h * 33 + ch.charCodeAt(0)) >>> 0; return h % 4093; };
const _h = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
const _sl = () => ['fl', '0w', 'd3', 'sk'].join('') + String.fromCharCode(81) + 6 * 7;
// registra, sem avisar, que o comportamento aconteceu de verdade neste navegador
function _pv(k) {
  const pc = CACA_API && LS.get('fd:placar', null); if (!pc || pc.encerrada || !_c(k)) return;
  const T = pc.temporada || 1, n = _K[T - 1].indexOf(_hk(k)) + 1, p = LS.get(('fd:caca-prova:' + sessao()), {}), id = T + '-' + n;
  if (n < 1 || p[id]) return; const q = Date.now(); p[id] = { t: T, n, q, tk: _h(`${T}|${n}|${q}|${_sl()}`) }; LS.set(('fd:caca-prova:' + sessao()), p);
}
const _c = (k) => { const pc = CACA_API && LS.get('fd:placar', null); if (!pc || pc.encerrada) return 0; let h = 7; for (const ch of k) h = (h * 33 + ch.charCodeAt(0)) >>> 0; return (_K[(pc.temporada || 1) - 1] || []).includes(h % 4093) ? 1 : 0; };

// ---------- utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const agora = () => new Date().toISOString();
const dataBR = (iso) => { const d = new Date(iso); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const hora = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
// mensagem de outro dia mostra a data junto (senão 10:12 de ontem aparece acima de 09:24 de hoje)
const horaChat = (iso) => { const d = new Date(iso); return d.toDateString() === new Date().toDateString() ? hora(iso) : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' · ' + hora(iso); };
const tamanho = (b) => b >= 1048576 ? (b / 1048576).toFixed(2).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const extensao = (n) => (n.split('.').pop() || '').toLowerCase();
function toast(msg, mal = false) {
  $$('.toast').forEach((t) => t.remove());
  const t = document.createElement('div');
  t.className = 'toast' + (mal ? ' mal' : ''); t.setAttribute('data-test', mal ? 'toast-erro' : 'toast-sucesso'); t.setAttribute('role', 'status');
  t.innerHTML = `<span>${(mal ? '✕ ' : '✓ ') + esc(msg)}</span><button type="button" class="toast-x" aria-label="Fechar mensagem" data-test="fechar-toast">×</button>`; document.body.appendChild(t);
  // fica tempo suficiente pra ler (mais se for erro), pausa com o mouse em cima, e tem botão de fechar
  let resta = mal ? 9000 : 6500, ini = Date.now(), tm = setTimeout(() => t.remove(), resta);
  t.onmouseenter = () => { clearTimeout(tm); resta -= Date.now() - ini; };
  t.onmouseleave = () => { ini = Date.now(); tm = setTimeout(() => t.remove(), Math.max(1500, resta)); };
  t.querySelector('.toast-x').onclick = () => t.remove();
}
const recado = (msg) => sessionStorage.setItem('fd:toast', msg);
function mostraRecado() { const m = sessionStorage.getItem('fd:toast'); if (m) { sessionStorage.removeItem('fd:toast'); toast(m); } }

// ---------- dados iniciais de toda conta nova ----------
const PESSOAS = {
  beatriz: { nome: 'Beatriz', papel: 'PM' }, rafael: { nome: 'Rafael', papel: 'PO' },
  gabriela: { nome: 'Gabriela', papel: 'Dev' }, lucas: { nome: 'Lucas', papel: 'Tech lead' },
  vinicius: { nome: 'Vinícius', papel: 'QA sênior' }, voce: { nome: 'Você', papel: 'QA' },
};
const TIME = [
  ['rafael', 'Escreve as histórias e os critérios. Dúvida de regra é com ele.'],
  ['gabriela', 'Desenvolve o FD-101. Achou bug? Ela quer saber primeiro.'],
  ['lucas', 'Cuida da arquitetura e puxa a daily às 9h15.'],
  ['beatriz', 'Decide prioridade e data de release.'],
  ['vinicius', 'QA sênior, seu mentor. Pode perguntar qualquer coisa.'],
];
const COLUNAS = [['afazer', 'A fazer'], ['dev', 'Desenvolvimento'], ['qa', 'Pronto pra QA'], ['teste', 'Em teste'], ['concluido', 'Concluído']];
const STATUS = ['Aberto', 'Em andamento', 'Resolvido', 'Fechado'];
const REGRAS = ['Título obrigatório', 'Descrição obrigatória', 'Título até 100 caracteres', 'Anexo opcional: PDF, PNG ou JPG até 5 MB', 'Mensagem de sucesso e tela do chamado', 'Status inicial: Aberto'];
const REGRA_ESPACOS = 'Título só com espaços conta como vazio';
if (VERSAO >= 16) REGRAS.push(REGRA_ESPACOS);  // o Rafael respondeu a dúvida do cenário 9: virou regra na Sprint 16
const CLIENTES = [
  { nome: 'Padaria Pão Quente', contato: 'Marta Souza', plano: 'Básico' },
  { nome: 'Mercado Bom Preço', contato: 'Carlos Lima', plano: 'Profissional' },
  { nome: 'Clínica Vida', contato: 'Dra. Helena Rocha', plano: 'Profissional' },
  { nome: 'Auto Peças Silva', contato: 'Jorge Silva', plano: 'Básico' },
  { nome: 'Escola Aprender', contato: 'Paula Mendes', plano: 'Empresarial' },
  { nome: 'Studio Fit', contato: 'Renan Alves', plano: 'Básico' },
];
function semente() {
  const dia = (d, h, m = 12) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h, m, 0, 0); return x.toISOString(); };
  const ch = (id, titulo, descricao, cliente, status, d, h) => ({ id, titulo, descricao, cliente, status, criadoEm: dia(d, h), criadoPor: 'Cliente', anexo: null, historico: [{ quando: dia(d, h), tx: 'Chamado criado com status Aberto' }] });
  return {
    versaoDados: 1,
    proximoChamado: 1009, proximoBug: 1,
    chamados: [
      ch(1001, 'Não consigo acessar o painel', 'Desde ontem aparece "sessão expirada" logo depois do login.', 'Padaria Pão Quente', 'Resolvido', 9, 10),
      ch(1002, 'Erro ao emitir nota fiscal', 'Quando clico em emitir, a tela fica carregando e não termina.', 'Mercado Bom Preço', 'Em andamento', 6, 15),
      ch(1003, 'Como cadastrar um novo atendente?', 'Contratamos uma pessoa nova e não achei onde cadastrar.', 'Clínica Vida', 'Resolvido', 5, 9),
      ch(1004, 'Relatório mensal veio em branco', 'O relatório de outubro foi gerado sem nenhuma linha.', 'Auto Peças Silva', 'Aberto', 3, 11),
      ch(1005, 'Notificações por e-mail não chegam', 'Os clientes não recebem o aviso de chamado respondido.', 'Escola Aprender', 'Em andamento', 2, 14),
      ch(1006, 'Quero mudar o plano para o anual', 'Gostaria de passar do plano mensal para o anual.', 'Studio Fit', 'Fechado', 2, 16),
      ch(1007, 'Lentidão ao abrir a lista de chamados', 'A lista demora uns 20 segundos pra aparecer.', 'Mercado Bom Preço', 'Aberto', 1, 10),
      ch(1008, 'ajuda', '.', 'Padaria Pão Quente', 'Aberto', 0, 8),
    ],
    cards: [
      { id: 'FD-097', titulo: 'Tela de login', coluna: 'concluido', resp: 'gabriela', tipo: 'story', prioridade: 'Alta', ...FD097 },
      { id: 'FD-101', titulo: 'Criar chamado', coluna: 'dev', resp: 'voce', tipo: 'story', prioridade: 'Normal', descricao: 'Clientes criam chamados sem informação, e depois ninguém sabe o que fazer com eles. Melhorar a tela de criar chamado.',
        criterios: ['Título é obrigatório', 'Descrição é obrigatória', 'Título aceita até 100 caracteres', 'Anexo é opcional: PDF, PNG ou JPG, até 5 MB', 'Depois de criar: mensagem de sucesso e ida pra tela do chamado', 'Chamado novo começa com status Aberto'], ok: [], comentarios: [] },
      { id: 'FD-102', titulo: 'Anexar arquivo ao chamado', coluna: 'dev', resp: 'gabriela', tipo: 'story', prioridade: 'Normal', descricao: 'Permitir anexar mais de um arquivo depois que o chamado já foi criado.', criterios: [], ok: [], comentarios: [] },
      { id: 'FD-104', titulo: 'Filtrar chamados por cliente', coluna: 'afazer', resp: 'rafael', tipo: 'story', prioridade: 'Baixa', descricao: 'Na lista de chamados, filtrar pelo nome do cliente.', criterios: [], ok: [], comentarios: [] },
      { id: 'FD-106', titulo: 'Exportar relatório em PDF', coluna: 'afazer', resp: 'rafael', tipo: 'story', prioridade: 'Baixa', descricao: 'Exportar o relatório mensal em PDF.', criterios: [], ok: [], comentarios: [] },
    ],
    planos: { 'FD-101': [] },
    chat: {
      'time-produto': [
        { de: 'beatriz', tx: 'Bem-vindo ao time! Eu cuido das prioridades e das releases 👋', quando: dia(0, 9, 5) },
        { de: 'rafael', tx: 'E aí! Os cards que você vai testar saem de mim.', quando: dia(0, 9, 5) },
        { de: 'gabriela', tx: 'Oi! Se achar bug, me chama primeiro 😅', quando: dia(0, 9, 5) },
        { de: 'lucas', tx: 'Seja bem-vindo. Daily às 9h15.', quando: dia(0, 9, 5) },
      ],
      geral: [{ de: 'beatriz', tx: 'Lembrete: review da sprint na sexta às 16h.', quando: dia(1, 11) }],
      releases: [{ de: 'lucas', tx: 'Release da Sprint 13 publicada. Próxima: sexta, depois da review.', quando: dia(4, 18) }],
      bugs: [{ de: 'vinicius', tx: 'Aqui a gente avisa quando abre bug. Sempre com o link do card 😉', quando: dia(1, 10) }],
    },
  };
}


// ---------- sprints novas: a Gabriela entrega as correções e os bugs andam sozinhos ----------
function andaSprint(d, v = VERSAO, grava = true) {
  d.sprints = d.sprints || {}; let mudou = false;
  const com = (c, tx) => c.comentarios.push({ de: 'gabriela', tx, quando: agora() });
  if (v >= 15 && !d.sprints[15]) {
    d.sprints[15] = agora(); mudou = true;
    bugsDe(d).filter((b) => b.coluna !== 'concluido').forEach((b) => { b.coluna = 'qa'; b.corrigidoEm = 15; const t = textoBug(b);
      com(b, /espa[çc]o/i.test(t) ? 'Corrigi os dois. O título agora ignora espaços, e o limite do anexo aceita 5 MB certinho. Pode testar.' : /anexo|mb|arquivo/i.test(t) ? 'Corrigi na Sprint 15: o limite do anexo agora aceita 5 MB certinho. Pode testar.' : 'Corrigi na Sprint 15. Pode testar.'); });
    d.chat.releases.push({ de: 'lucas', tx: 'Release da Sprint 15 publicada em homologação: correções dos bugs do FD-101.', quando: agora() });
    d.chat.bugs.push({ de: 'gabriela', tx: 'Corrigi os bugs que você abriu. Estão em Pronto pra QA. Pode testar 🙏', quando: agora() });
  }
  // reteste que falhou na Sprint 15 (arquivo errado, passos diferentes do report): a Gabriela olha de novo e devolve pra Pronto pra QA,
  // senão o bug fica parado com ela até a Sprint 16 e a missão do EP10 trava
  if (v === 15) bugsDe(d).filter((b) => b.reaberto && b.corrigidoEm === 15 && b.coluna === 'afazer').forEach((b) => {
    const ult = (b.retestes || []).slice(-1)[0];
    if (!ult || Date.now() - Date.parse(ult.quando) < 60000) return;
    b.coluna = 'qa'; b.reaberto = false; mudou = true;
    const t = textoBug(b), titulo = /espa[çc]o/i.test(t), anexo = !titulo && /anexo|mb|arquivo/i.test(t);
    com(b, anexo ? 'Olhei de novo e, na Sprint 15, o anexo de exatamente 5 MB entra. Confere se o arquivo tinha 5 MB certinho: no plano de testes do FD-101 tem o documento-5MB-exato.pdf em Arquivos de teste. Pode retestar?'
      : titulo ? 'Olhei de novo e, na Sprint 15, os passos do report funcionam: título só com espaços não cria o chamado. Confere se testou na Sprint 15, do mesmo jeito do report. Se achou outra coisa quebrada, é um bug novo. Pode retestar?'
      : 'Olhei de novo e não consegui reproduzir na Sprint 15 seguindo os passos do report. Confere se testou na Sprint 15, do mesmo jeito do report. Pode retestar?');
    d.chat.bugs.push({ de: 'gabriela', tx: `Olhei o ${b.id} de novo e não consegui reproduzir na Sprint 15. Devolvi pra Pronto pra QA, deixei um comentário no card.`, quando: agora() });
  });
  if (v >= 16 && !d.sprints[16]) {
    d.sprints[16] = agora(); mudou = true;
    bugsDe(d).filter((b) => b.coluna !== 'concluido' && (!b.corrigidoEm || b.reaberto)).forEach((b) => { b.coluna = 'qa'; b.corrigidoEm = 16; b.reaberto = false;
      com(b, b.regressao || /100|cem|caracter/i.test(textoBug(b)) ? 'Corrigido na Sprint 16: voltei o limite pra 100. Era um < no lugar do <=. Pode testar.' : 'Corrigido na Sprint 16. Pode testar.'); });
    const f = d.cards.find((c) => c.id === 'FD-101'); if (f && !f.criterios.includes(REGRA_ESPACOS)) f.criterios.push(REGRA_ESPACOS);
    d.chat.releases.push({ de: 'lucas', tx: 'Release da Sprint 16 publicada em homologação: correção da regressão do título.', quando: agora() });
    d.chat.bugs.push({ de: 'gabriela', tx: 'Vi a regressão. Foi mal, troquei o <= por < quando coloquei o trim. Já subi a correção na Sprint 16.', quando: agora() });
    d.chat['time-produto'].push({ de: 'rafael', tx: 'Decidido: título só com espaços conta como vazio. Virou a regra 7 do FD-101.', quando: agora() });
  }
  if (v >= 17 && !d.sprints[17]) {
    d.sprints[17] = agora(); mudou = true;
    const novo = (titulo, descricao, cliente, por, status) => { const id = d.proximoChamado++; d.chamados.push({ id, titulo, descricao, cliente, status: status || 'Aberto', criadoEm: agora(), criadoPor: por, anexo: null, historico: [{ quando: agora(), tx: 'Chamado criado com status Aberto' }] }); };
    novo('Manutenção do forno da padaria', 'O forno principal precisa de manutenção antes do fim de semana.', 'Padaria Pão Quente', 'Rafael');
    novo('Caixa dos fundos travou hoje 🔥 urgente', 'O caixa dos fundos travou duas vezes durante a manhã.', 'Padaria Pão Quente', 'Sandra');
    d.chat.suporte = d.chat.suporte || [];
    d.chat.suporte.push({ de: 'beatriz', tx: 'Encaminhando da Sandra, da Padaria Pão Quente: “Às vezes, quando eu abro um chamado, ele aparece duas vezes na lista. Não é sempre. Hoje foi duas vezes.”', quando: agora() });
    d.chat.suporte.push({ de: 'gabriela', tx: 'Tentei aqui agora: criei um, outro, mais um. Aqui não acontece, deve ser coisa do computador dela.', quando: agora() });
    d.chat.releases.push({ de: 'lucas', tx: 'Release da Sprint 17 publicada em homologação: a busca e a criação de chamados agora passam pela API, e o novo chamado guarda rascunho.', quando: agora() });
    // Sprint 17: depois de criar, a tela fica no formulário (pedido do suporte, que abre vários chamados seguidos)
    const fd = d.cards.find((c) => c.id === 'FD-101'); if (fd && fd.criterios[4]) fd.criterios[4] = 'Depois de criar: mensagem de sucesso com o número do chamado, e o formulário limpo pro próximo';
    d.chat['time-produto'].push({ de: 'rafael', tx: 'Mudança da Sprint 17, a pedido do suporte: depois de criar, a tela fica no formulário com a mensagem e o número do chamado. Quem abre vários seguidos não precisa voltar toda hora.', quando: agora() });
  }
  if (v >= 18 && !d.sprints[18]) {
    d.sprints[18] = agora(); mudou = true;
    bugsDe(d).filter((b) => b.coluna !== 'concluido' && /^BUG-0[4-7]$/.test(b.id)).forEach((b) => { b.coluna = 'concluido'; b.corrigidoEm = 18; com(b, 'Corrigido na Sprint 18 e retestado. Fechando.'); });
    d.chat.releases.push({ de: 'lucas', tx: 'Release da Sprint 18 em produção: duplicado, busca e rascunho corrigidos. Agora a regressão vai rodar automatizada antes de cada release.', quando: agora() });
  }
  if (mudou && grava) LS.set(chaveDados(), d);
  return d;
}
// ---------- servidor (Sprint 17 em diante): o service worker faz o papel da API ----------
const usaApi = () => VERSAO >= 17 && 'serviceWorker' in navigator && /^https?:/.test(location.protocol);
let _swPronto = null;
function swPronto() {
  if (!_swPronto) _swPronto = (async () => {
    await navigator.serviceWorker.register('sw.js?v=1796821231');
    if (navigator.serviceWorker.controller) return true;
    await new Promise((r) => { navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }); setTimeout(r, 4000); });
    return !!navigator.serviceWorker.controller;
  })().catch(() => false);
  return _swPronto;
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (ev) => {
  const m = ev.data || {}, porta = ev.ports && ev.ports[0]; if (!porta || !sessao()) return;
  if (m.tipo === 'lista') porta.postMessage({ lista: dados().chamados.map(({ id, titulo, cliente, status, criadoEm }) => ({ id, titulo, cliente, status, criadoEm })), bugAcento: BUG.buscaAcento });
  if (m.tipo === 'cria') porta.postMessage(criaChamado(m.chamado));
});
function criaChamado(c) {
  const d = dados(), id = d.proximoChamado++;
  const x = { id, titulo: String(c.titulo).trim(), descricao: String(c.descricao).trim(), cliente: c.cliente, status: 'Aberto', criadoEm: agora(), criadoPor: 'Você', anexo: c.anexo || null, ...(Array.isArray(c.fotos) && c.fotos.length ? { fotos: c.fotos.slice(0, 3).map((f) => ({ nome: String(f.nome), tamanho: +f.tamanho || 0, mini: String(f.mini || '').slice(0, 20000) })) } : {}), v: VERSAO, historico: [{ quando: agora(), tx: 'Chamado criado com status Aberto' }] };
  d.chamados.push(x); salvar(); return { id, titulo: x.titulo, cliente: x.cliente, status: x.status, criadoEm: x.criadoEm };
}
// ?api=rede (pros testes automatizados): o novo chamado vai pela rede de verdade, em servidor/chamados, sem o service worker no meio.
// O FlowDesk de treino não tem backend: nesse modo quem responde é o teste (cy.intercept). Vale pra aba inteira; ?api= desliga.
// ?lento=1 (EP27): a busca demora um pouco mais, e cada vez um tanto diferente, como a rede de um CI. ?lento= desliga
const LENTO = (() => { try { if (qs.has('lento')) sessionStorage.setItem('fd:lento', qs.get('lento') || ''); return sessionStorage.getItem('fd:lento') === '1'; } catch (e) { return false; } })();
const API_REDE = (() => { try { if (qs.has('api')) sessionStorage.setItem('fd:api', qs.get('api') || ''); return sessionStorage.getItem('fd:api') === 'rede'; } catch (e) { return false; } })();
if (usaApi()) swPronto();
const RASCUNHO = 'fd:rascunho';
const rascKey = () => (BUG.rascunho ? RASCUNHO : RASCUNHO + ':' + sessao());  // Sprint 18: cada conta tem o seu rascunho
// quem viu rascunho de outra conta (vale pra missão do EP20, em qualquer conta deste navegador)
// o bug do rascunho pode ser reportado logado em qualquer conta (a sua ou a do Lucas): conta pra missão do mesmo jeito
const bugsGlobais = (d) => [...bugsDe(d), ...Object.keys(contas()).flatMap((e) => ((LS.get('fd:dados:' + e, null) || {}).cards || []).filter((c) => c.tipo === 'bug'))];
const vazouRascunho = () => Object.keys(contas()).some((e) => (LS.get('fd:dados:' + e, null) || {}).viuRascunhoAlheio);
const rodadaDe = (d, id = 'FD-101') => (d.rodadas || {})[id] || null;
// grupos de cenário, pelo que cada um cobre (pra conferir a análise de impacto)
const cenTitulo = (c) => c.regras.some((r) => r === 0 || r === 2 || r === 6);
const cenAnexo = (c) => c.regras.includes(3);
const cenFeliz = (c) => c.tipo === 'P' && c.regras.some((r) => r === 4 || r === 5);
const cenSoDescricao = (c) => c.regras.length === 1 && c.regras[0] === 1;

// ---------- saves por episódio (pontos de continuação do curso) ----------
// Cada save deixa o FlowDesk do jeito que o curso espera naquele ponto. Novos episódios: acrescentar aqui.
const CENARIOS_EP03 = [
  ['Caminho feliz: tudo válido', 'P', '1. Abrir a tela Novo chamado\n2. Preencher título e descrição\n3. Clicar em Criar chamado', 'Mensagem de sucesso, abre a tela do chamado, status Aberto', [4, 5]],
  ['Criar sem título', 'N', '1. Abrir a tela Novo chamado\n2. Deixar o título vazio\n3. Preencher a descrição\n4. Clicar em Criar chamado', 'Aparece "Título é obrigatório" e o chamado não é criado', [0]],
  ['Criar sem descrição', 'N', '1. Abrir a tela Novo chamado\n2. Preencher o título\n3. Deixar a descrição vazia\n4. Clicar em Criar chamado', 'Aparece "Descrição é obrigatória" e o chamado não é criado', [1]],
  ['Título com 100 caracteres', 'L', '1. Abrir a tela Novo chamado\n2. Colar um título com 100 caracteres\n3. Preencher a descrição\n4. Clicar em Criar chamado', 'Aceita e cria o chamado', [2]],
  ['Tentar digitar o 101º caractere', 'L', '1. Abrir a tela Novo chamado\n2. Colar um título com 100 caracteres\n3. Tentar digitar mais uma letra', 'O campo para em 100 caracteres', [2]],
  ['Anexo PDF de exatamente 5 MB', 'L', '1. Abrir a tela Novo chamado\n2. Preencher título e descrição\n3. Anexar documento-5MB-exato.pdf\n4. Clicar em Criar chamado', 'Aceita o anexo e cria o chamado', [3]],
  ['Anexo de 5,1 MB', 'L', '1. Abrir a tela Novo chamado\n2. Preencher título e descrição\n3. Anexar documento-5,1MB.pdf', 'Recusa o arquivo e avisa o limite de 5 MB', [3]],
  ['Anexo em formato .exe', 'N', '1. Abrir a tela Novo chamado\n2. Preencher título e descrição\n3. Anexar programa.exe', 'Recusa o arquivo: formato não aceito', [3]],
  ['Título só com espaços em branco', 'N', '1. Abrir a tela Novo chamado\n2. Digitar só espaços no título\n3. Preencher a descrição\n4. Clicar em Criar chamado', 'Nenhuma regra diz o que acontece', []],
].map(([nome, tipo, passos, esperado, regras]) => ({ nome, tipo, passos, esperado, regras, exec: 'nao' }));
// EP07: o Rafael respondeu que título só com espaços é o mesmo que vazio → a partir do EP08 o esperado do cenário 9 já vem preenchido
const ESPERADO_CEN9 = 'Aparece "Título é obrigatório" e o chamado não é criado';
const evNome = (i) => `cenario-${String(i + 1).padStart(2, '0')}.png`;
// o bug do título só com espaços que o aluno abre no EP07 (já existe a partir do save do EP08)
function bugDoEp07(d) {
  d.planos['FD-101'][8].bug = 'BUG-01';
  d.cards.push({ id: 'BUG-01', titulo: 'Criar chamado aceita título só com espaços', coluna: 'afazer', resp: 'gabriela', tipo: 'bug', prioridade: 'Normal', relacionado: 'FD-101', cenario: 'Título só com espaços em branco', passos: '1. Abrir Novo chamado\n2. Digitar só espaços no título\n3. Preencher a descrição\n4. Clicar em Criar chamado', esperado: ESPERADO_CEN9, obtido: 'O chamado é criado sem título', evidencia: evNome(8), criterios: [], ok: [], comentarios: [], criadoEm: agora() });
  d.proximoBug = 2; return d;
}
function depoisDoEp08() {
  const d = semente();
  d.planos['FD-101'] = CENARIOS_EP03.map((c, i) => ({ ...c, exec: i === 5 || i === 8 ? 'falhou' : 'passou', evid: evNome(i), ...(i === 5 || i === 8 ? { jaFalhou: true } : {}) }));
  d.planos['FD-101'][8].esperado = ESPERADO_CEN9;
  d.planos['FD-101'][8].bug = 'BUG-01'; d.planos['FD-101'][5].bug = 'BUG-02';
  d.gherkin = { 'FD-101': GK_EP06 };
  const b = (id, titulo, cenario, passos, esperado, obtido, evidencia) => ({ id, titulo, coluna: 'afazer', resp: 'gabriela', tipo: 'bug', prioridade: 'Normal', relacionado: 'FD-101', cenario, passos, esperado, obtido, evidencia, criterios: [], ok: [], comentarios: [], criadoEm: agora() });
  d.cards.push(b('BUG-01', 'Criar chamado aceita título só com espaços', 'Título só com espaços em branco', '1. Abrir Novo chamado\n2. Digitar só espaços no título\n3. Preencher a descrição\n4. Clicar em Criar chamado', 'Aparece "Título é obrigatório" e o chamado não é criado', 'O chamado é criado sem título', evNome(8)));
  d.cards.push(b('BUG-02', 'Anexo de exatamente 5 MB é recusado', 'Anexo PDF de exatamente 5 MB', '1. Abrir Novo chamado\n2. Anexar documento-5MB-exato.pdf', 'Aceita o anexo e cria o chamado', 'Aparece "O arquivo passa do limite de 5 MB"', evNome(5)));
  d.proximoBug = 3; d.conquistas = ['ep03', 'ep06', 'ep08'];
  return d;
}
function depoisDoEp10() {
  const d = andaSprint(depoisDoEp08(), 15, false);
  bugsDe(d).forEach((b) => { b.coluna = 'concluido'; b.retestes = [{ quando: agora(), versao: 15, res: 'passou', evid: `reteste-${b.id.toLowerCase()}.png`, com: '' }]; });
  d.conquistas.push('ep10');
  return d;
}
// os nomes dos prints que a aula do EP12 anexa
const EVID_EP12 = { 0: 'cenario-01-caminho-feliz.png', 1: 'cenario-02-sem-titulo.png', 3: 'cenario-04-titulo-100-recusado.png', 5: 'cenario-06-pdf-5mb.png', 6: 'cenario-07-pdf-5-1mb.png', 7: 'cenario-08-exe.png', 8: 'cenario-09-so-espacos.png' };
function depoisDoEp12() {
  const d = depoisDoEp10(), l = d.planos['FD-101'], sel = [0, 1, 3, 4, 5, 6, 7, 8];  // os 8 do EP12: só o 3 (descrição) fica fora
  l.forEach((c, i) => { if (!sel.includes(i)) return; c.hist = [{ r: 1, v: 14, exec: c.exec, evid: c.evid, ...(c.bug ? { bug: c.bug } : {}) }]; delete c.bug; c.exec = i === 3 ? 'falhou' : i === 4 ? 'bloqueado' : 'passou'; c.evid = i === 4 ? '' : EVID_EP12[i] || `rodada2-${evNome(i)}`; if (i === 3) { c.jaFalhou = true; c.bug = 'BUG-03'; } });
  d.rodadas = { 'FD-101': { n: 2, versao: 15, data: agora(), sel } };
  d.cards.push({ id: 'BUG-03', titulo: 'Título com exatamente 100 caracteres é recusado', coluna: 'afazer', resp: 'gabriela', tipo: 'bug', prioridade: 'Alta', relacionado: 'FD-101', cenario: 'Título com 100 caracteres', passos: '1. Abrir a tela Novo chamado\n2. Colar um título com 100 caracteres\n3. Preencher a descrição\n4. Clicar em Criar chamado', esperado: 'Aceita e cria o chamado', obtido: 'Aparece "Título deve ter até 100 caracteres"', evidencia: 'cenario-04-titulo-100-recusado.png', regressao: true, funcionava: 14, quebrou: 15, criterios: [], ok: [], comentarios: [], criadoEm: agora() });
  d.proximoBug = 4;
  d.chat.releases.push({ de: 'voce', tx: 'Beatriz, a regressão achou um bug no título, já está no BUG-03. Não recomendo subir a Sprint 15 assim.', quando: agora() }, { de: 'beatriz', tx: 'Segura a release então. Gabi, prioridade no BUG-03.', quando: agora() });
  d.conquistas.push('ep12');
  return d;
}
function depoisDoEp12b() { return depoisDoEp12(); }
function depoisDoEp14() {
  const d = andaSprint(depoisDoEp12(), 16, false), l = d.planos['FD-101'], sel = [0, 1, 3, 4, 8];
  bugsDe(d).forEach((b) => { if (b.coluna !== 'concluido') { b.coluna = 'concluido'; b.retestes = [...(b.retestes || []), { quando: agora(), versao: 16, res: 'passou', evid: `reteste-${b.id.toLowerCase()}.png`, com: '' }]; } });
  l.forEach((c, i) => { if (!sel.includes(i)) return; c.hist = [...(c.hist || []), { r: 2, v: 15, exec: c.exec, evid: c.evid }]; c.exec = 'passou'; c.evid = `rodada3-${evNome(i)}`; delete c.bug; });
  l[8].regras = [6]; l[8].esperado = 'Aparece "Título é obrigatório" e o chamado não é criado';
  d.rodadas = { 'FD-101': { n: 3, versao: 16, data: agora(), sel } };
  d.gherkin['FD-101'] = (d.gherkin['FD-101'] || GK_EP06) + '\n  Cenário: Criar chamado com título só com espaços\n    Dado que estou na tela "Novo chamado"\n    E preenchi o título só com espaços\n    E preenchi a descrição\n    Quando clico em "Criar chamado"\n    Então vejo "Título é obrigatório"\n    E o chamado não é criado\n';
  d.conquistas.push('ep14'); return d;
}
const bugM3 = (d, id, titulo, passos, esperado, obtido, evidencia, extra) => d.cards.push({ id, titulo, coluna: 'afazer', resp: 'gabriela', tipo: 'bug', prioridade: 'Normal', relacionado: '', cenario: '', passos, esperado, obtido, evidencia, criterios: [], ok: [], comentarios: [], criadoEm: agora(), ...(extra || {}) });
function depoisDoEp16() {
  const d = andaSprint(depoisDoEp14(), 17, false); d.conquistas.push('d1');
  bugM3(d, 'BUG-04', 'Chamado criado em dobro com rede lenta e clique duplo', '1. Na aba Network, trocar No throttling por 3G\n2. Em Chamados, Novo chamado, preencher título e descrição\n3. Clicar duas vezes em Criar chamado', 'Um chamado só', 'Dois chamados iguais. 10 em 10 tentativas com 3G e clique duplo. Com rede normal, um chamado só.', 'network-clique-duplo-3g.png', { tecnico: 'POST api/chamados duas vezes, as duas com 201' });
  d.proximoBug = 5; d.conquistas.push('ep16'); chatDaConquista(d, 'ep16'); return d;
}
function depoisDoEp18() {
  const d = depoisDoEp16();
  bugM3(d, 'BUG-05', 'Busca com acento não encontra o chamado', '1. Abrir Chamados\n2. Buscar por manutenção', 'Aparece o chamado Manutenção do forno da padaria', 'Nenhum chamado encontrado', 'rede-busca-acento.png', { tecnico: 'GET api/chamados?busca=manuten%C3%A7%C3%A3o respondeu 200 com [] (sem acento acha)' });
  bugM3(d, 'BUG-06', 'Busca com título que tem emoji fica carregando pra sempre', '1. Abrir Chamados\n2. Colar na busca: Caixa dos fundos travou hoje 🔥 urgente', 'Aparece o chamado', 'Fica em Carregando… e nenhum pedido sai', 'console-urierror.png', { tecnico: 'URIError: URI malformed' });
  d.proximoBug = 7; d.conquistas.push('ep18'); chatDaConquista(d, 'ep18'); return d;
}
function contaDoLucas(d) {
  const cs = contas(); cs['lucas@flowdesk.com'] = { nome: 'Lucas Ribeiro', senha: '123456', criadaEm: agora() }; LS.set('fd:contas', cs);
  const l = JSON.parse(JSON.stringify(d)); delete l.meuRascunho; delete l.viuRascunhoAlheio; LS.set('fd:dados:lucas@flowdesk.com', l); return d;
}
function depoisDoEp20() {
  const d = depoisDoEp18();
  bugM3(d, 'BUG-07', 'Rascunho do novo chamado aparece pra outra conta', '1. Escrever um rascunho e sair da conta\n2. Entrar com outra conta\n3. Abrir Novo chamado', 'Formulário vazio', 'Aparece o rascunho da outra pessoa', 'rascunho-outra-conta.png', { tecnico: 'localStorage fd:rascunho não é apagado no logout' });
  d.proximoBug = 8; d.conquistas.push('ep20'); return andaSprint(d, 18, false);
}
// FD-097: o card modelo do EP00 (já entregue, bem escrito). O aluno vê como um card bom fica antes de pegar o FD-101.
const FD097 = { descricao: 'Pra quem: os atendentes das empresas clientes. O quê: entrar no FlowDesk com e-mail e senha e cair direto no Início. Por quê: sem login, qualquer pessoa com o link via os chamados de todo mundo.',
  regrasTx: 'Só entra quem tem conta. Quando o e-mail ou a senha estão errados, a mensagem não diz qual dos dois foi, pra ninguém descobrir quais e-mails têm conta.',
  criterios: ['E-mail e senha certos levam pro Início', 'E-mail vazio: "Preencha o e-mail"', 'Senha vazia: "Preencha a senha"', 'Errou e-mail ou senha: "E-mail ou senha incorretos"', 'O botão Sair fecha a sessão e volta pro login'],
  ok: [0, 1, 2, 3, 4], comentarios: [] };
const SAVES = [
  { id: 'inicio', nome: 'Começo do curso', quando: 'do EP00 ao EP03', monta: () => semente() },
  { id: 'ep04p', nome: 'Início do EP04', quando: 'Montar o plano de testes', monta: () => { const d = semente(); d.viuFD101 = true; d.faltaOk = true; d.conquistas = [...new Set([...(d.conquistas || []), 'ep00'])];
SAVES.forEach((sv) => { if (sv.id === 'inicio') return; const m = sv.monta; sv.monta = () => { const d = m(); d.dia2 = true; garanteDia2(d); return d; }; }); return d; } },
  { id: 'ep04', nome: 'Início do EP05', quando: 'Cenários em Gherkin', monta: () => { const d = semente(); d.planos['FD-101'] = CENARIOS_EP03.map((c) => ({ ...c })); d.conquistas = ['ep03']; return d; } },
  { id: 'ep06', nome: 'Início do EP06', quando: 'Prática do Gherkin', monta: () => { const d = semente(); d.planos['FD-101'] = CENARIOS_EP03.map((c) => ({ ...c })); d.conquistas = ['ep03']; return d; } },
  { id: 'ep07', nome: 'Início do EP07', quando: 'Primeiro bug', monta: () => { const d = semente(); d.planos['FD-101'] = CENARIOS_EP03.map((c) => ({ ...c })); d.gherkin = { 'FD-101': GK_EP06 }; d.conquistas = ['ep03', 'ep06']; return d; } },
  { id: 'ep08', nome: 'Início do EP08', quando: 'Executar o plano', monta: () => { const d = semente(); d.planos['FD-101'] = CENARIOS_EP03.map((c) => ({ ...c })); d.planos['FD-101'][8].esperado = ESPERADO_CEN9; bugDoEp07(d); d.gherkin = { 'FD-101': GK_EP06 }; d.conquistas = ['ep03', 'ep06']; return d; } },
  { id: 'ep10', nome: 'Início do EP10', quando: 'Retestar os bugs', monta: depoisDoEp08 },
  { id: 'ep12', nome: 'Início do EP12', quando: 'Rodada de regressão', monta: depoisDoEp10 },
  { id: 'ep14', nome: 'Início do EP14', quando: 'Sprint 16', monta: depoisDoEp12 },
  { id: 'd1', nome: 'Início do Desafio 1', quando: 'Efetivação · FD-118', monta: depoisDoEp14 },
  { id: 'ep16', nome: 'Início do EP16', quando: 'O chamado duplicado · já efetivado como júnior', monta: () => { const d = depoisDoEp14(); d.conquistas.push('d1'); return d; } },
  { id: 'ep18', nome: 'Início do EP18', quando: 'Tela ou servidor?', monta: depoisDoEp16 },
  { id: 'm4', nome: 'Início do EP21', quando: 'Módulo 4 · o regressivo · Sprint 18', monta: depoisDoEp20 },
  { id: 'ep20', nome: 'Início do EP20', quando: 'O rascunho · com a conta de teste do Lucas', monta: () => { LS.del(RASCUNHO); return contaDoLucas(depoisDoEp18()); } },
  // módulo 4: começo de cada prática, com as missões de antes já feitas
  ...[31, 32, 33, 34, 35, 36, 37].map((n) => ({ id: 'm5ep' + n, nome: `Início do EP${n}`, quando: 'Módulo 5 · o pipeline', monta: () => { const d = depoisDoEp20(); for (let k = 22; k <= 28; k++) d.conquistas.push('ep' + k); for (let k = 31; k < n; k++) d.conquistas.push('ep' + k); return d; } })),
  ...[39, 40, 41, 42, 43, 44, 45].map((n) => ({ id: 'm6ep' + n, nome: `Início do EP${n}`, quando: 'Módulo 6 · direto no servidor', monta: () => { const d = depoisDoEp20(); for (let k = 22; k <= 28; k++) d.conquistas.push('ep' + k); for (let k = 31; k <= 36; k++) d.conquistas.push('ep' + k); for (let k = 39; k < n; k++) d.conquistas.push('ep' + k); return d; } })),
  ...[46, 47, 48, 49, 50, 51, 52].map((n) => ({ id: 'm7ep' + n, nome: `Início do EP${n}`, quando: 'Módulo 7 · o incidente', monta: () => { const d = depoisDoEp20(); for (let k = 22; k <= 28; k++) d.conquistas.push('ep' + k); for (let k = 31; k <= 36; k++) d.conquistas.push('ep' + k); for (let k = 39; k <= 44; k++) d.conquistas.push('ep' + k); for (const k of [47, 48, 50, 51]) if (k < n) d.conquistas.push('ep' + k); return d; } })),
  ...[53, 54, 55, 56, 57, 58, 59, 60].map((n) => ({ id: 'm8ep' + n, nome: `Início do EP${n}`, quando: 'Módulo 8 · pra todo mundo, e rápido', monta: () => { const d = depoisDoEp20(); for (let k = 22; k <= 28; k++) d.conquistas.push('ep' + k); for (let k = 31; k <= 36; k++) d.conquistas.push('ep' + k); for (let k = 39; k <= 44; k++) d.conquistas.push('ep' + k); for (const k of [47, 48, 50, 51]) d.conquistas.push('ep' + k); for (const k of [54, 55, 56, 58, 59]) if (k < n) d.conquistas.push('ep' + k); return d; } })),
  { id: 'd2', nome: 'Início do Desafio 2', quando: 'Promoção · FD-130', monta: () => { const d = fimDoM8(); for (const k of [62, 63, 65]) d.conquistas.push('ep' + k); return d; } },
  ...[61, 62, 63, 64, 65, 66, 67].map((n) => ({ id: 'm9ep' + n, nome: `Início do EP${n}`, quando: 'Módulo 9 · o colega novo', monta: () => { const d = fimDoM8(); for (const k of [62, 63, 65]) if (k < n) d.conquistas.push('ep' + k); if (n === 67) d.conquistas.push('d2'); return d; } })),
  ...[23, 24, 25, 26, 27, 28, 29].map((n) => ({ id: 'm4ep' + n, nome: `Início do EP${n}`, quando: 'Módulo 4 · o regressivo', monta: () => { const d = depoisDoEp20(); for (let k = 22; k < n; k++) d.conquistas.push('ep' + k); d.conquistas = d.conquistas.filter((k) => k !== 'ep21'); return d; } })),
];


// fim do módulo 8: todas as missões até o EP59 feitas
function fimDoM8() { const d = depoisDoEp20(); for (let k = 22; k <= 28; k++) d.conquistas.push('ep' + k); for (let k = 31; k <= 36; k++) d.conquistas.push('ep' + k); for (let k = 39; k <= 44; k++) d.conquistas.push('ep' + k); for (const k of [47, 48, 50, 51, 54, 55, 56, 58, 59]) d.conquistas.push('ep' + k); return d; }

// ---------- missões (conferidas pelo próprio site) ----------
// Uma missão por prática guiada. O site confere sozinho e libera a conquista. Novas práticas: acrescentar aqui.
// cenário que ninguém consegue entender (nome de uma palavra só, resultado esperado curtinho) não conta na cobertura
const fraco = (c) => (c.nome || '').trim().split(/\s+/).length < 2 || (c.esperado || '').trim().length < 8;
const CHAVES = [/t[ií]tulo/i, /descri/i, /100|101|cem|limite|caracter/i, /anexo|arquivo|pdf|png|jpe?g|mb|exe/i, /mensagem|sucesso|tela do chamado|criad/i, /aberto|status/i, /espa[çc]o|vazi/i];
// a Gabriela lê o cenário como quem vai ter que executar: devolve [tom, recado]
const regrasDe = (card) => (card.id === 'FD-101' ? REGRAS : card.criterios);
const CHAVES_118 = [/cliente/i, /status|aberto|andamento|resolvido|fechado/i, /cliente.*status|status.*cliente|combin|junt|dois filtros|\+/i, /hoje|7 dias|sete dias|30 dias|per[ií]odo|data/i, /limpar|limpa|zera/i];
function revisaCenario(c, card) {
  const K = card && card.id === 'FD-118' ? CHAVES_118 : CHAVES, RGc = card ? regrasDe(card) : REGRAS;
  const nome = c.nome.trim(), esp = c.esperado.trim(), tudo = `${nome} ${c.passos} ${esp}`;
  if (nome.split(/\s+/).length < 2) return ['ruim', `“${nome}” não me diz o que vai ser testado. Dá um nome que eu entenda sem abrir, tipo “Criar sem título”. Do jeito que tá, ele não conta na cobertura.`];
  if (esp.length < 8) return ['ruim', 'O resultado esperado tá curto demais. O que aparece na tela? O que acontece com o chamado? Do jeito que tá, ele não conta na cobertura.'];
  if (/\bsem\b.+\be\b.+\bsem\b/i.test(nome)) return ['ruim', 'Aí tem dois testes num cenário só. Se falhar, qual dos dois quebrou? Separa em dois.'];
  if (/(deve|tem que|precisa|vai)\s+(funcionar|dar (erro|certo))|^(ok|funciona|d[áa] erro|d[áa] certo)\.?$/i.test(esp)) return ['ruim', `“${esp}” eu não consigo conferir. Escreve a mensagem exata que aparece e o que acontece com o chamado.`];
  const semChave = c.regras.find((i) => K[i] && !K[i].test(tudo));
  if (semChave !== undefined) return ['ruim', `Você marcou a regra “${RGc[semChave]}”, mas o cenário não fala disso. Marcou a regra certa?`];
  if (!c.passos.trim()) return ['ruim', 'Sem os passos eu vou ter que adivinhar. Com o que eu preencho? Onde eu clico?'];
  if (c.tipo === 'P' && /\bsem\b|inv[áa]lid|errad|vazi/i.test(nome)) return ['ruim', 'Isso tem cara de cenário negativo, não positivo. Confere o tipo.'];
  if (!c.regras.length) return ['ok', 'Esse não cobre nenhuma regra do card. Se foi de propósito, boa: é assim que se acha o que ninguém pensou.'];
  return ['ok', ['Esse eu consigo testar sem te perguntar nada.', 'Claro e direto. Pode mandar o próximo.', 'Entendi de primeira. É isso.'][nome.length % 3]];
}
const coberturaFD101 = (d) => new Set((d.planos['FD-101'] || []).filter((c) => !fraco(c)).flatMap((c) => c.regras)).size;

// ---------- Desafio 1 · efetivação (FD-118, filtros da lista de chamados) ----------
// o aluno testa sozinho, com tempo. 3 bugs só existem na Sprint 16, enquanto o desafio está aberto.
const D1_MIN = 40;
const D1_REGRAS = ['Filtrar por cliente mostra só os chamados daquele cliente', 'Filtrar por status mostra só os chamados com aquele status', 'Os filtros combinam: cliente e status juntos mostram só o que atende os dois', 'Período “últimos 7 dias” vai até hoje, incluindo os chamados de hoje', '“Limpar filtros” volta a lista completa: zera cliente, status, período e busca'];
const D1_MISSAO = { id: 'd1', titulo: 'Desafio de efetivação: FD-118', aula: 'Desafio 1', conquista: 'Efetivado', nivel: 'QA júnior', link: 'card.html?id=FD-118', semXp: true, itens: [
  ['Comece o desafio no card FD-118', (d) => !!(d.desafio || {}).inicio],
  ['Teste as 5 regras e reporte o que achar', (d) => !!(d.desafio || {}).entregue],
  ['Passe com 70 pontos e pelo menos 2 bugs', (d) => (d.conquistas || []).includes('d1')]] };
const d1Aberto = (d = dados()) => !!d && (d.conquistas || []).includes('ep14') && !(d.conquistas || []).includes('d1');
// quem passou no Desafio 1 sem fotografar os três chefões volta ao covil pelo Bosstiário: chamados.html?covil=1 mostra a lista como era na Sprint 16, só nessa visita
const COVIL1 = () => qs.get('covil') === '1' && ((dados() || {}).conquistas || []).includes('d1');
const BUG_D1 = () => (VERSAO === 16 && d1Aberto()) || COVIL1();
function garanteDesafio(d) {
  if (!(d.conquistas || []).includes('ep14') || (d.conquistas || []).includes('d1') || d.cards.some((c) => c.id === 'FD-118')) return;
  d.cards.push({ id: 'FD-118', titulo: 'Filtros da lista de chamados', coluna: 'qa', resp: 'voce', tipo: 'story', prioridade: 'Alta', descricao: 'O suporte perde tempo procurando chamado na lista. Filtrar por cliente, status e período, e limpar tudo com um clique.', criterios: [...D1_REGRAS], ok: [], comentarios: [] });
  (d.chat['time-produto'] = d.chat['time-produto'] || []).push({ de: 'beatriz', tx: 'Chegou a hora: o FD-118 é o seu desafio de efetivação. 40 minutos, sem ninguém guiando. Planeja, testa, reporta. Boa! 💜', quando: agora() });
  LS.set(chaveDados(), d);
}
function d1Comeca(d) {
  const ds = (dd, h, m) => { const x = new Date(); x.setDate(x.getDate() - dd); x.setHours(h, m, 0, 0); if (dd === 0 && x > new Date()) x.setTime(Date.now() - 20 * 60000); return x.toISOString(); };
  const add = (titulo, cliente, status, dd, h, m) => { const id = d.proximoChamado++; d.chamados.push({ id, titulo, descricao: titulo + '.', cliente, status, criadoEm: ds(dd, h, m), criadoPor: 'Cliente', anexo: null, historico: [{ quando: ds(dd, h, m), tx: 'Chamado criado com status Aberto' }] }); };
  if (!d.desafio || !d.desafio.dados) {
    add('Impressora fiscal não imprime cupom', 'Padaria Pão Quente', 'Aberto', 0, 7, 40);
    add('Agenda não mostra os horários de sábado', 'Clínica Vida', 'Aberto', 0, 8, 5);
    add('Pagamento por Pix não confirma', 'Mercado Bom Preço', 'Em andamento', 0, 7, 15);
    add('Prontuário não salva o anexo', 'Clínica Vida', 'Em andamento', 3, 15, 30);
    add('Nota fiscal com valor errado', 'Mercado Bom Preço', 'Aberto', 4, 10, 0);
    add('Relatório de vendas duplicado', 'Padaria Pão Quente', 'Resolvido', 5, 16, 20);
    add('Lembrete de consulta chega atrasado', 'Clínica Vida', 'Resolvido', 12, 9, 45);
    add('Leitor de código de barras desconecta', 'Mercado Bom Preço', 'Fechado', 18, 14, 10);
    add('Cardápio digital fora do ar', 'Padaria Pão Quente', 'Aberto', 25, 11, 30);
    add('Senha do atendente expirou', 'Clínica Vida', 'Fechado', 40, 10, 0);
  }
  d.planos['FD-118'] = d.planos['FD-118'] || [];
  d.desafio = { ...(d.desafio || {}), dados: true, inicio: agora(), pausas: 0, pausadoDesde: null, entregue: null, resultado: null, tentativa: ((d.desafio || {}).tentativa || 0) + 1 };
}
const d1Gasto = (d) => { const x = d.desafio || {}; if (!x.inicio) return 0; const fim = x.entregue ? new Date(x.entregue) : x.pausadoDesde ? new Date(x.pausadoDesde) : new Date(); return Math.max(0, fim - new Date(x.inicio) - (x.pausas || 0)); };
const d1Resta = (d) => D1_MIN * 60000 - d1Gasto(d);
const fmtMin = (ms) => { const t = Math.max(0, Math.round(ms / 1000)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };  // para em 00:00
// entrega o desafio 1: pelo botão ou quando o tempo chega em 00:00 (aí entrega sozinho, no limite exato)
function d1Encerra(d, porTempo = false) {
  const x = d.desafio; if (x.pausadoDesde) { x.pausas += Date.now() - new Date(x.pausadoDesde); x.pausadoDesde = null; }
  x.entregue = porTempo ? new Date(new Date(x.inicio).getTime() + (x.pausas || 0) + D1_MIN * 60000).toISOString() : agora(); x.porTempo = !!porTempo; const r = d1Nota(d); x.resultado = r; x.bugsAchados = r.achados.length;
  const ch = (d.chat['time-produto'] = d.chat['time-produto'] || []);
  if (r.passou) { d.conquistas.push('d1'); d.efetivadoEm = agora(); d.festaPendente = 'junior'; daDiploma('junior', { nota: r.total, bugs: r.achados.length }); ch.push({ de: 'beatriz', tx: `Desafio entregue: ${r.total} pontos e ${r.achados.length} de 3 bugs. Pode atualizar o crachá: você é QA júnior! 🎉`, quando: agora() }); }
  else ch.push({ de: 'beatriz', tx: `Recebi o desafio: ${r.total} pontos e ${r.achados.length} de 3 bugs. Ainda não deu, mas dá pra tentar de novo. Olha a cobertura do plano e testa os filtros combinados.`, quando: agora() });
  salvar(); return r;
}
// confere se o tempo do desafio acabou; se acabou, encerra e leva o aluno pro resultado
function d1Vigia() {
  const d = dados(); const x = d && d.desafio; if (!x || !x.inicio || x.entregue || x.pausadoDesde || !d1Aberto(d)) return false;
  if (d1Resta(d) > 0) return false;
  const r = d1Encerra(d, true); if (r.passou) { d.conqPendente = 'd1'; salvar(); }
  sessionStorage.setItem('fd:toast', 'O tempo do desafio acabou: ele foi entregue com o que você fez até aqui');
  location.href = 'card.html?id=FD-118'; return true;
}
const D1_BUGS = [['combina', /cliente.{0,40}status|status.{0,40}cliente|combin|junt|dois filtros|ignora.{0,20}cliente/i, 'Cliente e status juntos ignoram o cliente'],
  ['hoje', /hoje|7 dias|sete dias|per[ií]odo|data/i, 'Período de 7 dias deixa os chamados de hoje de fora'],
  ['limpar', /limpar|limpa|busca|pesquis/i, '“Limpar filtros” esquece a busca']];
function d1Nota(d) {
  const lista = d.planos['FD-118'] || [];
  const cob = new Set(lista.filter((c) => !fraco(c)).flatMap((c) => c.regras)).size;
  const execEv = lista.filter((c) => c.exec && c.exec !== 'nao' && c.evid).length;
  const pExec = lista.length ? Math.round(20 * Math.min(1, execEv / Math.max(lista.length, 5))) : 0;
  const bugs = d.cards.filter((b) => b.tipo === 'bug' && b.relacionado === 'FD-118');
  const achados = D1_BUGS.filter(([, re]) => bugs.some((b) => re.test(textoBug(b))));
  const prazo = d1Resta(d) >= 0 ? 5 : 0;
  const pCob = Math.round(30 * cob / 5), pBug = 15 * achados.length;
  const total = pCob + pExec + pBug + prazo;
  return { cob, pCob, execEv, nCen: lista.length, pExec, achados: achados.map((x) => x[0]), pBug, prazo, total, passou: total >= 70 && achados.length >= 2 };
}
const MISSOES = [
  // EP00: vitória rápida no primeiro episódio (não dá XP, pra não mexer na carreira mostrada nos vídeos)
  { id: 'ep00', titulo: 'Seu primeiro card', aula: 'EP00', conquista: 'Primeiro dia no FlowDesk', nivel: 'QA estagiário', link: 'card.html?id=FD-101', semXp: true, itens: [
    ['Crie sua conta no FlowDesk', () => true],
    ['Abra o card FD-101', (d) => !!d.viuFD101],
    ['Marque o que estava faltando no card', (d) => !!d.faltaOk]] },
  { id: 'ep03', titulo: 'Plano de testes do FD-101', aula: 'EP04', conquista: 'Plano de testes no FlowDesk', nivel: 'QA estagiário', link: 'card.html?id=FD-101&aba=plano', itens: [
    ['Escreva pelo menos 8 cenários', (d) => (d.planos['FD-101'] || []).length >= 8],
    ['Use os três tipos: positivo, negativo e valor limite', (d) => ['P', 'N', 'L'].every((t) => (d.planos['FD-101'] || []).some((c) => c.tipo === t))],
    ['Cubra as 6 regras do card', (d) => coberturaFD101(d) >= 6],
    ['Encontre um cenário fora das regras', (d) => (d.planos['FD-101'] || []).some((c) => !c.regras.length)],
  ] },
  { id: 'ep06', titulo: 'Cenários do FD-101 em Gherkin', aula: 'EP06', conquista: 'Feature do FD-101 no FlowDesk', nivel: 'QA estagiário', link: 'card.html?id=FD-101&aba=gherkin', itens: [
    ['Comece pela Funcionalidade', (d) => revisaGherkin(gherkinDe(d)).funcionalidade],
    ['Escreva pelo menos 4 cenários', (d) => revisaGherkin(gherkinDe(d)).cenarios.length >= 4],
    ['Todo cenário com Dado, Quando e Então', (d) => { const r = revisaGherkin(gherkinDe(d)); return r.cenarios.length > 0 && r.cenarios.every((c) => c.dado && c.quando && c.entao && !c.ordem); }],
    ['Um Quando por cenário: uma ação só', (d) => { const r = revisaGherkin(gherkinDe(d)); return r.cenarios.length > 0 && r.cenarios.every((c) => c.acoes <= 1); }],
    ['Nenhum Então vago', (d) => { const r = revisaGherkin(gherkinDe(d)); return r.cenarios.length > 0 && r.cenarios.every((c) => !c.vago.length); }],
  ] },
  { id: 'ep08', titulo: 'Executar o plano do FD-101', aula: 'EP08', conquista: 'Primeiros bugs achados', nivel: 'QA estagiário', link: 'card.html?id=FD-101&aba=plano', itens: [
    ['Execute todos os cenários do plano', (d) => { const l = d.planos['FD-101'] || []; return l.length >= 8 && l.every((c) => c.exec && c.exec !== 'nao'); }],
    ['Reporte o bug do título só com espaços', (d) => bugsDe(d).some((b) => /espa[çc]o/i.test(textoBug(b)))],
    ['Ache e reporte o bug do anexo', (d) => bugsDe(d).some((b) => /anexo|5\s?mb|arquivo/i.test(textoBug(b)))],
    ['Cada cenário que falhou virou um bug no quadro', (d) => { const f = (d.planos['FD-101'] || []).filter((c) => c.exec === 'falhou'); return f.length > 0 && f.every((c) => c.bug); }],
  ] },
  { id: 'ep10', titulo: 'Retestar os bugs da Sprint 15', aula: 'EP10', conquista: 'Bugs fechados com reteste', nivel: 'QA estagiário', link: 'quadro.html', itens: [
    ['Reteste na versão certa: Sprint 15', (d) => { const r = bugsDe(d).filter((b) => b.corrigidoEm === 15).flatMap((b) => b.retestes || []); return r.length >= 2 && r.every((x) => x.versao >= 15); }],
    ['Reteste o bug do título com evidência', (d) => bugsDe(d).some((b) => /espa[çc]o/i.test(textoBug(b)) && (b.retestes || []).some((r) => r.res === 'passou' && r.evid))],
    ['Reteste o bug do anexo com evidência', (d) => bugsDe(d).some((b) => /anexo|5\s?mb|arquivo/i.test(textoBug(b)) && (b.retestes || []).some((r) => r.res === 'passou' && r.evid))],
    ['Feche os dois bugs', (d) => { const b = bugsDe(d).filter((x) => x.corrigidoEm === 15 && x.coluna === 'concluido'); return b.some((x) => /espa[çc]o/i.test(textoBug(x))) && b.some((x) => /anexo|5\s?mb|arquivo/i.test(textoBug(x))); }],  // só os dois do curso: um bug a mais reaberto não trava a missão
  ] },
  { id: 'ep12', titulo: 'Rodada de regressão da Sprint 15', aula: 'EP12', conquista: 'Primeira regressão pega', nivel: 'QA estagiário', link: 'card.html?id=FD-101&aba=plano', itens: [
    ['Abra a rodada 2 só com o que a correção encosta', (d) => { const R = rodadaDe(d), l = d.planos['FD-101'] || []; return !!R && R.n >= 2 && R.versao === 15 && l.every((c, i) => cenSoDescricao(c) ? !R.sel.includes(i) : (cenTitulo(c) || cenAnexo(c) || cenFeliz(c)) && c.regras.length ? R.sel.includes(i) : true); }],
    ['Execute a rodada com evidência em todos', (d) => { const R = rodadaDe(d), l = d.planos['FD-101'] || []; return !!R && R.versao === 15 && R.sel.length > 0 && R.sel.every((i) => l[i] && (l[i].exec === 'bloqueado' || (l[i].exec !== 'nao' && l[i].evid))); }],
    ['Reporte o bug de regressão com as versões', (d) => bugsDe(d).some((b) => b.regressao && b.funcionava && b.quebrou)],
    ['Avise a Beatriz no FlowChat', (d) => { const R = rodadaDe(d); return !!R && Object.values(d.chat).some((m) => m.some((x) => x.de === 'voce' && x.quando >= R.data && !/^(Abri|Reabri) o BUG-\d+/.test(x.tx) && /regress|release|segur|recomend|subir|quebr/i.test(x.tx))); }],
  ] },
  { id: 'ep14', titulo: 'Fechar o ciclo na Sprint 16', aula: 'EP14', conquista: 'Ciclo fechado', nivel: 'QA estagiário', link: 'quadro.html', itens: [
    ['Reteste e feche o bug de regressão', (d) => bugsDe(d).some((b) => b.corrigidoEm === 16 && b.coluna === 'concluido' && (b.retestes || []).some((r) => r.versao === 16 && r.res === 'passou'))],
    ['Rode a rodada 3: caminho feliz e cenários de título', (d) => { const R = rodadaDe(d), l = d.planos['FD-101'] || []; return !!R && R.n >= 3 && R.versao === 16 && l.some((c, i) => cenFeliz(c) && R.sel.includes(i)) && l.every((c, i) => !(cenTitulo(c) && c.regras.length) || R.sel.includes(i)) && R.sel.every((i) => l[i] && l[i].exec !== 'nao' && l[i].evid); }],
    ['Ligue o cenário do título só com espaços à regra nova', (d) => (d.planos['FD-101'] || []).some((c) => c.regras.includes(6))],
    ['Escreva o cenário de regressão no Gherkin', (d) => /^\s*Cen[aá]rio:[^\n]*espa[çc]o[^\n]*\n(?:[^\n]*\n)*?\s*Ent[aã]o\s+\S/im.test(gherkinDe(d))],
  ] },
  { id: 'ep16', titulo: 'Achar a condição do duplicado', aula: 'EP16', conquista: 'Bug intermitente com condição', nivel: 'QA júnior', link: 'novo-chamado.html', itens: [
    ['Faça o chamado sair em dobro', (d) => { const l = d.chamados.filter((c) => c.criadoPor === 'Você' && c.v >= 17); return l.some((a) => l.some((b) => b !== a && b.titulo === a.titulo && Math.abs(new Date(b.criadoEm) - new Date(a.criadoEm)) < 15000)); }],
    ['Reporte com a condição no título', (d) => bugsDe(d).some((b) => /lent|3g|rede/i.test(b.titulo) && /dobro|duplic|duas vezes|dois|2x/i.test(b.titulo))],
    ['Comece os passos pela rede lenta', (d) => bugsDe(d).some((b) => /dobro|duplic/i.test(b.titulo) && /lent|3g/i.test((b.passos || '').split('\n')[0]))],
    ['Diga a frequência', (d) => bugsDe(d).some((b) => /dobro|duplic/i.test(b.titulo) && /\d+\s*(de|em|\/)\s*\d+/i.test(textoBug(b) + ' ' + (b.tecnico || '')))],
  ] },
  { id: 'ep18', titulo: 'Tela ou servidor?', aula: 'EP18', conquista: 'Bug no lugar certo', nivel: 'QA júnior', link: 'chamados.html', itens: [
    ['Reporte o bug da busca com acento', (d) => bugsDe(d).some((b) => /acento|manuten/i.test(textoBug(b)))],
    ['Mostre que ele está no servidor', (d) => bugsDe(d).some((b) => /acento|manuten/i.test(textoBug(b)) && /servidor|resposta|api|back|\[\]/i.test(textoBug(b) + ' ' + (b.tecnico || '')))],
    ['Reporte o bug do emoji', (d) => bugsDe(d).some((b) => /emoji|🔥|carregando|urierror/i.test(textoBug(b) + ' ' + (b.tecnico || '')))],
    ['Cole o erro do Console', (d) => bugsDe(d).some((b) => /urierror|malformed/i.test((b.tecnico || '') + ' ' + textoBug(b)))],
  ] },
  { id: 'ep20', titulo: 'O rascunho que vaza', aula: 'EP20', conquista: 'Dado no navegador', nivel: 'QA júnior', link: 'novo-chamado.html', itens: [
    ['Faça o rascunho aparecer pra outra conta', () => vazouRascunho()],
    ['Reporte o bug do rascunho', (d) => bugsGlobais(d).some((b) => /rascunho/i.test(textoBug(b)))],
    ['Com prioridade alta', (d) => bugsGlobais(d).some((b) => /rascunho/i.test(textoBug(b)) && /alta|cr[ií]tica|urgente/i.test(b.prioridade || ''))],
    ['Com a chave do armazenamento em Console e Network', (d) => bugsGlobais(d).some((b) => /rascunho/i.test(textoBug(b)) && /fd:rascunho|rascunho/i.test(b.tecnico || ''))],
  ] },
  // Módulo 4: o regressivo roda no Cypress do aluno, fora deste navegador. A prova é a saída do `npx cypress run` colada em regressivo.html
  ...[
    ['ep22', 'O primeiro fluxo crítico', 'Casa arrumada', [['Rode o regressivo: fumaça e criar chamado', 'verde']]],
    ['ep23', 'Clique duplo com rede lenta', 'Bug pego na raiz', [['Verde sem o bug', 'verde'], ['Vermelho com regressao=duplicado', 'bug']]],
    ['ep24', 'Dois usuários, um navegador', 'Nada vaza entre contas', [['Verde sem o bug', 'verde'], ['Vermelho com regressao=rascunho', 'bug']]],
    ['ep25', 'O dono do relógio', 'Dono do relógio', [['Os dois cenários verdes', 'verde'], ['Só o de hoje vermelho com regressao=periodo', 'bug']]],
    ['ep26', 'Três telas, um cenário', 'Três telas', [['Três verdes', 'verde'], ['Só o celular vermelho com regressao=layout', 'bug']]],
    ['ep27', 'O teste que mente', 'Teste que não mente', [['Busca corrigida, verde com lento=1', 'verde'], ['Três execuções seguidas, todas verdes', 'tres']]],
    ['ep28', 'Revisar o PR do Rafael', 'Revisor de teste', [['Ache os 4 problemas do PR', 'revisao'], ['Os testes reescritos, verdes', 'verde']]],
  ].map(([id, titulo, conq, itens]) => ({ id, titulo, aula: 'EP' + id.slice(2), conquista: conq, nivel: 'QA júnior', link: 'regressivo.html#' + id,
    itens: itens.map(([t, k]) => [t, (d) => !!((d.m4 || {})[id] || {})[k]]) })),
  // Módulo 5: o pipeline roda no GitHub do aluno. A prova vem da API pública do GitHub, consultando o fork dele (pipeline.html)
  ...[
    ['ep31', 'O primeiro pipeline', 'Pipeline no ar', [['Regressivo verde vindo de um pedido de revisão', 'prVerde']]],
    ['ep32', 'Rápido no pedido, completo de noite', 'Cada teste na sua hora', [['Smoke verde num pedido de revisão', 'smoke'], ['Regressivo completo rodado pelo botão', 'completo']]],
    ['ep33', 'Vermelho com prova', 'Vermelho que se explica', [['Uma execução vermelha com evidência anexada', 'evidencia']]],
    ['ep34', 'Na minha máquina funciona', 'Fuso domado', [['O teste do painel no projeto', 'painel'], ['Fuso de Brasília no pipeline', 'fuso']]],
    ['ep35', 'Vermelho bloqueia?', 'Regra do time', [['Branch principal protegida', 'protegida']]],
    ['ep36', 'O vermelho tem dono', 'Vermelho com dono', [['Card aberto pelo pipeline com a etiqueta regressivo', 'card'], ['Falhou de novo: comentou no mesmo card', 'comentario']]],
  ].map(([id, titulo, conq, itens]) => ({ id, titulo, aula: 'EP' + id.slice(2), conquista: conq, nivel: 'QA júnior', link: 'pipeline.html#' + id,
    itens: itens.map(([t, k]) => [t, (d) => !!((((d.m5 || {}).ok) || {})[k])]) })),
  // Módulo 6: testes de API. O FlowDesk lê os arquivos do fork pela API pública do GitHub (servidor.html)
  ...[
    ['ep39', 'Primeira conversa com o servidor', 'Sem tela', [['Teste de API que confere o chamado 1', 'lista']]],
    ['ep40', 'Criar sem tela', 'O sábado não volta', [['Cenário do urgente que vira alta', 'urgente']]],
    ['ep41', 'Quando o servidor diz não', 'Um não bem dito', [['Recusas com status 400 e mensagem', 'erros']]],
    ['ep42', 'Quem pode ver o quê', 'Porta de trás fechada', [['401, 403 e 200 no rascunho', 'token']]],
    ['ep43', 'Prepara pela API, confere pela tela', 'Teste enxuto', [['Chamados preparados pelo servidor', 'semana']]],
    ['ep44', 'O contrato', 'Combinado é combinado', [['Contrato do chamado no projeto', 'contrato'], ['Smoke com o servidor, verde no GitHub', 'apiPipeline']]],
  ].map(([id, titulo, conq, itens]) => ({ id, titulo, aula: 'EP' + id.slice(2), conquista: conq, nivel: 'QA júnior', link: 'servidor.html#' + id,
    itens: itens.map(([t, k]) => [t, (d) => !!((((d.m6 || {}).ok) || {})[k])]) })),
  // Módulo 7: o incidente. A investigação e o relatório acontecem no próprio FlowDesk; os testes vêm do fork (incidente.html)
  ...[
    ['ep47', 'O que os registros contam', 'Detetive de log', [['A hora do primeiro 401 fora do comum', 'hora'], ['O deploy que causou', 'deploy'], ['Quanto a sessão durava de verdade', 'duracao']]],
    ['ep48', 'Vermelho antes do conserto', 'Bug com prova', [['O teste da sessão no projeto', 'sessao']]],
    ['ep50', 'Conferindo o conserto', 'Olho nos vizinhos', [['O teste do lembrar de mim no projeto', 'lembrar']]],
    ['ep51', 'Segunda de manhã, sem culpado', 'Sem culpado', [['As ações que funcionam sozinhas', 'acoes']]],
  ].map(([id, titulo, conq, itens]) => ({ id, titulo, aula: 'EP' + id.slice(2), conquista: conq, nivel: 'QA júnior', link: 'incidente.html#' + id,
    itens: itens.map(([t, k]) => [t, (d) => !!((((d.m7 || {}).ok) || {})[k])]) })),
  // Módulo 8: acessibilidade e tempo. Os testes vêm do fork (acessibilidade.html)
  ...[
    ['ep54', 'Sem mouse', 'Só no teclado', [['O cenário do Tab no novo chamado', 'teclado']]],
    ['ep55', 'O que o leitor de tela fala', 'Pelo nome que se ouve', [['Campos e botão achados pelo nome acessível', 'nome']]],
    ['ep56', 'O robô da acessibilidade', 'Robô ligado', [['O robô conferindo o novo chamado e a lista', 'robo']]],
    ['ep58', 'A tela que demora', 'Tempo medido', [['A lista com 2 mil chamados em menos de 2 segundos', 'tempo']]],
    ['ep59', 'Um limite pra cada tela', 'Orçamento de tempo', [['Um arquivo com o limite de cada tela', 'orcamento']]],
  ].map(([id, titulo, conq, itens]) => ({ id, titulo, aula: 'EP' + id.slice(2), conquista: conq, nivel: 'QA júnior', link: 'acessibilidade.html#' + id,
    itens: itens.map(([t, k]) => [t, (d) => !!((((d.m8 || {}).ok) || {})[k])]) })),
  // Módulo 9: IA no trabalho de QA. A revisão acontece no próprio FlowDesk (ia.html); o teste consertado do EP63 vem do fork
  ...[
    ['ep62', 'Doze casos em dois minutos', 'Revisor de IA', [['As regras inventadas pela IA marcadas', 'inventadas'], ['A regra do card que ficou de fora', 'faltou']]],
    ['ep63', 'Verde, e não testa nada', 'Desconfia do verde', [['Os três problemas do teste da IA', 'problemas'], ['O teste consertado no seu fork', 'teste']]],
    ['ep65', 'A hipótese e a prova', 'Hipótese não é prova', [['A frase com a hipótese errada', 'hipotese'], ['O que no log prova a causa', 'prova']]],
  ].map(([id, titulo, conq, itens]) => ({ id, titulo, aula: 'EP' + id.slice(2), conquista: conq, nivel: 'QA júnior', link: 'ia.html#' + id,
    itens: itens.map(([t, k]) => [t, (d) => !!((((d.m9 || {}).ok) || {})[k])]) })),
];
const bugsDe = (d) => d.cards.filter((c) => c.tipo === 'bug');
const textoBug = (b) => [b.titulo, b.passos, b.esperado, b.obtido, b.cenario].join(' ');

// ---------- Gherkin (EP06): leitura e revisão do arquivo .feature ----------
const GK_INICIO = 'Funcionalidade: Criar chamado\n\n';
const GK_EP06 = "Funcionalidade: Criar chamado\n\n  Cenário: Criar chamado com sucesso\n    Dado que estou na tela \"Novo chamado\"\n    E preenchi o título e a descrição\n    Quando clico em \"Criar chamado\"\n    Então vejo a mensagem de sucesso\n    E o chamado aparece com o status \"Aberto\"\n\n  Cenário: Criar chamado sem título\n    Dado que estou na tela \"Novo chamado\"\n    E preenchi a descrição\n    E deixei o título vazio\n    Quando clico em \"Criar chamado\"\n    Então vejo \"Título é obrigatório\"\n    E o chamado não é criado\n\n  Cenário: Criar chamado sem descrição\n    Dado que estou na tela \"Novo chamado\"\n    E preenchi o título\n    E deixei a descrição vazia\n    Quando clico em \"Criar chamado\"\n    Então vejo \"Descrição é obrigatória\"\n    E o chamado não é criado\n\n  Esquema do Cenário: Limite do título\n    Dado que estou na tela \"Novo chamado\"\n    Quando digito <total> caracteres no título\n    Então o título fica com <salvos> caracteres\n\n    Exemplos:\n      | total | salvos |\n      | 100   | 100    |\n      | 101   | 100    |\n\n  Esquema do Cenário: Anexo do chamado\n    Dado que estou na tela \"Novo chamado\"\n    E preenchi o título e a descrição\n    Quando anexo <arquivo>\n    Então vejo <resultado>\n\n    Exemplos:\n      | arquivo    | resultado                 |\n      | PDF 5 MB   | o anexo na lista          |\n      | PDF 5,1 MB | \"passa do limite de 5 MB\" |\n      | um .exe    | \"Formato não aceito\"      |\n";  // o arquivo do jeito que fica no fim do EP06
const gherkinDe = (d, id = 'FD-101') => (d.gherkin || {})[id] ?? GK_INICIO;
const GK_PASSO = /^(Dado|Dada|Dados|Dadas|Quando|Então|Entao|E|Mas)\b/;
const GK_VAGO = /\b(erro|funciona|funcionar|corretamente|certo|ok|normal|deve dar)\b/i;
function revisaGherkin(txt) {
  const linhas = txt.split('\n'); const r = { funcionalidade: false, cenarios: [], soltas: [] };
  let atual = null, ultimo = null, viuAlgo = false;
  linhas.forEach((bruta, i) => {
    const l = bruta.trim(); if (!l || l.startsWith('#')) return;
    if (/^Funcionalidade:/.test(l)) { if (!viuAlgo) r.funcionalidade = true; viuAlgo = true; return; }
    viuAlgo = true;
    if (/^(Cenário|Cenario|Esquema do Cenário|Esquema do cenário):/.test(l)) {
      atual = { nome: l.replace(/^[^:]+:\s*/, '') || '(sem nome)', semNome: !l.replace(/^[^:]+:\s*/, ''), linha: i + 1, dado: false, quando: false, entao: false, acoes: 0, ordem: false, vago: [], vazio: [] }; r.cenarios.push(atual); ultimo = null; return;
    }
    const m = l.match(GK_PASSO);
    if (!m) { if (atual && !/^(Exemplos:|\|)/.test(l)) r.soltas.push(i + 1); return; }
    if (!atual) { r.soltas.push(i + 1); return; }
    if (!l.slice(m[1].length).replace(/^\s*(que)?\s*/, '')) atual.vazio.push(i + 1);  // passo só com a palavra-chave, sem dizer nada
    let k = m[1]; if (k === 'E' || k === 'Mas') k = ultimo || 'dado'; else k = /^Dad/.test(k) ? 'dado' : k === 'Quando' ? 'quando' : 'entao';
    if (k === 'dado' && (atual.quando || atual.entao)) atual.ordem = true;
    if (k === 'quando' && atual.entao) atual.ordem = true;
    atual[k] = true; if (k === 'quando') atual.acoes += 1 + (l.match(/\se\s+(clico|preencho|digito|envio|seleciono|anexo|abro|salvo|apago|escolho)\b/gi) || []).length;
    if (k === 'entao' && GK_VAGO.test(l) && !/"[^"]+"/.test(l)) atual.vago.push(i + 1);
    ultimo = k;
  });
  return r;
}
function pintaGherkin(txt) {
  return txt.split('\n').map((l) => {
    let h = esc(l);
    if (/^\s*#/.test(l)) return `<span class="gc">${h}</span>`;
    h = h.replace(/^(\s*)(Funcionalidade:|Cenário:|Cenario:|Esquema do [Cc]enário:|Exemplos:|Contexto:)/, '$1<span class="gf">$2</span>')
      .replace(/^(\s*)(Dado|Dada|Dados|Dadas|Quando|Então|Entao|E|Mas)\b/, '$1<span class="gk">$2</span>')
      .replace(/&quot;([^&]*?)&quot;/g, '<span class="gs">&quot;$1&quot;</span>');
    return h;
  }).join('\n') + '\n';
}
const progresso = (m, d = dados()) => m.itens.map(([, f]) => !!f(d));
// quem já passou do começo (save carregado, plano escrito) não é mandado de volta pra missão do EP00
const pulaEp00 = (d) => !(d.conquistas || []).includes('ep00') && ((d.conquistas || []).length > 0 || (d.planos['FD-101'] || []).length > 0);
const numAula = (t) => (/desafio 2|^d2$/i.test(t) ? 66.5 : /desafio|^d1$/i.test(t) ? 14.5 : +(/\d+/.exec(t) || [NaN])[0]);
const nomeAula = (n) => (n === 14.5 ? 'Desafio 1' : n === 66.5 ? 'Desafio 2' : 'EP' + String(n).padStart(2, '0'));
// card em que o aluno está trabalhando agora (o menu acompanha): FD-101 no estágio, FD-118 no Desafio 1, nenhum depois
const cardDaVez = (d) => { const cq = d.conquistas || []; if (cq.includes('ep14') && !cq.includes('d1')) return 'FD-118'; if (d2Aberto(d)) return 'FD-130'; return cq.includes('d1') || cq.includes('ep14') ? null : 'FD-101'; };
// próxima aula do curso, pela última missão feita (EP08 feita → EP09)
function proximaAula(d) {
  const cq = d.conquistas || []; if (cq.includes('d1') && !cq.some((k) => /^ep(1[5-9]|[2-9]\d)$/.test(k))) return 'EP15';
  const nums = cq.map((k) => (/^ep(\d+)$/.exec(k) || [])[1]).filter(Boolean).map(Number);
  let n = nums.length ? Math.max(...nums) + 1 : 0; if (cq.includes('d2') && n < 67) n = 67;
  return n === 15 && !cq.includes('d1') ? 'Desafio 1' : 'EP' + String(n).padStart(2, '0');
}
// onde o aluno está no curso: a última aula que ele abriu pelo link (aula.html) ou, sem isso, a próxima depois das missões feitas
const ondeEsta = (d) => { const u = d.ultimaAula && d.ultimaAula.n, p = numAula(proximaAula(d)); return u != null && u >= p ? { n: u, aberta: true } : { n: p, aberta: false }; };
const textoOnde = (d) => { const o = ondeEsta(d); return o.aberta ? `Você está no ${nomeAula(o.n)}` : `Assista o ${nomeAula(o.n)}`; };
// Diplomas (cartões de efetivação/promoção): guardados por conta, fora dos dados do curso.
// Save e link de aula trocam os dados, mas nunca escrevem aqui: pular aula não dá cartão.
const DIPLOMAS = () => LS.get('fd:diplomas:' + sessao(), {});
// efetivação nova avisa o contador do site (só o nível, sem nome nem e-mail): vira "Alguém virou QA júnior · há 2 h" na página do curso
const avisaEfetivacao = (k) => { try { const corpo = JSON.stringify({ n: k, w: navigator.webdriver ? 1 : 0 }), u = 'https://flowdesk-visitas.tsvini111.workers.dev/e';
  if (navigator.sendBeacon) navigator.sendBeacon(u, new Blob([corpo], { type: 'text/plain' })); else fetch(u, { method: 'POST', body: corpo, keepalive: true, mode: 'no-cors' }).catch(() => {}); } catch (x) { /* sem rede */ } };
const daDiploma = (k, info) => { const x = DIPLOMAS(); if (!x[k]) { x[k] = { quando: agora(), ...info }; LS.set('fd:diplomas:' + sessao(), x); if (!(info && info.quando)) avisaEfetivacao(k); } };
// quem passou no desafio antes dessa mudança: efetivadoEm só é gravado quando o aluno passa de verdade
(() => { try { const d = sessao() && LS.get(chaveDados(), null); if (d && d.efetivadoEm && !DIPLOMAS().junior) daDiploma('junior', { quando: d.efetivadoEm, nota: ((d.desafio || {}).resultado || {}).total, bugs: (d.desafio || {}).bugsAchados }); } catch (e) { /* sem armazenamento */ } })();
const missaoAtual = () => { const d = dados(); if ((d.conquistas || []).includes('ep14') && !(d.conquistas || []).includes('d1')) return D1_MISSAO; if (d2Aberto(d)) return D2_MISSAO; return MISSOES.find((m) => !(d.conquistas || []).includes(m.id) && !(m.id === 'ep00' && pulaEp00(d))) || null; };
function nivelAtual() { const d = dados() || {}; if ((d.conquistas || []).includes('d2')) return 'QA pleno'; if ((d.conquistas || []).includes('d1')) return 'QA júnior'; const fe = MISSOES.filter((m) => (d.conquistas || []).includes(m.id)); return fe.length ? fe[fe.length - 1].nivel : 'QA estagiário'; }
// FlowChat que as aulas narram: EP17 (Rafael e a busca), EP18 (a resposta da Gabriela), EP19 (o Lucas e o rascunho)
function chatDaConquista(d, id) {
  const c = (k) => (d.chat[k] = d.chat[k] || []);
  if (id === 'ep16' && !d.chatEp17) { d.chatEp17 = 1;
    c('time-produto').push({ de: 'rafael', tx: 'Procurei o chamado da manutenção do forno da padaria e a busca diz que não existe. Mas existe, eu mesmo abri!', quando: agora() });
    c('time-produto').push({ de: 'rafael', tx: 'Ah, e uma vez eu colei na busca um título com emoji e a lista ficou carregando pra sempre.', quando: agora() }); }
  if (id === 'ep18' && !d.chatEp19) { d.chatEp19 = 1;
    c('bugs').push({ de: 'gabriela', tx: 'O seis eu corrijo hoje. O cinco é na API, vou chamar o Lucas.', quando: agora() });
    c('time-produto').push({ de: 'lucas', tx: 'Tô testando o FlowDesk no notebook da sala de reunião, aquele que todo mundo usa. Entrei com a minha conta, abri Novo chamado e apareceu um rascunho que eu nunca escrevi.', quando: agora() });
    c('time-produto').push({ de: 'lucas', tx: 'No rascunho tem um texto da Beatriz, sobre o contrato de um cliente. Como isso foi parar aí?', quando: agora() }); }
}
function confereMissoes() {
  const d = dados(); d.conquistas = d.conquistas || []; let nova = false;
  MISSOES.forEach((m) => {
    if (d.conquistas.includes(m.id) || !progresso(m, d).every(Boolean) || (m.id === 'ep00' && pulaEp00(d))) return;
    d.conquistas.push(m.id); chatDaConquista(d, m.id); if (m.id === 'ep14') garanteDesafio(d); if (m.id === 'ep65') garanteD2(d); if (m.id === 'ep14' && d.chat.releases) d.chat.releases.push({ de: 'beatriz', tx: 'Sprint 16 aprovada. Sobe sexta 🚀', quando: agora() }); salvar(); conquista(m); nova = true;
  });
  const el = $('#missaoSide'); if (el) el.outerHTML = cardMissao();
  if (!nova && !$('.conq-fundo')) refrescaCarreira();  // com conquista nova, a barra sobe quando o aluno fecha o aviso
}
// a barra de carreira do topo acompanha o XP na hora (com animação), sem precisar recarregar a página
function refrescaCarreira() {
  const velho = $('.barra [data-test=carreira]'); if (!velho) return;
  const d = dados(), antes = $$('.tb i', velho).map((i) => i.style.width);
  const tmp = document.createElement('div'); tmp.innerHTML = trilha(d); const novo = tmp.firstElementChild;
  const alvo = $$('.tb i', novo).map((i) => i.style.width);
  if (velho.outerHTML === novo.outerHTML) return;
  // no meio da comemoração de subir de nível, não troca a barra (senão o efeito e o confete somem)
  if (velho.classList.contains('festa')) { const x0 = $('.barra [data-test=xp]'); if (x0) x0.textContent = `${xpDe(d)} / ${ehJunior(d) ? XP_PLENO : XP_JUNIOR} XP`; return; }
  $$('.tb i', novo).forEach((i, k) => { i.style.width = antes[k] || '0%'; });
  velho.replaceWith(novo); void novo.offsetWidth;
  $$('.tb i', novo).forEach((i, k) => { i.style.width = alvo[k]; });
  const x = $('.barra [data-test=xp]'); if (x) x.textContent = `${xpDe(d)} / ${ehJunior(d) ? XP_PLENO : XP_JUNIOR} XP`;
  if (d.festaPendente) festaCarreira();  // subiu de nível agora: comemora aqui mesmo, sem esperar trocar de tela
}
// pedido de avaliação na Udemy: só depois de um momento alto (primeiros bugs, efetivação), uma vez por conta, sem nada em troca.
// fica desligado até o curso ter link (UDEMY_AVALIAR vazio = não aparece, inclusive nas gravações)
const UDEMY_AVALIAR = '';
const CURSO_URL = 'https://www.udemy.com/course/vida-de-qa/?referralCode=E377AB184BEEBACC7A12';  // link do curso na Udemy: entra no texto dos posts (efetivação, promoção e cartão de caçador)
const PEDE_AVALIACAO = ['ep08', 'd1'];
function pedeAvaliacao(id) {
  const d = dados(); if (!UDEMY_AVALIAR || !PEDE_AVALIACAO.includes(id) || !d || d.avaliacaoPedida) return;
  d.avaliacaoPedida = id; salvar();
  const o = document.createElement('div'); o.className = 'pede-aval'; o.setAttribute('data-test', 'pede-avaliacao');
  o.innerHTML = `<b>Tá curtindo o curso?</b><span>Uma avaliação sincera na Udemy ajuda muito o curso a chegar em mais gente que quer entrar em QA.</span><div class="pa-b"><a class="btn" href="${UDEMY_AVALIAR}" target="_blank" rel="noopener" data-test="avaliar-udemy">Avaliar na Udemy</a><button class="btn sec" data-test="fechar-avaliacao">Agora não</button></div>`;
  document.body.appendChild(o); const fecha = () => o.remove();
  $('[data-test=fechar-avaliacao]', o).onclick = fecha; $('[data-test=avaliar-udemy]', o).addEventListener('click', () => setTimeout(fecha, 300));
}
// evidência: um campo aceita quantos arquivos precisar (um print por teste); guarda os nomes separados por vírgula
const nomesArq = (inp) => [...((inp && inp.files) || [])].map((f) => f.name).join(', ');
const FILA_CONQ = [];
function conquista(m) {
  if ($('.conq-fundo')) { if (!FILA_CONQ.some((x) => x.id === m.id)) FILA_CONQ.push(m); return; }  // várias de uma vez: uma por vez
  const o = document.createElement('div'); o.className = 'conq-fundo'; o.setAttribute('data-test', 'conquista');
  const extra = m.id === 'd1' ? '<div class="s2">Agora você é <b>QA júnior</b>. O seu crachá novo está pronto: <a href="efetivacao.html" data-test="ir-cartao">pegar meu cartão de efetivação</a>.</div>' : m.id === 'ep12' ? '<div class="s2">A Gabriela já está corrigindo. Quando você voltar pro FlowDesk, a <b>Sprint 16</b> estará no ar.</div>' : m.id === 'ep14' ? '<div class="s2">Fim do módulo 2. A Sprint 16 foi aprovada e sobe sexta.</div>' : m.id === 'ep20' ? '<div class="s2">Fim do módulo 3. Três bugs que a tela sozinha não mostrava, e você achou onde cada um mora.</div>' : m.id === 'ep65' ? '<div class="s2">Fim das práticas do módulo 9. A IA começa, você confere. Falta o Desafio 2.</div>': m.id === 'ep59' ? '<div class="s2">Fim do módulo 8. O FlowDesk funciona pra todo mundo, e rápido, e o pipeline segura a piora.</div>' : m.id === 'ep51' ? '<div class="s2">Fim do módulo 7. Do telefonema de sexta às três ações de segunda, o time saiu mais forte do incidente.</div>' : m.id === 'ep44' ? '<div class="s2">Fim do módulo 6. Você testa o servidor sem tela, e a tela só confere o que só ela mostra.</div>' : m.id === 'ep36' ? '<div class="s2">Fim do módulo 5. O regressivo roda sozinho, explica o próprio vermelho e todo vermelho tem dono.</div>' : m.id === 'ep28' ? '<div class="s2">Fim do módulo 4. Um regressivo pensado por risco, e cada teste provou que pega o bug: vermelho com ele, verde sem ele.</div>' : m.id === 'ep08' ? '<div class="s2">A Gabriela já está corrigindo. Quando você voltar pro FlowDesk, a <b>Sprint 15</b> estará no ar.</div>' : m.id === 'ep03' ? '<div class="s2">O <b>FlowChat</b> foi liberado: agora dá pra tirar dúvida com o time.</div>' : m.id === 'bugreal' ? '<div class="s2">O professor confirmou o bug que você relatou. Ele já está no <a href="bugs-reais.html" data-test="ir-mural">mural dos bugs confirmados</a>.</div>' : '';
  o.innerHTML = `<div class="conq"><div class="ci">${ico('trofeu')}</div><div class="k">CONQUISTA DESBLOQUEADA${m.semXp ? '' : ` · +${m.itens.length * XP_ITEM + XP_CONQ} XP`}</div><div class="v" data-test="conquista-nome">${m.conquista}</div><div class="s">Nível atual: <b>${m.nivel}</b></div>${extra}<button class="btn" data-test="fechar-conquista">Continuar</button></div>`;
  // fica pendente até o aluno fechar: se a página recarregar antes (reteste, troca de tela), o aviso volta
  const d = dados(); d.conqPendente = m.id; salvar();
  document.body.appendChild(o); $('[data-test=fechar-conquista]', o).onclick = () => { o.remove(); delete dados().conqPendente; salvar(); const prox = FILA_CONQ.shift(); if (prox) return setTimeout(() => conquista(prox), 200); setTimeout(refrescaCarreira, 250); setTimeout(() => pedeAvaliacao(m.id), 1600); };
  const nv = $('[data-test=nivel]'); if (nv) nv.textContent = m.nivel;
}
// missão que ainda não começou é de uma aula que vem pela frente: "PRÓXIMA MISSÃO · EP04" (não parece número de episódio errado)
// missão de uma aula depois do save carregado (ex.: save do EP07, missão do EP08) ainda é a próxima
const missaoFutura = (m) => { const ns = +(((dados().saveDe || '').match(/^ep(\d+)/) || [])[1] || 0), nm = +((String(m.aula).match(/(\d+)/) || [])[1] || 0); return ns > 0 && nm > ns; };
const rotuloMissao = (m, feitos) => feitos > 0 && !missaoFutura(m) ? 'MISSÃO DO ' + m.aula.toUpperCase() : 'PRÓXIMA MISSÃO · ' + m.aula.toUpperCase();
function cardMissao() {
  const m = missaoAtual();
  if (!m) return `<a class="missao-side feita" id="missaoSide" href="missoes.html" data-test="missao-atual"><div class="k">PRÓXIMO PASSO</div><div class="t">${textoOnde(dados())}</div><div class="p">A missão aparece quando a aula pedir</div></a>`;
  const pr = progresso(m), n = pr.filter(Boolean).length;
  return `<a class="missao-side" id="missaoSide" href="missoes.html" data-test="missao-atual"><div class="k">${m.id === 'd1' ? 'DESAFIO DE EFETIVAÇÃO' : rotuloMissao(m, n)}</div><div class="t">${m.titulo}</div><div class="bar"><i style="width:${n / pr.length * 100}%"></i></div><div class="p" data-test="missao-progresso">${n}/${pr.length}</div><div class="pop" data-test="missao-lista"><div class="k">SUA MISSÃO</div>${m.itens.map(([t], i) => `<div class="pit ${pr[i] ? 'on' : ''}"><b>${pr[i] ? '✓' : i + 1}</b>${t}</div>`).join('')}</div></a>`;
}

// ---------- carreira (XP vem das missões) ----------
// júnior vem com a efetivação (Desafio 1, no fim do módulo 2): a conquista 'd1' leva o XP pra 3000; daí em diante conta o XP do módulo 3 em diante
const XP_ITEM = 40, XP_CONQ = 60, XP_JUNIOR = 3000, XP_PLENO = 6000;
const M_JUNIOR = ['ep16', 'ep18', 'ep20', 'ep22', 'ep23', 'ep24', 'ep25', 'ep26', 'ep27', 'ep28', 'ep31', 'ep32', 'ep33', 'ep34', 'ep35', 'ep36', 'ep39', 'ep40', 'ep41', 'ep42', 'ep43', 'ep44', 'ep47', 'ep48', 'ep50', 'ep51', 'ep54', 'ep55', 'ep56', 'ep58', 'ep59', 'ep62', 'ep63', 'ep65'];
const ehJunior = (d = dados()) => xpDe(d) >= XP_JUNIOR;
// pleno só vem com o Desafio 2: até lá a barra para um pouco antes
const xpDe = (d = dados()) => { const f = d.conquistas || [], atual = MISSOES.find((m) => !f.includes(m.id)), efetivado = f.includes('d1');
  const total = (efetivado ? XP_JUNIOR : 0) + MISSOES.reduce((s, m) => (efetivado && !M_JUNIOR.includes(m.id)) ? s : s + (m.semXp ? 0 : f.includes(m.id) ? m.itens.length * XP_ITEM + XP_CONQ : m === atual ? progresso(m, d).filter(Boolean).length * XP_ITEM : 0), 0);
  return f.includes('d2') ? total : Math.min(total, XP_PLENO - 40); };
function trilha(d = dados()) {
  const xp = xpDe(d), jr = xp >= XP_JUNIOR, pl = (d.conquistas || []).includes('d2');
  const estagOk = MISSOES.every((m) => M_JUNIOR.includes(m.id) || m.semXp || (d.conquistas || []).includes(m.id));  // fez tudo do estagiário: a linha encosta no Júnior, falta só o Desafio 1
  const a = jr || estagOk ? 1 : Math.min(xp / XP_JUNIOR, .98), b = pl ? 1 : jr ? Math.min((xp - XP_JUNIOR) / (XP_PLENO - XP_JUNIOR), .98) : 0;
  const ok = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
  return `<div class="trilha" data-test="carreira"><span class="nv on">${ok}Estagiário</span><span class="tb"><i style="width:${a * 100}%"></i></span><span class="nv ${jr ? 'on' : ''}">${jr ? ok : ''}Júnior</span><span class="tb"><i style="width:${Math.max(b, 0) * 100}%"></i></span><span class="nv ${pl ? 'on' : 'fut'}">${pl ? ok : ''}Pleno</span></div>`;
}
const chatLiberado = () => true;  // FlowChat liberado desde o primeiro acesso (o time já manda boas-vindas no EP00)

// ---------- layout ----------
// ---------- foto do aluno (Configurações) ----------
// Fica neste navegador (pequena, 192px) e, com conta na nuvem, no servidor também.
// Aparece no menu e nas mensagens dele. Pra outros alunos, só no hall dos míticos, e só pra quem pegou o mítico.
const fotoK = () => 'fd:foto:' + sessao();
const fotoLocal = () => { const f = LS.get(fotoK(), null); return f && typeof f.d === 'string' && f.d.startsWith('data:image/') ? f : null; };
const vcHtml = (txt) => { const f = fotoLocal(); return f ? `<span class="vc vc-foto"><img src="${f.d}" alt=""></span>` : `<span class="vc">${txt}</span>`; };
async function cortaFoto(arq) {
  if (!arq || !/^image\//.test(arq.type)) throw new Error('Escolhe uma imagem (JPG, PNG ou WEBP).');
  if (arq.size > 20e6) throw new Error('Essa imagem é grande demais. Tenta uma de até 20 MB.');
  let im; try { im = await createImageBitmap(arq); } catch (x) { im = null; }
  if (!im) { im = new Image(); im.src = URL.createObjectURL(arq); try { await im.decode(); } catch (x) { throw new Error('Não consegui abrir essa imagem. Tenta um JPG ou PNG.'); } }
  const w = im.width, h = im.height, l = Math.min(w, h), cv = document.createElement('canvas'), g = cv.getContext('2d');
  cv.width = cv.height = 192; g.imageSmoothingQuality = 'high';
  g.drawImage(im, (w - l) / 2, (h - l) * 0.3, l, l, 0, 0, 192, 192);   // retrato em pé: o rosto costuma ficar mais pra cima
  let d = cv.toDataURL('image/webp', 0.82); if (!d.startsWith('data:image/webp')) d = cv.toDataURL('image/jpeg', 0.85);
  return d;
}
// devolve a resposta do servidor (ou {local:true} quando é só neste navegador); null se deu erro (o toast já avisou)
async function mandaFoto(arq) {
  let d; try { d = await cortaFoto(arq); } catch (x) { toast(x.message, true); return null; }
  const t = NUVEM ? contaNuvem().token : null;
  LS.set(fotoK(), { v: Date.now(), d, nuvem: !t });   // fica neste navegador de qualquer jeito
  if (!t) return { local: true };
  const r = await nuvemPede('/mit/rosto', { t, img: d }).catch(() => null);
  if (!r || !r.ok) return { local: true, aviso: 'Foto salva neste navegador. A nuvem não respondeu, o FlowDesk tenta mandar de novo depois.' };
  LS.set(fotoK(), { v: r.j.foto || Date.now(), d, nuvem: true }); return r;
}
async function tiraFoto() {
  const t = NUVEM ? contaNuvem().token : null;
  if (t) { const r = await nuvemPede('/mit/rosto', { t, tirar: true }).catch(() => null); if (!r || !r.ok) { toast((r && r.j && r.j.erro) || 'Não deu pra tirar a foto agora. Tenta de novo.', true); return null; } LS.del(fotoK()); return r; }
  LS.del(fotoK()); return { local: true };
}
// computador novo: puxa a foto da nuvem (no máximo 1 vez por dia, se aqui não tiver nenhuma)
async function fotoDaNuvem() {
  try {
    const t = NUVEM ? contaNuvem().token : null, k = 'fd:foto-ck:' + sessao(), hoje = new Date().toISOString().slice(0, 10), fl = fotoLocal();
    if (!t) return;
    // foto que ficou só aqui (a nuvem falhou): manda de novo
    if (fl && fl.nuvem === false) { const r = await nuvemPede('/mit/rosto', { t, img: fl.d }); if (r && r.ok) LS.set(fotoK(), { v: r.j.foto || fl.v, d: fl.d, nuvem: true }); return; }
    if (fl || LS.get(k, '') === hoje) return; LS.set(k, hoje);
    const r = await nuvemPede('/mit/rosto', { t, pegar: true });
    if (r && r.ok && r.j && r.j.img) { LS.set(fotoK(), { v: r.j.quando, d: r.j.img, nuvem: true }); const vc = document.querySelector('.side .eu .vc'); if (vc) vc.outerHTML = vcHtml(''); }
  } catch (x) { /* sem rede: tenta amanhã */ }
}
const avatar = (p) => p === 'voce' ? vcHtml('VC') : `<img class="av" src="img/av_${p}.png" alt="">`;
const LOGO = '<span class="logo-anim" aria-hidden="true"><img src="img/anim/logo_part1.png?v=1794859585" alt=""><img class="sobe" src="img/anim/logo_part0.png?v=1794859585" alt=""></span>';
const MARCA = `<span class="marca">${LOGO}FlowDesk</span>`;
const pillVersao = () => `<span class="versao" data-test="versao-sistema"><b>Sprint ${VERSAO}</b> · homologação</span>`;
const SVG = (p, c = '') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const ICONE = {
  dashboard: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  chamados: '<path d="M4 5h16v14H4z"/><path d="M4 10h16M9 15h6"/>',
  quadro: '<path d="M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z"/>',
  plano: '<path d="M9 5h11M9 12h11M9 19h11"/><path d="m3.5 5 1.5 1.5L7.5 4M3.5 12l1.5 1.5L7.5 11M3.5 19l1.5 1.5L7.5 18"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  caca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M8 11h6M11 8v6"/>',
  bugreal: '<path d="M4 10v4h3.5L14 18.5v-13L7.5 10H4z"/><path d="M7.5 14l1.2 5.2a1.2 1.2 0 0 0 2.3-.4L10.4 15.6"/><path d="M17.5 9.2a3.6 3.6 0 0 1 0 5.6M20 6.8a7 7 0 0 1 0 10.4"/>',
  configuracoes: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  card: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h5"/>',
  gherkin: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>',
  cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  bug: '<path d="M8 6a4 4 0 0 1 8 0v1H8zM6 10h12v4a6 6 0 0 1-12 0zM3 13h3M18 13h3M4 8l3 2M20 8l-3 2M12 10v10"/>',
  clipe: '<path d="M21 11.5 12.5 20a5 5 0 0 1-7-7L14 4.5a3.5 3.5 0 0 1 5 5L10.5 18a2 2 0 0 1-3-3L15 7.5"/>',
  trofeu: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  sino: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
};
ICONE.missoes = ICONE.trofeu; ICONE.efetivacao = ICONE.card; ICONE.bestiario = ICONE.bug;
ICONE.hall = '<path d="M3.5 8.5l4.2 3.8L12 5l4.3 7.3 4.2-3.8-1.8 10H5.3z"/><path d="M6 21h12"/>';
ICONE.pipeline = '<path d="M4 6h6v4H4zM14 14h6v4h-6zM7 10v4a3 3 0 0 0 3 3h4M17 14v-4a3 3 0 0 0-3-3h-4"/>';
ICONE.servidor = '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><path d="M8 7.5h.01M8 16.5h.01"/>';
ICONE.incidente = '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>';
ICONE.acessibilidade = '<circle cx="12" cy="4.5" r="2"/><path d="M4 8.5l8 1.5 8-1.5M12 10v5M12 15l-3.5 6M12 15l3.5 6"/>';
ICONE.ia = '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>';
ICONE.regressivo = '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 13a8 8 0 0 0 14.6 4.5"/><path d="M5 3v4h4M19 21v-4h-4"/>';
const ico = (k, c = '') => SVG(ICONE[k], c);
const placarCache = () => LS.get('fd:placar', null);
function casca(pagina, conteudo) {
  if (BEST && !document.querySelector('link[href*="css/bestiario.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/bestiario.css?v=' + APP_V; document.head.appendChild(l); }
  if (REGR.has('foco')) document.body.classList.add('sem-foco'); // módulo 8: alguém achou a borda do foco feia e tirou
  if (M8) document.body.classList.add('m8');
  const c = contas()[sessao()] || { nome: '' }, d = dados();
  const [pg, aba] = pagina.split(':');
  const it = (h, n, k, extra = '') => `<a href="${h}" data-test="menu-${k}" class="${pg === k ? 'on' : ''}">${ico(k)}<span>${n}</span>${extra}</a>`;
  const sub = (h, n, k) => `<a href="${h}" class="${pg === 'card' && (aba || 'detalhes') === k ? 'on' : ''}" data-sub="${k}" data-test="sub-${k}">${n}</a>`;
  const pc = placarCache(), achados = pc ? pc.bugs.filter((b) => b.ganhador).length : 0;
  const naoLidas = chatLiberado(d) ? '' : `<span class="tranca" title="Libera depois da missão do EP04">${ico('cadeado')}EP04</span>`;
  const mAt = missaoAtual(), cv = cardDaVez(d), efet = !!(DIPLOMAS().junior || DIPLOMAS().pleno);
  const subCard = cv ? `<div class="sub-nav"><div class="sub-k">Seu card · ${cv}</div>${sub('card.html?id=' + cv, cv === 'FD-118' || cv === 'FD-130' ? 'Desafio' : 'Visão geral', 'detalhes')}${sub(`card.html?id=${cv}&aba=plano`, 'Plano de testes', 'plano')}${cv === 'FD-101' ? sub('card.html?id=FD-101&aba=gherkin', 'Gherkin', 'gherkin') : ''}</div>` : '';
  document.body.innerHTML = `<div class="app"><aside class="side">${MARCA}<nav aria-label="Menu">
    ${it('dashboard.html', 'Início', 'dashboard')}${it('missoes.html', 'Missões', 'missoes', mAt ? `<span class="menu-tag">${mAt.id === 'd1' ? 'D1' : mAt.id === 'd2' ? 'D2' : mAt.aula}</span>` : '')}${it('quadro.html', 'Quadro', 'quadro')}
    ${subCard}
    ${(d.conquistas || []).includes('ep20') ? it('regressivo.html', 'Regressivo', 'regressivo') : ''}${(d.conquistas || []).includes('ep28') ? it('pipeline.html', 'Pipeline', 'pipeline') : ''}${(d.conquistas || []).includes('ep36') ? it('servidor.html', 'Servidor', 'servidor') : ''}${(d.conquistas || []).includes('ep44') ? it('incidente.html', 'Incidente', 'incidente') : ''}${(d.conquistas || []).includes('ep51') ? it('acessibilidade.html', 'Acessibilidade', 'acessibilidade') : ''}${(d.conquistas || []).includes('ep59') ? it('ia.html', 'IA', 'ia') : ''}${it('chamados.html', 'Chamados', 'chamados')}${it('chat.html', 'FlowChat', 'chat', naoLidas)}${BEST ? (bsBossLib(d) ? it('bestiario.html', bsBestLib(d) ? 'Bestiário' : 'Bosstiário', 'bestiario', `<span class="caca-n" data-test="bestiario-n">${bsBestLib(d) ? `${bsCapturados()}/${BS_TOTAL}` : `${bsChefoes()}/${BS_CHEFOES.length}`}</span>`) : '') : it('caca.html', 'Caça aos bugs', 'caca', `<span class="caca-n">${achados}/3</span>`)}${BEST ? `<a href="hall.html" data-test="menu-hall" class="menu-mit ${pg === 'hall' ? 'on' : ''}" title="Hall dos míticos">${ico('hall')}<span>Hall dos míticos</span></a>` : ''}${it('efetivacao.html', 'Carreira', 'efetivacao', efet ? '' : `<span class="tranca" title="Libera no Desafio 1">${ico('cadeado')}D1</span>`)}</nav>
    <div class="side-fim">${cardMissao()}<nav class="sec-nav">${it('bugs-reais.html', 'Achou um bug?', 'bugreal')}${it('configuracoes.html', 'Configurações', 'configuracoes')}</nav>
    <div class="eu">${vcHtml(esc((c.nome || 'VC').split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase()))}<div><b data-test="usuario-logado">${esc(c.nome)}</b><span data-test="nivel">${nivelAtual()}</span></div><button data-test="sair">Sair</button></div></div></aside>
    <main class="main"><header class="barra"><div class="barra-c"><span class="barra-k">CARREIRA</span>${trilha(d)}<span class="xp" data-test="xp">${(d.conquistas || []).includes('d2') ? `${xpDe(d)} XP · pleno` : `${xpDe(d)} / ${ehJunior(d) ? XP_PLENO : XP_JUNIOR} XP`}</span></div>${pillVersao()}${SINO_HTML}</header><div class="conteudo">${conteudo}</div></main></div>`;
  $('[data-test=sair]').onclick = sair;
  mostraRecado(); setTimeout(() => { confereMissoes(); const pend = (dados() || {}).conqPendente, m = pend && (MISSOES.find((x) => x.id === pend) || (pend === 'd1' ? D1_MISSAO : pend === 'd2' ? D2_MISSAO : pend === 'bugreal' ? BUGREAL_CONQ : null)); if (m && !$('.conq-fundo')) conquista(m); }, 300);
  relogioD1();
  poeVoltar();
  festaCarreira();
  if (NUVEM) nuvemSalva(!contaNuvem().token);
  if (NUVEM) setTimeout(fotoDaNuvem, 2500);
  if (BEST && bsBossLib() && pg !== 'bestiario') { if (window.bsCamera) window.bsCamera(); else if (!document.querySelector('script[src*="js/bestiario.js"]')) { const sc = document.createElement('script'); sc.src = 'js/bestiario.js?v=' + APP_V; document.head.appendChild(sc); } }
  if (pg !== 'bugreal') try { sessionStorage.setItem('fd:pg-ant', JSON.stringify({ u: location.pathname.split('/').pop() + location.search, t: document.title.split(' · ')[0] })); } catch (e) { /* sem sessionStorage */ }
  if (pg !== 'bugreal') setTimeout(() => relatosConfere(), 1500);
  sininho();
  if (BEST && !casca._vivo) { casca._vivo = true; setTimeout(vivoConfere, 2500); setInterval(() => { if (document.visibilityState === 'visible') vivoConfere(); }, 120000); }
  if (CACA_API && !BEST && pg !== 'caca') fetch(`${CACA_API}/placar`).then((r) => r.json()).then((p) => LS.set('fd:placar', { bugs: p.bugs, temporada: p.temporada, encerrada: p.encerrada })).catch(() => {});
}
function sair() { if (!BUG.rascunho) LS.del(RASCUNHO); LS.del('fd:sessao'); location.href = 'index.html'; }
// subiu de nível (júnior ou pleno): a trilha comemora uma vez e lembra do cartão pro LinkedIn (fictício, do curso)
function festaCarreira() {
  const d = dados(); if (!d) return; const tr = $('.trilha'); if (!tr) return;
  const nivel = d.festaPendente; if (!nivel) return;  // só quando acabou de subir no desafio (save carregado não comemora)
  delete d.festaPendente; salvar();
  tr.classList.add('festa', 'festa-' + nivel);
  // a linha enche até o novo nível e solta confete em cima dele
  const k = nivel === 'pleno' ? 1 : 0, bar = tr.querySelectorAll('.tb i')[k], alvo = tr.querySelectorAll('.nv')[k + 1];
  if (bar) { bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = 'width 1.4s cubic-bezier(.2,.8,.2,1)'; bar.style.width = '100%'; }
  if (alvo) {  // o novo nível só acende (com o ✓) quando a linha chega nele
    const cheio = alvo.innerHTML; alvo.classList.remove('on'); alvo.textContent = alvo.textContent.trim();
    setTimeout(() => { alvo.innerHTML = cheio; alvo.classList.add('on', 'acende'); const cores = ['#fde68a', '#c084fc', '#a78bfa', '#f0abfc', '#86efac'];
      for (let i = 0; i < 22; i++) { const c = document.createElement('i'); c.className = 'confete'; const ang = (i / 22) * Math.PI * 2, r = 34 + (i % 4) * 14; c.style.cssText = `--dx:${Math.round(Math.cos(ang) * r * 1.6)}px;--dy:${Math.round(Math.sin(ang) * r)}px;--r:${(i * 47) % 360}deg;background:${cores[i % cores.length]}`; alvo.appendChild(c); }
      setTimeout(() => alvo.querySelectorAll('.confete').forEach((c) => c.remove()), 2000); }, 1350);
  }
  const m = document.createElement('div'); m.className = 'festa-msg'; m.setAttribute('data-test', 'festa-carreira'); m.setAttribute('role', 'status');
  m.innerHTML = `<b>${nivel === 'pleno' ? 'Promovido a QA pleno!' : 'Efetivado como QA júnior!'}</b><span>Seu cartão ${nivel === 'pleno' ? 'de promoção' : 'de efetivação'} está pronto. Dá pra baixar e postar no LinkedIn.</span><a class="btn peq" href="efetivacao.html" data-test="festa-cartao">Ver meu cartão</a><button type="button" class="festa-x" aria-label="Fechar">×</button>`;
  document.body.appendChild(m); m.querySelector('.festa-x').onclick = () => m.remove(); setTimeout(() => m.classList.add('sai'), 14000); setTimeout(() => m.remove(), 14600);
}
// telas de detalhe (chamado, card, novo chamado...): botão de seta pra voltar pra lista, a partir do primeiro link do caminho
function poeVoltar() {
  const a = $('.topo .crumb a'); const box = a && a.closest('.topo > div'); if (!box || box.querySelector('.voltar')) return;
  const v = document.createElement('a'); v.className = 'voltar'; v.href = a.getAttribute('href'); v.setAttribute('data-test', 'voltar');
  v.setAttribute('aria-label', 'Voltar para ' + a.textContent.trim()); v.title = 'Voltar para ' + a.textContent.trim();
  v.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  box.classList.add('tem-voltar'); box.prepend(v);
}
// relógio do desafio: aparece em todas as telas enquanto o desafio está rodando
function relogioD1() {
  const d = dados(); if (!d || !d1Aberto(d) || !(d.desafio || {}).inicio || d.desafio.entregue) return;
  const r = document.createElement('a'); r.className = 'relogio-d1'; r.href = 'card.html?id=FD-118'; r.setAttribute('data-test', 'relogio-desafio'); document.body.appendChild(r);
  const tic = () => { if (d1Vigia()) return; const ms = d1Resta(dados()); r.innerHTML = `<b>DESAFIO 1</b><span>${d.desafio.pausadoDesde ? 'pausado · ' : ''}${fmtMin(ms)}</span>`; r.classList.toggle('acabou', ms < 0); r.classList.toggle('pausado', !!d.desafio.pausadoDesde); };
  tic(); setInterval(tic, 1000);
}
const topo = (titulo, sub = '', crumb = '', acoes = '') => `<div class="topo"><div>${crumb ? `<div class="crumb">${crumb}</div>` : ''}<h2 data-test="titulo-pagina">${titulo}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${acoes ? `<div class="topo-acoes">${acoes}</div>` : ''}</div>`;
// fala do mentor (balão)
const fala = (p, quem, tx, cls = '') => `<div class="fala ${cls}"><img src="img/av_${p}.png" alt="${PESSOAS[p].nome}"><div class="bal"><div class="bk">${quem}</div><div class="bt">${tx}</div></div></div>`;
const stClasse = (s) => 'st st-' + ({ 'Aberto': 'aberto', 'Em andamento': 'andamento', 'Resolvido': 'resolvido', 'Fechado': 'fechado' }[s] || 'aberto');
const erroCampo = (id, msg) => { const e = $('#' + id); e.classList.add('erro'); const m = document.createElement('div'); m.className = 'msg-erro'; m.setAttribute('data-test', 'erro-' + id); m.textContent = msg; (e.closest('.arquivo') || e).after(m); };
const limpaErros = () => { $$('.msg-erro').forEach((m) => m.remove()); $$('.erro').forEach((e) => e.classList.remove('erro')); };

// ---------- quem pode mover o quê ----------
// O QA só move os próprios cards: de Pronto pra QA pra Em teste (e de volta), e de Em teste pra Concluído quando todos os critérios estão marcados.
const MOVES_QA = { qa: ['teste'], teste: ['qa', 'concluido'] };
function critEstado(d, c) {
  const pl = d.planos[c.id];
  return c.criterios.map((t, i) => {
    if (!pl) return { t, cen: [], st: c.ok.includes(i) ? 'ok' : 'nada' };
    const cen = pl.map((x, j) => x.regras.includes(i) && !fraco(x) ? j : -1).filter((j) => j >= 0);
    const st = !cen.length ? 'nada' : cen.some((j) => pl[j].exec === 'falhou') ? 'falhou' : cen.every((j) => pl[j].exec === 'passou') ? 'ok' : 'testar';
    return { t, cen, st, bugs: cen.map((j) => pl[j].bug).filter(Boolean) };
  });
}
const critOk = (d, c) => critEstado(d, c).map((x, i) => x.st === 'ok' ? i : -1).filter((i) => i >= 0);
function podeMover(c, destino) {
  if (c.coluna === destino) return { ok: false, msg: '' };
  const comQA = c.coluna === 'qa' || c.coluna === 'teste';  // em Pronto pra QA e Em teste o card está com o QA, mesmo sendo de outra pessoa
  if (c.resp !== 'voce' && !comQA) return { ok: false, msg: `Esse card é ${c.resp === 'gabriela' || c.resp === 'beatriz' ? 'da' : 'do'} ${PESSOAS[c.resp].nome}. Só quem é responsável move.` };
  if (!(MOVES_QA[c.coluna] || []).includes(destino)) return { ok: false, msg: 'O QA não faz esse movimento. Daqui o card só vai pra ' + (MOVES_QA[c.coluna] || []).map((k) => COLUNAS.find((x) => x[0] === k)[1].toLowerCase()).join(' ou ') + '.' };
  if (destino === 'concluido' && c.criterios.length && critOk(dados(), c).length < c.criterios.length) return { ok: false, msg: 'Antes de concluir, todo critério de aceite precisa estar validado pelo plano de testes.' };
  return { ok: true };
}

// ---------- páginas ----------
const PAGINAS = {};

PAGINAS.login = () => {
  const volta = /^aula\.html\?ep=[\w-]+$/.test(qs.get('volta') || '') ? qs.get('volta') : 'dashboard.html';
  if (sessao() && contas()[sessao()]) return location.replace(volta);
  const seta = '<svg width="22" height="12" viewBox="0 0 22 12" aria-hidden="true"><path d="M1 6h18M15 1l5 5-5 5"/></svg>';
  document.body.innerHTML = `<div class="tela-login">
    <section class="lg-time"><div class="lg-marca">${LOGO}<span>FlowDesk</span></div>
      <div class="lg-tit"><h1>Seu primeiro dia como QA começa aqui.</h1><div class="lg-trilha"><span class="on">Estagiário</span>${seta}<span>Júnior</span>${seta}<span class="fut">Pleno</span></div></div>
      <div class="lg-palco"><div class="lg-luz" aria-hidden="true"></div><video src="img/anim/time_acena.webm?v=1794859585" poster="img/anim/time_acena.png?v=1794859585" autoplay muted loop playsinline aria-label="O time do FlowDesk acenando: Rafael, Gabriela, Vinícius, Lucas e Beatriz"></video></div></section>
    <section class="lg-form"><div class="login">
    <form id="fEntrar" novalidate><span class="lg-chip">SPRINT ${VERSAO} · HOMOLOGAÇÃO</span><h1>Bem-vindo de volta</h1><p class="sub">O time já está te esperando. ${NUVEM ? 'Entre com o seu e-mail e senha: o seu progresso fica salvo e aparece em qualquer computador.' : 'Use dados de mentira: fica tudo salvo só neste navegador.'}</p>
      <div class="campo"><label for="email">E-mail</label><input class="in" id="email" type="email" data-test="login-email" autocomplete="username" placeholder="voce@empresa.com"></div>
      <div class="campo"><label for="senha">Senha</label><input class="in" id="senha" type="password" data-test="login-senha" autocomplete="current-password" placeholder="Sua senha"></div>
      ${contas()['lucas@flowdesk.com'] ? '<p class="conta-teste" data-test="conta-teste">Conta de teste do time: <b>lucas@flowdesk.com</b> · senha <b>123456</b></p>' : ''}
      <label class="cr lembrar" data-test="lembrar-de-mim"><input type="checkbox" id="lembrar"> Lembrar de mim por 30 dias</label>
      <button class="btn cheio" data-test="login-entrar">Entrar</button>
      <div class="ou"><span></span>primeira vez?<span></span></div>
      <button type="button" class="btn sec cheio" data-test="ir-criar-conta">Criar minha conta</button>
</form>
    <form id="fCriar" novalidate hidden><span class="lg-chip">PRIMEIRO DIA</span><h1>Criar conta</h1><p class="sub">Seu primeiro acesso ao FlowDesk. ${NUVEM ? 'Use o seu e-mail: com ele e a senha, o seu progresso aparece em qualquer computador.' : 'Use dados de mentira: fica tudo salvo só neste navegador.'}</p>
      <div class="campo"><label for="nome">Seu nome</label><input class="in" id="nome" data-test="cadastro-nome" autocomplete="name"></div>
      <div class="campo"><label for="cemail">E-mail</label><input class="in" id="cemail" type="email" data-test="cadastro-email" autocomplete="username"></div>
      <div class="campo"><label for="csenha">Senha <small>(mínimo 6 caracteres)</small></label><input class="in" id="csenha" type="password" data-test="cadastro-senha" autocomplete="new-password">${NUVEM ? '<div class="dica" data-test="dica-senha" style="margin-top:6px">Crie uma senha só pro FlowDesk. Não use a senha do seu e-mail.</div>' : ''}</div>
      <button class="btn cheio" data-test="cadastro-criar">Criar conta e entrar</button>
      <div class="troca">Já tem conta? <button type="button" data-test="ir-entrar">Entrar</button></div></form>
    <p class="aviso">Site de treino do curso <b>Vida de QA</b>.</p></div>
    <div class="lg-feat"><div>${ico('plano')}<b>Plano de testes</b><span>Do card ao cenário</span></div><div>${ico('gherkin')}<b>Gherkin</b><span>Dado, Quando, Então</span></div><div>${ico('caca')}<b>Bugs reais</b><span>Escondidos no sistema</span></div></div></section>
  </div>`;
  const troca = (criar) => { $('#fEntrar').hidden = criar; $('#fCriar').hidden = !criar; limpaErros(); };
  $('[data-test=ir-criar-conta]').onclick = () => troca(true);
  $('[data-test=ir-entrar]').onclick = () => troca(false);
  const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  $('#fEntrar').onsubmit = (ev) => {
    ev.preventDefault(); limpaErros();
    const e = $('#email').value.trim().toLowerCase(), s = $('#senha').value;
    if (!e) return erroCampo('email', 'Preencha o e-mail');
    if (!s) return erroCampo('senha', 'Preencha a senha');
    const c = contas()[e];
    if (c && c.senha !== undefined && c.senha === s) { LS.set('fd:sessao', e); location.href = volta; return; }
    if (c && c.chave && window.crypto && crypto.subtle) {  // conta com a senha guardada só como chave derivada
      return chaveDe(e, s).then((k) => { if (k === c.chave) { LS.set('fd:sessao', e); location.href = volta; } else if (NUVEM) entraNuvem(); else erroCampo('senha', 'E-mail ou senha incorretos'); });
    }
    if (!NUVEM || SO_LOCAL.includes(e)) return erroCampo('senha', 'E-mail ou senha incorretos');
    entraNuvem();
    function entraNuvem() {
    // conta que não está neste navegador: procura na nuvem e traz tudo
    const bt = $('[data-test=login-entrar]'); bt.disabled = true;
    let chave = '';
    chaveDe(e, s).then((k) => { chave = k; return nuvemPede('/conta/entrar', { email: e, chave }); }).then((r) => {
      bt.disabled = false;
      if (!r.ok) return erroCampo('senha', r.status === 429 ? r.j.erro : 'E-mail ou senha incorretos');
      const cs = contas(); if (cs[e]) delete cs[e].senha; LS.set('fd:contas', cs);
      guardaConta(e, { nome: (r.j.conta && r.j.conta.nome) || 'Aluno', chave, criadaEm: (r.j.conta && r.j.conta.criadaEm) || agora(), token: r.j.token, nuvem: 'ok' });
      LS.set('fd:dados:' + e, r.j.dados || semente()); if (r.j.bestiario) LS.set('fd:bestiario:' + e, r.j.bestiario);
      LS.set('fd:sessao', e); if (r.j.dados) recado('Progresso recuperado. Bem-vindo de volta!'); location.href = volta;
    }).catch(() => { bt.disabled = false; erroCampo('senha', 'Sem conexão. Confere a internet e tenta de novo.'); });
    }
  };
  $('#fCriar').onsubmit = (ev) => {
    ev.preventDefault(); limpaErros();
    const n = $('#nome').value.trim(), e = $('#cemail').value.trim().toLowerCase(), s = $('#csenha').value;
    let ok = true;
    if (!n) { erroCampo('nome', 'Preencha o seu nome'); ok = false; }
    if (!e) { erroCampo('cemail', 'Preencha o e-mail'); ok = false; } else if (!emailOk(e)) { erroCampo('cemail', 'E-mail inválido'); ok = false; } else if (contas()[e]) { erroCampo('cemail', 'Já existe uma conta com esse e-mail'); ok = false; }
    if (s.length < 6) { erroCampo('csenha', 'A senha precisa ter pelo menos 6 caracteres'); ok = false; }
    if (!ok) return;
    let chave = '';
    const cria = (token) => { guardaConta(e, { nome: n, ...(chave ? { chave } : { senha: s }), criadaEm: agora(), ...(token ? { token, nuvem: 'ok' } : {}) }); LS.set('fd:sessao', e); LS.set('fd:dados:' + e, semente()); recado('Conta criada. Bem-vindo ao FlowDesk!'); location.href = volta; };
    if (!NUVEM || SO_LOCAL.includes(e)) return cria();
    const bt = $('[data-test=cadastro-criar]'); bt.disabled = true;
    chaveDe(e, s).then((k) => { chave = k; return nuvemPede('/conta/criar', { email: e, chave }); }).then((r) => {
      bt.disabled = false;
      if (r.status === 409) return erroCampo('cemail', 'Já existe uma conta com esse e-mail');
      cria(r.ok ? r.j.token : null);  // sem nuvem agora: cria aqui e liga depois
    }).catch(() => cria(null));
  };
};

const DICA_MISSAO = {
  ep03: 'Termina o plano do FD-101: cada regra do card precisa de pelo menos um cenário.',
  ep06: 'Agora passa os cenários pro Gherkin. Dado, Quando, Então, e um Quando por cenário.',
  ep08: 'Hora de executar o plano. Cenário que falhar vira bug, com passos e evidência.',
  ep10: 'A Gabriela corrigiu os bugs. Refaça os passos de cada um, na Sprint 15, e feche com o print.',
  ep12: 'Abra a rodada 2 só com o que a correção encosta, e execute com evidência.',
  ep14: 'Sprint 16 no ar: reteste o bug de regressão, rode a rodada 3 e deixe a suíte em dia.',
  ep16: 'A padaria diz que às vezes o chamado sai em dobro. Ache a condição com a aba Network e reporte.',
  ep18: 'A busca falha com acento e com emoji. Descubra se cada bug está na tela ou no servidor.',
  ep20: 'Um rascunho aparece pra quem não escreveu. Ache onde ele mora e prove com outra conta.',
};
// pedido de avaliação: aparece 1 vez depois do Desafio 1 (virou júnior) e, se a pessoa disse "agora não", mais 1 vez depois do Desafio 2.
// Pede uma avaliação sincera, sem oferecer nada em troca (regra da Udemy). Fica fora do Cypress e de navegador automatizado.
const AVALIA_URL = 'https://www.udemy.com/course/vida-de-qa/learn/';
function cardAvalia(d) {
  if (window.Cypress || navigator.webdriver) return '';
  const cq = d.conquistas || [], st = LS.get('fd:avaliar:' + sessao(), '');
  if (!((st === '' && cq.includes('d1')) || (st === 'depois' && cq.includes('d2')))) return '';
  return `<section class="avalia" data-test="pedido-avaliacao"><img src="img/av_vinicius.png" alt="Vinícius">
    <div class="av-tx"><div class="av-k">VINÍCIUS · SEU MENTOR</div><h3>${cq.includes('d2') ? 'Pleno! Tá curtindo o Vida de QA?' : 'Efetivado! Tá curtindo o Vida de QA?'}</h3>
      <p>Se puder, deixa uma avaliação sincera lá na Udemy. É ela que faz o curso chegar em mais gente que quer entrar em QA. A opção de avaliar fica no topo da página do curso, na estrela.</p></div>
    <div class="av-b"><a class="btn" href="${AVALIA_URL}" target="_blank" rel="noopener" data-test="avaliar-udemy">Avaliar na Udemy</a><button class="btn sec" type="button" data-test="avaliar-depois">Agora não</button></div></section>`;
}
function ligaAvalia(d) {
  const el = $('.avalia'); if (!el) return;
  const k = 'fd:avaliar:' + sessao(), fecha = (v) => { LS.set(k, v); el.classList.add('sai'); setTimeout(() => el.remove(), 260); };
  $('[data-test=avaliar-udemy]', el).onclick = () => fecha('feito');
  $('[data-test=avaliar-depois]', el).onclick = () => fecha((d.conquistas || []).includes('d2') ? 'nunca' : 'depois');
}
PAGINAS.dashboard = () => {
  if (_c('lista') && bugsDe(dados()).some((b) => b.coluna === 'concluido')) _pv('lista');  // caça: o painel esquece os bugs já concluídos
  const d = dados(), c = contas()[sessao()];
  const h = new Date().getHours(), oi = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const cvez = cardDaVez(d), meus = d.cards.filter((x) => x.resp === 'voce' && x.coluna !== 'concluido' && (x.tipo === 'bug' || x.id === cvez));  // história só a da vez; bug seu ainda aberto
  const m = missaoAtual(), pr = m ? progresso(m, d) : [], xp = xpDe(d), jr = xp >= XP_JUNIOR;
  const falta = (jr ? XP_PLENO : XP_JUNIOR) - xp;
  const msg = m ? `Faltam ${falta} XP pra ${jr ? 'pleno' : 'júnior'}. ${DICA_MISSAO[m.id] || ''}` : (ondeEsta(d).aberta ? `${textoOnde(d)}. A missão aparece quando a aula pedir.` : `Mandou bem. Próximo passo: assistir o ${proximaAula(d)}.`);
  const okSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
  const hero = m ? `<a class="hero" href="${m.link}" data-test="missao-hero"><div class="hk"><span>${m.id === 'd1' ? 'DESAFIO DE EFETIVAÇÃO' : rotuloMissao(m, progresso(m).filter(Boolean).length)}</span>${m.semXp ? `<i>${m.id === 'd2' ? 'promoção' : 'primeira conquista'}</i>` : `<i>+${m.itens.length * XP_ITEM + XP_CONQ} XP</i>`}</div>${(() => { const o = ondeEsta(d); return o.aberta && o.n > numAula(m.aula) ? `<div class="hero-atras" data-test="missao-atras">Você já está no ${nomeAula(o.n)}. Essa missão do ${m.id === 'd1' ? 'Desafio 1' : m.aula} ficou pra trás.</div>` : ''; })()}<div class="ht">${m.titulo}</div>
      <div class="hl">${m.itens.map(([t], i) => `<div class="pit ${pr[i] ? 'on' : ''}"><b>${pr[i] ? okSvg : i + 1}</b>${t}</div>`).join('')}</div><div class="hb"><span class="btn ouro">Continuar a missão ${ico('seta')}</span><span class="hn">${pr.filter(Boolean).length} de ${pr.length} feitos</span></div>
      <svg class="hero-alvo" viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="90" stroke-dasharray="4 10"/><circle cx="110" cy="110" r="55"/><circle cx="110" cy="110" r="18" class="f"/></svg></a>`
    : (() => { const rel = [...(d.chat.releases || [])].pop(), o = ondeEsta(d), prox = MISSOES.find((x) => numAula(x.aula) > o.n);
      return `<div class="hero feita" data-test="missao-hero"><div class="hk"><span>${o.aberta ? 'ONDE VOCÊ ESTÁ' : 'PRÓXIMO PASSO'}</span></div><div class="ht">${o.aberta ? `Você está no ${nomeAula(o.n)}` : `Assista o ${nomeAula(o.n)} do curso`}</div><p class="dica">${o.aberta ? 'Aula teórica: assiste na Udemy.' : 'Você fez todas as missões até aqui.'} ${prox ? `A próxima prática é no ${prox.aula}, e a missão aparece aqui.` : 'A próxima missão aparece aqui quando a aula pedir.'}</p>
        ${rel ? `<div class="hero-novo"><b>O que mudou no FlowDesk</b><span>${esc(rel.tx)}</span></div>` : ''}<div class="hb"><a class="btn sec" href="missoes.html">Ver minhas missões</a><a class="btn sec" href="chat.html">Abrir o FlowChat</a></div></div>`; })();
  const ultGabi = [...d.chat['time-produto']].reverse().find((x) => x.de === 'gabriela');
  const linhaTime = { rafael: 'Dúvida de regra é com ele', gabriela: ultGabi ? `“${ultGabi.tx.replace(/\s*\p{Extended_Pictographic}/gu, '')}”` : 'Desenvolve o FD-101', lucas: 'Daily às 9h15', beatriz: 'Review na sexta, 16h', vinicius: 'Seu mentor, pode perguntar' };
  const pc = placarCache(), bugs = pc ? pc.bugs : [1, 2, 3].map((n) => ({ n, ganhador: null }));
  const mesNome = new Date().toLocaleDateString('pt-BR', { month: 'long' }).toUpperCase();
  casca('dashboard', `<section class="saud"><div><div class="dia" data-test="data-hoje">${hoje.charAt(0).toUpperCase() + hoje.slice(1)}</div><h1 data-test="titulo-pagina">${oi}, ${esc(c.nome.split(' ')[0]).replace(/&lt;(\/?)(b|i|u|s|em|strong)&gt;/gi, '<$1$2>')}.</h1></div>
      ${fala('vinicius', 'VINÍCIUS · SEU MENTOR', msg)}</section>
    ${BEST ? '<a class="cac-ban" id="cacChip" href="#vdLe" data-test="ir-cacada" hidden></a>' : ''}
    ${cardAvalia(d)}
    <div class="grade">
      <div class="g2">${hero}</div>
      <section class="painel"><div class="ph"><h3>Seu time</h3><a href="chat.html">FlowChat</a></div><div class="time" data-test="time">${TIME.filter(([p]) => p !== 'vinicius').map(([p]) => `<a class="pes" href="chat.html"><img src="img/av_${p}.png" alt=""><div><b>${PESSOAS[p].nome} <i>${PESSOAS[p].papel.toUpperCase()}</i></b><span>${esc(linhaTime[p])}</span></div></a>`).join('')}</div></section>
      <div class="g3"><section class="painel"><div class="ph"><h3>Sua semana</h3></div><div class="nums"><div><b>${(d.planos['FD-101'] || []).length}</b><span>cenários escritos</span></div><div><b class="r">${_c('lista') ? bugsDe(d).filter((b) => b.coluna !== 'concluido').length : bugsDe(d).length}</b><span>bugs achados</span></div><div><b class="o">${(d.conquistas || []).length}</b><span>conquistas</span></div></div></section>
      <section class="painel"><div class="ph"><h3>Com você agora</h3></div>${meus.length ? meus.map(cardFace).join('') : '<p class="dica">Nenhum card com você agora. A próxima tarefa chega com a próxima aula.</p>'}</section>
      ${BEST ? (!bsBossLib(d) ? '' : bsBestLib(d) ? `<a class="painel bs-mini" href="bestiario.html" data-test="bestiario-resumo"><div class="bs-mk">BESTIÁRIO DE BUGS</div><h3>${bsCapturados()} de ${BS_TOTAL} criaturas</h3><p>Viu um bug? Aperte a câmera com ele na tela. A foto vira a prova.</p><div class="bs-mbar"><i style="width:${100 * bsCapturados() / BS_TOTAL}%"></i></div></a>`
        : `<a class="painel bs-mini bs-mini-b" href="bestiario.html#chefoes" data-test="bestiario-resumo"><div class="bs-mk">BOSSTIÁRIO</div><h3>${bsChefoes()} de ${BS_CHEFOES.length} chefões</h3><p>Achou o bug do desafio? Aperte a câmera com ele na tela. O chefão é seu.</p><div class="bs-mbar"><i style="width:${100 * bsChefoes() / BS_CHEFOES.length}%"></i></div></a>`)
        : `<a class="painel caca-mini" href="caca.html" data-test="caca-resumo"><div class="ck">CAÇA AOS BUGS · ${mesNome}</div><h3>3 bugs escondidos</h3><p>Os 3 primeiros a achar ganham o Vida de QA 2.</p><div class="cs">${bugs.map((b) => b.ganhador ? `<span class="on">#${b.n} ${esc(b.ganhador)}</span>` : `<span>#${b.n} livre</span>`).join('')}</div></a>`}</div>
    </div>
    <section class="vivo-d" id="vivoD" aria-labelledby="vivoDT" data-test="ao-vivo"><div class="vd-cab"><span class="vd-ao"><i class="vd-dot" aria-hidden="true"></i>Ao vivo no FlowDesk</span><h3 id="vivoDT">O que os outros alunos estão conquistando</h3></div>
      ${BEST ? '<article class="cac" id="vdLe" data-test="ao-vivo-lendarios"><div class="cac-l"><p class="vd-v">Carregando a caçada…</p></div></article>' : ''}
      <div class="vd-g"><article class="vd-c" data-test="ao-vivo-efetivacoes"><h4>Efetivações</h4><div id="vdEf"><p class="vd-v">Carregando…</p></div><a class="vd-link" href="efetivacao.html">${ico('efetivacao')}Ver o cartão de efetivação</a></article>
        <article class="vd-c" data-test="ao-vivo-bugs"><h4>Bugs de verdade achados por alunos<span class="vd-ch bg" id="vdBrN"></span></h4><div id="vdBr"><p class="vd-v">Carregando…</p></div><a class="vd-link" href="bugs-reais.html">${ico('bugreal')}Achou um bug? Avise o professor</a></article></div></section>`);
  ligaAvalia(d);
  aoVivoDashboard(d);
};
// o painel "Ao vivo" do Início: efetivações (sem nome), bugs de verdade confirmados (nome só de quem escolheu) e lendários e míticos (só números)
// lista em páginas de 3 com bolinhas: ‹ ● ○ ○ › (só aparece quando passa de uma página)
function paginas(itens, cls, rot, extra = '') {
  const P = []; for (let i = 0; i < itens.length; i += 3) P.push(itens.slice(i, i + 3));
  const lis = P.map((p, i) => `<ul class="${cls}" data-pg="${i}"${extra}${i ? ' hidden' : ''}>${p.join('')}</ul>`).join('');
  if (P.length < 2) return lis;
  return `<div class="vd-pgs">${lis}</div><div class="vd-nav" role="group" aria-label="${rot}"><button type="button" class="vd-ar" data-ir="-1" aria-label="Anteriores" disabled>${SVG('<path d="m15 6-6 6 6 6"/>')}</button>`
    + P.map((_, i) => `<button type="button" class="vd-dt${i ? '' : ' on'}" data-ir-p="${i}" aria-label="Página ${i + 1} de ${P.length}"${i ? '' : ' aria-current="true"'}></button>`).join('')
    + `<button type="button" class="vd-ar" data-ir="1" aria-label="Próximos">${SVG('<path d="m9 6 6 6-6 6"/>')}</button></div>`;
}
function ligaPaginas(box) {
  const pgs = [...box.querySelectorAll('[data-pg]')], nav = box.querySelector('.vd-nav'); if (!nav || pgs.length < 2) return;
  const area = box.querySelector('.vd-pgs'); area.style.minHeight = pgs[0].offsetHeight + 'px';  // a página com menos itens não encolhe o cartão
  let at = 0;
  const vai = (n) => {
    at = Math.max(0, Math.min(pgs.length - 1, n));
    pgs.forEach((u, i) => { u.hidden = i !== at; });
    nav.querySelectorAll('.vd-dt').forEach((b, i) => { b.classList.toggle('on', i === at); if (i === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    nav.querySelector('[data-ir="-1"]').disabled = at === 0; nav.querySelector('[data-ir="1"]').disabled = at === pgs.length - 1;
  };
  nav.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.irP != null) vai(+b.dataset.irP); else vai(at + +b.dataset.ir); });
}
async function aoVivoDashboard(d) {
  const pega = async (k, u) => { try { const c = JSON.parse(sessionStorage.getItem('fd:av:' + k) || 'null'); if (c && Date.now() - c.t < 120000) return c.v; } catch (e) { /* sem cache */ }
    try { const r = await fetch(u); const v = r.ok ? await r.json() : null; try { sessionStorage.setItem('fd:av:' + k, JSON.stringify({ t: Date.now(), v })); } catch (e) { /* cheio */ } return v; } catch (e) { return null; } };
  const ef = await pega('ef', 'https://flowdesk-visitas.tsvini111.workers.dev/efetivacoes');
  const el = $('#vdEf'); if (!el) return;
  const ult = (ef && Array.isArray(ef.ultimas)) ? ef.ultimas : [], nm = (ef && ef.no_mes) || {}, mes = MESES_N[parseInt(String((ef && ef.mes) || '').slice(5, 7), 10) - 1];
  // cada efetivação vira um crachazinho (sem nome); os bugs ficam numa lista enxuta, com o total no cabeçalho
  const AV = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="4"/><path d="M4.5 20.5c1.2-3.8 4.2-5.7 7.5-5.7s6.3 1.9 7.5 5.7"/></svg>';
  const tot = (nm.junior || 0) + (nm.pleno || 0);
  const frase = [nm.junior && `${nm.junior === 1 ? 'virou' : 'viraram'} QA júnior`, nm.pleno && `${nm.junior ? nm.pleno + ' ' : ''}${nm.pleno === 1 ? 'virou' : 'viraram'} QA pleno`].filter(Boolean).join(' e ');
  el.innerHTML = ult.length ? `<div class="vd-ef"><div class="vd-efl">${paginas(ult.slice(0, 15).map((x) => `<li class="vd-cz ${x.nivel === 'pleno' ? 'pl' : ''}"><span class="vd-cz-hd"></span><span class="vd-cz-av">${AV}</span><b><i>QA </i>${x.nivel === 'pleno' ? 'pleno' : 'júnior'}</b><small>${relativo(x.quando)}</small></li>`), 'vd-czs', 'Mais efetivações', ` style="--n:${Math.min(3, ult.length)}"`)}</div>
      <div class="vd-ef-tx">${tot ? `<div class="vd-ef-n"><b>${nm.junior || nm.pleno}</b><span>${frase}${mes ? ' em ' + mes : ''}</span></div>` : ''}<p>A efetivação pra júnior é o Desafio 1, e a promoção pra pleno é o Desafio 2.</p></div></div>`
    : `<p class="vd-v">Ninguém se efetivou nos últimos 30 dias. A efetivação pra júnior é o Desafio 1, e a promoção pra pleno é o Desafio 2.</p>`;
  ligaPaginas(el);
  const mu = await pega('br', 'https://flowdesk-caca-bugs.tsvini111.workers.dev/mural'), eb = $('#vdBr');
  const bugs = (mu && Array.isArray(mu.bugs)) ? mu.bugs : [];
  if ($('#vdBrN')) $('#vdBrN').textContent = bugs.length ? `${bugs.length} ${bugs.length === 1 ? 'confirmado' : 'confirmados'}` : '';
  eb.innerHTML = bugs.length ? paginas(bugs.slice(0, 15).map((b) => `<li><b>${esc(b.titulo)}</b><small>achado por <strong>${b.nome ? esc(b.nome) : 'ID #' + esc(b.id || '')}</strong> · ${new Date(b.quando).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</small></li>`), 'vd-b', 'Mais bugs')
    : '<p class="vd-v">Nenhum bug confirmado ainda. O primeiro pode ser o seu.</p>';
  ligaPaginas(eb);
  const le = $('#vdLe'); if (!le) return;
  const v = await pega('le', NUVEM_URL + '/vitrine');
  if (!v || typeof v.lendSoltos !== 'number') { le.innerHTML = '<div class="cac-l"><p class="vd-v">Não deu pra carregar a caçada agora.</p></div>'; return; }
  le.innerHTML = cacadaHTML(v, await lendDoMes(), d);
  const ch = $('#cacChip');
  if (ch) {
    // o aviso do topo: os lendários do mês (só "?"), o mítico e quanto falta, e leva até a caçada
    const mesC = MESES_N[parseInt(String(v.mes).slice(5, 7), 10) - 1] || '', ts = [...le.querySelectorAll('.cac-s')], so = ts.filter((x) => x.classList.contains('solto')).length;
    const sp = new Date(Date.now() - 3 * 3600e3), falta = Date.UTC(sp.getUTCFullYear(), sp.getUTCMonth() + 1, 1) + 3 * 3600e3 - Date.now();
    const dd = Math.floor(falta / 864e5), hh = Math.floor(falta / 36e5), [n, u] = dd >= 2 ? [dd, 'dias'] : hh >= 1 ? [hh, hh === 1 ? 'hora' : 'horas'] : ['<1', 'hora'];
    ch.innerHTML = `<span class="cb-ts" aria-hidden="true">${ts.map((x) => `<i class="cb-t${x.classList.contains('solto') ? ' on' : ''}">?</i>`).join('')}<i class="cb-t cb-mit"><svg viewBox="0 0 24 24">${ICONE.hall}</svg></i></span>
      <span class="cb-tx"><small>Caçada de ${mesC}</small><b>${!ts.length ? 'Os lendários estão chegando' : so ? `${so} ${so === 1 ? 'lendário solto' : 'lendários soltos'} no FlowDesk` : `Todos os lendários de ${mesC} foram pegos`}</b>
        <span>${so ? 'O primeiro a pegar cada um ganha o Vida de QA 2.' : 'Os próximos chegam no dia 1.'} ${v.miticos ? `O mítico já tem ${v.miticos} no hall.` : 'O mítico ainda não foi pego por ninguém.'}</span></span>
      <span class="cb-fim">${ts.length ? `<span class="cb-tempo"><b>${n}</b><span>${u}<br>${so ? 'pra acabar' : 'pros novos'}</span></span>` : ''}<span class="cb-bt">Ver a caçada<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span></span>`;
    ch.setAttribute('aria-label', `Caçada de ${mesC}: ver os lendários e o mítico`);
    ch.hidden = false;
    ch.onclick = (e) => { e.preventDefault(); le.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); };
  }

}
// o detalhe de cada lendário do mês (quem pegou primeiro, quantos caçadores, qual voltou): só pra quem tem conta na nuvem
async function lendDoMes() {
  let t = null; try { t = contaNuvem().token || null; } catch (e) { t = null; }
  if (!t || !NUVEM) return null;
  try { const c = JSON.parse(sessionStorage.getItem('fd:av:ld') || 'null'); if (c && Date.now() - c.t < 120000) return c.v; } catch (e) { /* sem cache */ }
  try {
    const r = await nuvemPede('/lend/mes', { t, raros: [] }), v = r && r.j && Array.isArray(r.j.lend) ? r.j : null;
    try { sessionStorage.setItem('fd:av:ld', JSON.stringify({ t: Date.now(), v })); } catch (e) { /* cheio */ }
    return v;
  } catch (e) { return null; }
}
// a caçada do mês no Início: os lendários (sem revelar nenhum) e o mítico, com o tempo até a troca do mês
function cacadaHTML(v, ld, d) {
  const mesL = MESES_N[parseInt(String(v.mes).slice(5, 7), 10) - 1] || 'este mês';
  const L = ld && ld.mes === v.mes ? ld.lend : null, total = L ? L.length : v.lendTotal;
  const S = L ? L.map((x) => ({ meu: x.cap || null, pego: !!x.cap || x.cacadores > 0, n: x.cacadores, prim: x.primeiro, volta: x.volta }))
    : Array.from({ length: total }, (_, i) => ({ pego: i < total - v.lendSoltos }));
  const soltos = S.filter((x) => !x.pego).length;
  const tit = !total ? `Os lendários de ${mesL} ainda não chegaram` : soltos === total ? `${total} lendários soltos no FlowDesk` : soltos ? `${soltos} de ${total} lendários ainda soltos` : `Todos os lendários de ${mesL} foram pegos`;
  // troca à meia-noite do dia 1 (horário de Brasília)
  const sp = new Date(Date.now() - 3 * 3600e3), falta = Date.UTC(sp.getUTCFullYear(), sp.getUTCMonth() + 1, 1) + 3 * 3600e3 - Date.now();
  const dias = Math.floor(falta / 864e5), horas = Math.floor(falta / 36e5);
  const tempo = dias >= 2 ? `${dias} dias` : horas >= 2 ? `${horas} horas` : 'menos de 2 horas';
  const slot = (x) => `<li class="cac-s ${x.meu ? 'meu' : x.pego ? 'pego' : 'solto'}"><div class="cac-sq">${x.meu ? `<img src="${esc(x.meu.arte)}" alt="${esc(x.meu.nome)}">` : '<span aria-hidden="true">?</span>'}${x.volta ? '<em class="cac-volta">voltou</em>' : ''}</div>`
    + `<b>${x.meu ? esc(x.meu.nome) : x.pego ? 'Pego' : 'Solto'}</b><small>${x.meu ? 'você pegou' : x.pego ? (x.prim ? `1º: ${esc(x.prim)}` : 'alguém já pegou') : 'ninguém pegou'}</small></li>`;
  // todos pegos: no lugar do como pegar, a próxima caçada (e quem pegou primeiro, pra quem tem conta na nuvem)
  const prox = MESES_N[(parseInt(String(v.mes).slice(5, 7), 10) || 0) % 12], prims = L ? [...new Set(L.map((x) => x.primeiro).filter((n) => n && n !== 'Caçador sem nome'))] : [];
  const proxima = `<div class="cac-como cac-prox"><span class="cac-ct">Próxima caçada</span><p>Os lendários de ${prox} chegam em <b>${tempo}</b>.</p><p>São 3 novos, e pode voltar um que ninguém pegou nos meses anteriores.</p>`
    + (prims.length ? `<p class="cac-prims">Pegaram primeiro em ${mesL}: ${prims.map((n) => `<b>${esc(n)}</b>`).join(', ')}</p>` : '') + '</div>';
  const libera = bsBestLib(d);
  return `<div class="cac-l"><span class="cac-k">${ico('trofeu')}Caçada de ${mesL}</span><h4>${tit}</h4>
      <p>${soltos ? 'O primeiro a pegar cada um ganha o Vida de QA 2 de graça.' : 'Quem pegou cada um primeiro ganhou o Vida de QA 2.'}</p>
      ${total ? `<div class="cac-corpo"><ul class="cac-ss" aria-label="Lendários de ${mesL}">${S.map(slot).join('')}</ul>
        ${soltos ? `<div class="cac-como"><span class="cac-ct">Como pegar um lendário</span><ol><li>Pegue os raros no bestiário. Cada raro vira uma pista.</li><li>Use a pista num lendário e decifre a charada.</li><li>Deixe a tela do jeito que a charada pede e aperte a câmera.</li></ol></div>` : proxima}</div>` : ''}
      <div class="cac-pe">${libera ? `<a class="cac-bt" href="bestiario.html" data-test="ir-cacar">Ir caçar</a>` : `<span class="cac-tr">${ico('cadeado')}O bestiário abre no EP22</span>`}
        ${soltos ? `<span class="cac-tempo" title="Quem ninguém pegar pode voltar num mês que vem">Vão embora em ${tempo}</span>` : ''}</div></div>
    <div class="cac-m"><div class="cac-mh"><div class="cac-emb" aria-hidden="true"><i><svg viewBox="0 0 24 24"><defs><linearGradient id="cacIri" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0abfc"/><stop offset=".5" stop-color="#a5f3fc"/><stop offset="1" stop-color="#fcd34d"/></linearGradient></defs>${ICONE.hall}</svg></i></div>
      <div><span class="cac-mk">O mítico</span><div class="cac-mn"><b>${v.miticos}</b><span>${v.miticos === 1 ? 'caçador' : 'caçadores'} no hall dos míticos</span></div></div></div>
      <p>${v.miticos ? 'Quem pega o mítico entra no hall pra sempre.' : 'Ninguém pegou o mítico ainda.'} Completar todos os comuns e raros do bestiário só acorda ele. Depois ainda tem as pistas e a foto certa.</p>
      <a class="vd-link" href="hall.html">${ico('hall')}Ver o hall dos míticos</a></div>`;
}

const COR_CLIENTE = ['#3b2410|#fdba74', '#0f2e1e|#86efac', '#0f1a2e|#93c5fd', '#2e1430|#f0abfc', '#0f2a2e|#5eead4', '#2a2a10|#fde047', '#2e1018|#fda4af'];
const corCliente = (n) => { let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 997; return COR_CLIENTE[h % COR_CLIENTE.length].split('|'); };
const COR_ST = { 'Aberto': M8 ? '#ef4444' : '#a78bfa', 'Em andamento': '#f59e0b', 'Resolvido': '#22c55e', 'Fechado': '#6b6e86' };
function relativo(iso) {
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 1) return 'agora'; if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60); if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24); return d === 1 ? 'ontem' : `há ${d} dias`;
}
PAGINAS.chamados = () => {
  // FD-118 (Desafio 1): filtros de cliente e período, e o botão de limpar
  const temFiltros = dados().cards.some((c) => c.id === 'FD-118') || (dados().conquistas || []).includes('d1');
  let fantasma = '';  // Sprint 16: o "Limpar filtros" apaga o campo de busca, mas a busca antiga continua valendo
  const extraOk = (x, f) => {
    const cli = $('#fCli') ? $('#fCli').value : '', per = $('#fPer') ? +$('#fPer').value || 0 : 0;
    if (cli && !(BUG_D1() && f) && x.cliente !== cli) return false;  // Sprint 16: com status escolhido, o cliente é ignorado
    if (per) { const h0 = new Date(); h0.setHours(0, 0, 0, 0); const ini = new Date(h0); ini.setDate(ini.getDate() - (per - 1)); const t = new Date(x.criadoEm);
      if (t < ini) return false; if ((BUG_D1() || BUG.periodo) && t >= h0) return false; }  // Sprint 16: o "até hoje" deixa hoje de fora
    return true;
  };
  // Módulo 6: com ?servidor=http://localhost:3000 a lista vem do servidor do curso (npm run api)
  const SERV = qs.get('servidor');
  // Módulo 8: ?massa=2000 junta milhares de chamados do Mercado Bom Preço (só nesta aba), pra medir a lista
  const MASSA = Math.min(5000, +qs.get('massa') || 0);
  const gerados = Array.from({ length: MASSA }, (_, i) => ({ id: 5000 + i, titulo: ['Etiqueta da balança saiu errada', 'Leitor de código de barras parou', 'Nota fiscal não sai', 'Promoção não aplicou no caixa', 'Estoque com número negativo'][i % 5] + ` (${i + 1})`,
    cliente: 'Mercado Bom Preço', status: ['Aberto', 'Em andamento', 'Resolvido', 'Fechado'][i % 4], criadoEm: new Date(Date.now() - (i % 60) * 86400000 - (i % 24) * 3600000).toISOString(), criadoPor: 'Cliente' }));
  let fonte = SERV ? [] : [...dados().chamados, ...gerados], mostrar = 20;
  const todos = dados().chamados, base = SERV ? todos : fonte, n = (st) => base.filter((x) => !st || x.status === st).length;
  const meus = todos.filter((x) => x.criadoPor === 'Você');
  const dica = meus.length
    ? `Você já criou ${meus.length === 1 ? 'um chamado' : meus.length + ' chamados'} aqui. Abre o seu e confere: título, descrição, anexo e status ficaram do jeito que o card pede?`
    : 'Olha o #1008: título “ajuda” e descrição só com um ponto. Ninguém do suporte sabe o que fazer com isso. É esse problema que o FD-101 resolve, e é a tela de Novo chamado que você vai testar.';
  casca('chamados', `<div class="ch-topo"><div><h2 data-test="titulo-pagina">Chamados</h2><div class="sub">Pedidos de ajuda dos clientes do FlowDesk. É aqui que o suporte trabalha todo dia.</div></div>
      <a class="btn" href="novo-chamado.html" data-test="novo-chamado">+ Novo chamado</a></div>
    ${d1Aberto() ? `<a class="testa-aqui" href="card.html?id=FD-118"><span class="ta-ic">${ico('card')}</span><div><b>Desafio 1: você está testando os filtros desta lista</b><span>Card FD-118 · Filtros da lista de chamados. Cliente, status, período e limpar.</span></div><i>Ver o card ${ico('seta')}</i></a>`
      : COVIL1() ? `<a class="testa-aqui" href="bestiario.html#chefoes" data-test="covil-aviso"><span class="ta-ic">${ico('bugreal')}</span><div><b>Você voltou ao covil do Desafio 1</b><span>Aqui a lista ainda está com os bugs da Sprint 16. Ache o bug e aperte a câmera com ele na tela.</span></div><i>Sair do covil ${ico('seta')}</i></a>`
      : `<a class="testa-aqui" href="card.html?id=FD-101"><span class="ta-ic">${ico('card')}</span><div><b>Você está testando a tela de Novo chamado</b><span>Card FD-101 · Criar chamado. Cada chamado que você cria aparece nesta lista.</span></div><i>Ver o card ${ico('seta')}</i></a>`}
    <div class="ch-filtros"><label class="busca">${SVG('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>')}<input id="busca" type="search" placeholder="Buscar pelo título" data-test="busca-chamado" aria-label="Buscar pelo título"></label>
      <div class="chips" role="group" aria-label="Filtrar por status"><button type="button" class="chip on" data-st="">Todos <b>${n('')}</b></button>${STATUS.map((st) => `<button type="button" class="chip" data-st="${st}"><i style="background:${COR_ST[st]}"></i>${st} <b>${n(st)}</b></button>`).join('')}</div>
      <select class="exec-sel" id="filtro" data-test="filtro-status" aria-hidden="true" tabindex="-1"><option value="">Todos os status</option>${STATUS.map((st) => `<option>${st}</option>`).join('')}</select>
      ${temFiltros ? `<div class="ch-f2"><select class="in" id="fCli" data-test="filtro-cliente" aria-label="Filtrar por cliente"><option value="">Todos os clientes</option>${CLIENTES.map((c) => `<option>${esc(c.nome)}</option>`).join('')}</select>
        <select class="in" id="fPer" data-test="filtro-periodo" aria-label="Filtrar por período"><option value="">Qualquer data</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option></select>
        <button type="button" class="btn sec peq" id="fLimpa" data-test="limpar-filtros">Limpar filtros</button></div>` : ''}</div>
    <div class="ch-lista"><table class="tabela ch-tab"><thead><tr><th>Nº</th><th>Título</th><th>Cliente</th><th>Status</th><th>Criado</th></tr></thead><tbody id="linhas"></tbody></table></div>
    ${d1Aberto() || COVIL1() ? '' : `<div class="ch-dica">${fala('vinicius', 'DICA DO VINÍCIUS', dica)}</div>`}`);
  const pinta = () => {
    const b = $('#busca').value.trim().toLowerCase(), f = $('#filtro').value;
    $$('.chips .chip').forEach((c) => c.classList.toggle('on', c.dataset.st === f));
    if (b) fantasma = '';
    const bb = b || fantasma;
    const l = [...fonte].sort((a, c) => c.id - a.id).filter((x) => (!f || x.status === f) && x.titulo.toLowerCase().includes(bb) && extraOk(x, f));
    // a lista mostra 20 por vez; com regressao=lista-lenta ela desenha tudo de uma vez e formata cada linha do jeito caro
    const lenta = REGR.has('lista-lenta'), vis = lenta ? l : l.slice(0, mostrar); window.__fdLista = { total: l.length, vis: vis.length };
    const caro = () => { const t0 = performance.now(); while (performance.now() - t0 < 2.35); };
    $('#linhas').innerHTML = vis.length ? vis.map((x) => { if (lenta) caro(); const [bg, cor] = corCliente(x.cliente);
      const chip = x.criadoPor === 'Você' ? '<span class="por-voce">criado por você</span>' : x.id === 1008 ? '<span class="exemplo">o problema do FD-101</span>' : '';
      return `<tr data-test="linha-chamado" data-href="chamado.html?id=${x.id}"><td class="num">#${x.id}</td><td><div class="tt"><a href="chamado.html?id=${x.id}" data-test="link-chamado">${esc(x.titulo) || '<i style="color:#5b5f78">(sem título)</i>'}</a>${chip}</div></td>
        <td><span class="cli"><span class="cli-i" style="background:${bg};color:${cor}">${esc(iniciais(x.cliente))}</span>${esc(x.cliente)}</span></td>
        <td><span class="stp" data-test="status" style="--c:${COR_ST[x.status] || '#a78bfa'}"><i></i><span class="stx">${x.status}</span></span></td><td class="quando" title="${dataBR(x.criadoEm)}">${relativo(x.criadoEm)}</td></tr>`; }).join('')
      + (l.length - vis.length > 1 ? `<tr><td colspan="5" class="mais"><button type="button" class="btn sec peq" id="maisCh" data-test="mostrar-mais">Mostrar mais 20 · ${(l.length - vis.length).toLocaleString('pt-BR')} restantes</button></td></tr>` : '')
      : '<tr><td colspan="5" class="vazio" data-test="lista-vazia">Nenhum chamado encontrado</td></tr>';
    $$('#linhas tr[data-href]').forEach((tr) => { tr.onclick = (ev) => { if (!ev.target.closest('a')) location.href = tr.dataset.href; }; });
    if ($('#maisCh')) $('#maisCh').onclick = () => { mostrar += 20; pinta(); };
    // e depois de desenhar, ainda recalcula o "há 2 dias" de todas as 2 mil linhas de uma vez, travando a tela mais um pouco
    if (lenta && vis.length > 200) setTimeout(() => { const t0 = performance.now(); while (performance.now() - t0 < 0.33 * vis.length); }, 0);
  };
  if (REGR.has('cor')) document.body.classList.add('so-cor');
  $$('.chips .chip').forEach((c) => { c.onclick = () => { $('#filtro').value = c.dataset.st; pinta(); }; });
  if (SERV) fetch(SERV.replace(/\/$/, '') + '/api/chamados').then((r) => r.json()).then((l) => {
    fonte = (Array.isArray(l) ? l : []).map((x) => ({ id: x.id, titulo: x.titulo || '', cliente: x.cliente || x.nomeCliente || '', status: x.status || 'Aberto', criadoEm: x.criadoEm, criadoPor: 'Cliente' }));
    pinta();
  }).catch(() => { $('#linhas').innerHTML = '<tr><td colspan="5" class="vazio" data-test="lista-vazia">O servidor não respondeu. Ele está ligado? (npm run api)</td></tr>'; });
  if (temFiltros) {
    $('#fCli').onchange = () => pinta(); $('#fPer').onchange = () => pinta();
    $('#fLimpa').onclick = () => { if (BUG_D1()) fantasma = $('#busca').value.trim().toLowerCase(); $('#busca').value = ''; $('#filtro').value = ''; $('#fCli').value = ''; $('#fPer').value = ''; pinta(); };
  }
  if (usaApi()) {
    let pedido = 0, tm = null;
    const desenha = (l) => { const f = $('#filtro').value; const filtra = l.filter((x) => (!f || x.status === f) && extraOk(dados().chamados.find((y) => y.id === x.id) || x, f)); const ids = new Set(filtra.map((x) => x.id)); const todos2 = dados().chamados.filter((x) => ids.has(x.id)).sort((a, c) => c.id - a.id);
      $('#linhas').innerHTML = todos2.length ? todos2.map((x) => { const [bg, cor] = corCliente(x.cliente);
        return `<tr data-test="linha-chamado" data-href="chamado.html?id=${x.id}"><td class="num">#${x.id}</td><td><div class="tt"><a href="chamado.html?id=${x.id}" data-test="link-chamado">${esc(x.titulo) || '<i style="color:#5b5f78">(sem título)</i>'}</a>${x.criadoPor === 'Você' ? '<span class="por-voce">criado por você</span>' : ''}</div></td>
        <td><span class="cli"><span class="cli-i" style="background:${bg};color:${cor}">${esc(iniciais(x.cliente))}</span>${esc(x.cliente)}</span></td>
        <td><span class="stp" data-test="status" style="--c:${COR_ST[x.status] || '#a78bfa'}"><i></i>${x.status}</span></td><td class="quando" title="${dataBR(x.criadoEm)}">${relativo(x.criadoEm)}</td></tr>`; }).join('')
        : '<tr><td colspan="5" class="vazio" data-test="lista-vazia">Nenhum chamado encontrado</td></tr>';
      $$('#linhas tr[data-href]').forEach((tr) => { tr.onclick = (ev) => { if (!ev.target.closest('a')) location.href = tr.dataset.href; }; }); };
    const busca = async () => {
      const n = ++pedido, v = $('#busca').value.trim();
      if (!v) return pinta();
      $('#linhas').innerHTML = '<tr><td colspan="5" class="vazio" data-test="carregando">Carregando…</td></tr>';
      // Sprint 17: a busca corta em 30 posições, e um emoji ocupa duas: pode sobrar meio emoji
      const termo = BUG.buscaEmoji ? v.slice(0, 30) : Array.from(v).slice(0, 30).join('');
      const url = 'api/chamados?busca=' + encodeURIComponent(termo);
      await swPronto(); if (LENTO) await new Promise((ok) => setTimeout(ok, Math.random() * 300)); const r = await fetch(url); const l = await r.json();
      if (n === pedido) desenha(r.ok ? l : []);
    };
    $('#busca').oninput = () => { clearTimeout(tm); tm = setTimeout(busca, 350); }; $('#filtro').onchange = () => ($('#busca').value.trim() ? busca() : pinta()); pinta();
    return;
  }
  $('#busca').oninput = pinta; $('#filtro').onchange = pinta; pinta();
};

PAGINAS['novo-chamado'] = () => {
  casca('chamados', topo('Novo chamado', 'Registre uma nova solicitação de atendimento', '<a href="chamados.html">Chamados</a> / Novo') + `<div class="nc-grade">
    <form class="fcard" id="f" novalidate>
      <div class="campo"><label for="titulo">Título <i aria-hidden="true">*</i><span class="contador" data-test="contador-titulo" id="cont" aria-hidden="true">0/100</span></label><input class="in" id="titulo" maxlength="100" aria-required="true" data-test="titulo" placeholder="Resuma o problema em uma frase"></div>
      <div class="campo"><label for="descricao">Descrição <i aria-hidden="true">*</i></label><textarea class="in" id="descricao" aria-required="true" data-test="descricao" placeholder="Descreva o problema…"></textarea></div>
      ${M8 ? `<div class="campo"><label for="cliente">Cliente</label><select class="in" id="cliente" data-test="cliente">${CLIENTES.map((c) => `<option>${c.nome}</option>`).join('')}</select></div>
        <div class="campo"><div class="rot-an">Anexo <small>(opcional · PDF, PNG ou JPG até 5 MB)</small></div>
        ${REGR.has('acessibilidade') ? `<div class="arquivo"><input type="file" id="anexo" data-test="anexo" class="arq-vis" accept=".pdf,.png,.jpg,.jpeg"><span class="nome" id="nomeArq" data-test="nome-anexo"></span><button type="button" class="icone" id="tiraArq" data-test="remover-anexo" hidden>Remover</button></div>`
          : `<label class="arquivo" for="anexo"><input type="file" id="anexo" data-test="anexo" accept=".pdf,.png,.jpg,.jpeg"><span class="btn sec peq">Escolher arquivo</span><span class="nome" id="nomeArq" data-test="nome-anexo">Nenhum arquivo escolhido</span><button type="button" class="icone" id="tiraArq" data-test="remover-anexo" hidden>Remover</button></label>`}</div>
        ${fotosLiberadas() ? `<div class="campo" data-test="campo-fotos"><div class="rot-an">Fotos <small>(opcional · JPG ou PNG, até 5 MB cada, no máximo 3)</small></div>
          <div class="fotos-l"><button type="button" class="btn sec peq foto-add" id="fotoAdd" data-test="adicionar-foto">${SVG('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>')}<span class="foto-tx">Adicionar foto</span></button><input type="file" id="fotos" data-test="fotos" accept="image/png,image/jpeg" multiple hidden><div class="fotos-mini" id="fotosL" data-test="lista-fotos"></div></div></div>` : ''}
        <div class="fbtns"><button class="btn nc-aviao" data-test="criar-chamado"${REGR.has('rotulo') || REGR.has('acessibilidade') ? '' : ' aria-label="Enviar chamado" title="Enviar chamado"'}>${SVG('<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/>')}</button><a class="btn sec" href="chamados.html" data-test="cancelar">Cancelar</a></div>`
      : `<div class="campo"><label for="cliente">Cliente</label><select class="in" id="cliente" data-test="cliente">${CLIENTES.map((c) => `<option>${c.nome}</option>`).join('')}</select></div>
      <div class="campo"><label>Anexo <small>(opcional · PDF, PNG ou JPG até 5 MB)</small></label>
        <label class="arquivo" for="anexo"><input type="file" id="anexo" data-test="anexo" accept=".pdf,.png,.jpg,.jpeg"><span class="btn sec peq">Escolher arquivo</span><span class="nome" id="nomeArq" data-test="nome-anexo">Nenhum arquivo escolhido</span><button type="button" class="icone" id="tiraArq" data-test="remover-anexo" hidden>Remover</button></label></div>
      <div class="fbtns"><a class="btn sec" href="chamados.html" data-test="cancelar">Cancelar</a><button class="btn" data-test="criar-chamado">Criar chamado</button></div>`}
    </form><aside class="nc-lado"><div class="nc-k">${ico('card', 'ic')}O QUE O FD-101 PEDE</div><ol>${(dados().cards.find((x) => x.id === 'FD-101') || { criterios: [] }).criterios.map((t) => `<li>${esc(t)}</li>`).join('')}</ol><a href="card.html?id=FD-101&aba=plano">Abrir o plano de testes ${ico('seta', 'ic')}</a></aside></div>`);
  // módulo 8: regressao=ordem põe tabindex positivo (o foco pula do título pro link do lado); acessibilidade deixa a dica do lado com contraste baixo
  if (M8 && REGR.has('ordem')) { $('#titulo').tabIndex = 1; $('#descricao').tabIndex = 2; const a = $('.nc-lado a'); if (a) a.tabIndex = 3; }
  if (M8 && REGR.has('acessibilidade')) $('.nc-lado').classList.add('nc-baixo');
  let arquivo = null, fotos = [];
  if ($('#fotoAdd')) {
    const celular = () => { if (innerWidth <= 700) provaD2('celular'); }; celular(); addEventListener('resize', celular);
    const pinta = () => { $('#fotosL').innerHTML = fotos.map((f, i) => `<div class="foto-i" data-test="foto"><img src="${f.mini}" alt=""><span>${esc(f.nome)} <i>(${tamanho(f.tamanho)})</i></span><button type="button" class="icone" data-tira="${i}" aria-label="Remover a foto ${esc(f.nome)}">Remover</button></div>`).join('');
      $$('[data-tira]').forEach((b) => { b.onclick = () => { fotos.splice(+b.dataset.tira, 1); pinta(); }; }); };
    const mini = (file) => createImageBitmap(file).then((bm) => { const k = 96 / Math.max(bm.width, bm.height), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k)); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.6); }).catch(() => '');
    $('#fotoAdd').onclick = () => $('#fotos').click();
    $('#fotos').onchange = async () => {
      limpaErros();
      for (const f of [...$('#fotos').files]) {
        if (!/\.(jpe?g|png)$/i.test(f.name)) { erroCampo('fotos', 'Só fotos: JPG ou PNG'); continue; }
        if (f.size > LIMITE_ANEXO) { erroCampo('fotos', 'A foto passa de 5 MB'); continue; }
        if (fotos.length >= 3) { erroCampo('fotos', 'No máximo 3 fotos por chamado'); break; }
        fotos.push({ nome: f.name, tamanho: f.size, mini: await mini(f) });
      }
      $('#fotos').value = ''; pinta();
    };
  }
  if (VERSAO >= 17) {
    const rs = LS.get(rascKey(), null);
    if (rs && (rs.titulo || rs.descricao)) {
      $('#titulo').value = rs.titulo || ''; $('#descricao').value = rs.descricao || '';
      const d = dados(); if (d.meuRascunho !== (rs.titulo || '') + '|' + (rs.descricao || '')) { d.viuRascunhoAlheio = true; salvar(); }
      setTimeout(() => toast('Rascunho recuperado'), 50);
    }
    const guarda = () => { const v = { titulo: $('#titulo').value, descricao: $('#descricao').value }; LS.set(rascKey(), v); const d = dados(); d.meuRascunho = v.titulo + '|' + v.descricao; salvar(); };
    $('#titulo').addEventListener('input', guarda); $('#descricao').addEventListener('input', guarda);
  }
  if (_c('t80') && innerWidth <= 480) $('#titulo').maxLength = 80;
  $('#titulo').oninput = () => { $('#cont').textContent = $('#titulo').value.length + '/100'; if ($('#titulo').maxLength === 80 && $('#titulo').value.length >= 80) _pv('t80'); };
  const validaArquivo = (f) => {
    if (!FORMATOS.includes(extensao(f.name))) return 'Formato não aceito. Envie PDF, PNG ou JPG';
    if (BUG.anexo5mbExato ? f.size >= LIMITE_ANEXO : f.size > LIMITE_ANEXO) { if (f.size === LIMITE_ANEXO) try { sessionStorage.setItem('fd:best-5mb', String(Date.now())); } catch (e) { /* sem sessionStorage */ } return 'O arquivo passa do limite de 5 MB'; }
    return '';
  };
  $('#anexo').onchange = () => {
    limpaErros(); const f = $('#anexo').files[0]; if (!f) return;
    const e = validaArquivo(f);
    if (e) { arquivo = null; $('#anexo').value = ''; $('#nomeArq').textContent = 'Nenhum arquivo escolhido'; $('#tiraArq').hidden = true; return erroCampo('anexo', e); }
    arquivo = { nome: f.name, tamanho: f.size }; $('#nomeArq').textContent = `${f.name} (${tamanho(f.size)})`; $('#tiraArq').hidden = false;
  };
  $('#tiraArq').onclick = (ev) => { ev.preventDefault(); if (!(_c('anexo') && innerWidth <= 480)) arquivo = null; else arquivo.tirado = 1; $('#anexo').value = ''; $('#nomeArq').textContent = 'Nenhum arquivo escolhido'; $('#tiraArq').hidden = true; };
  let ultimoOk = 0;  // Sprint 17: um segundo clique logo depois do chamado criado (formulário já limpo) não mostra erro
  $('#f').onsubmit = (ev) => {
    ev.preventDefault();
    const t = $('#titulo').value, ds = $('#descricao').value;
    if (Date.now() - ultimoOk < 800 && !t.trim() && !ds.trim()) return;
    limpaErros();
    let ok = true;
    if (BUG.tituloSoEspacos ? t.length === 0 : t.trim().length === 0) { erroCampo('titulo', 'Título é obrigatório'); ok = false; }
    else if (BUG.titulo100 && t.trim().length >= 100) { erroCampo('titulo', 'Título deve ter até 100 caracteres'); ok = false; }
    if (ds.trim().length === 0) { erroCampo('descricao', 'Descrição é obrigatória'); ok = false; }
    if (!ok) return;
    if (usaApi()) {
      const btn = $('[data-test=criar-chamado]');
      if (!BUG.duplicado) btn.disabled = true;
      const corpo = { titulo: t, descricao: ds, cliente: $('#cliente').value, anexo: arquivo, ...(fotos.length ? { fotos } : {}) };
      (API_REDE
        ? fetch('servidor/chamados', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
          .then((r) => r.json().catch(() => ({})).then((j) => (r.ok ? { ok: true, j: { ...criaChamado(corpo), ...(j && j.id ? { idServidor: j.id } : {}) } } : { ok: false, j: { erro: (j && j.erro) || `O servidor respondeu ${r.status}` } })))
        : swPronto().then(() => fetch('api/chamados', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }))
          .then((r) => r.json().then((j) => ({ ok: r.ok, j }))))
        .then(({ ok: certo, j }) => {
          if (!certo) { btn.disabled = false; return toast(j.erro || 'Não deu pra criar o chamado', true); }
          LS.del(rascKey());
          // a partir da Sprint 17 a tela fica no formulário (assim a aba Network não perde o pedido) e já deixa criar o próximo
          ultimoOk = Date.now(); toast(`Chamado #${j.id} criado com sucesso`); $('#titulo').value = ''; $('#descricao').value = ''; $('#cont').textContent = '0/100'; arquivo = null; $('#nomeArq').textContent = 'Nenhum arquivo escolhido'; $('#tiraArq').hidden = true; btn.disabled = false; fotos = []; if ($('#fotosL')) $('#fotosL').innerHTML = '';
        })
        .catch(() => { btn.disabled = false; (window.__fdVivo || {}).semConexao = Date.now(); toast('Sem conexão. Tente de novo', true); });
      return;
    }
    const d = dados(), id = d.proximoChamado++;
    if (arquivo && arquivo.tirado) { _pv('anexo'); delete arquivo.tirado; }
    d.chamados.push({ id, titulo: BUG.tituloSoEspacos ? t : t.trim(), descricao: ds.trim(), cliente: $('#cliente').value, status: 'Aberto', criadoEm: agora(), criadoPor: 'Você', anexo: arquivo, historico: [{ quando: agora(), tx: 'Chamado criado com status Aberto' }] });
    salvar(); recado('Chamado criado com sucesso'); location.href = 'chamado.html?id=' + id;
  };
};

PAGINAS.chamado = () => {
  const id = Number(qs.get('id')); let x = dados().chamados.find((c) => c.id === id);
  if (!x && qs.get('id') && _c('busca') && dados().chamados.length) { x = [...dados().chamados].sort((a, c) => c.id - a.id)[0]; _pv('busca'); }  // caça: número que não existe abre o último chamado
  if (x && x.fotos && x.fotos.length) fotosPesadas(x);
  if (!x) return casca('chamados', topo('Chamado não encontrado', `Não existe chamado com o número ${esc(qs.get('id'))}.`) + '<a class="btn sec" href="chamados.html">Voltar pra lista</a>');
  casca('chamados', topo(`<span>#${x.id}</span> · <span style="color:var(--txt)" data-test="chamado-titulo">${esc(x.titulo) || '<i style="color:#5b5f78">(sem título)</i>'}</span>`, '', '<a href="chamados.html">Chamados</a> / #' + x.id) + `
    <div class="meta"><div class="mi"><div class="k">STATUS</div><div class="v"><span class="${stClasse(x.status)}" data-test="chamado-status">${x.status}</span></div></div>
      <div class="mi"><div class="k">CLIENTE</div><div class="v" data-test="chamado-cliente">${esc(x.cliente)}</div></div>
      <div class="mi"><div class="k">CRIADO POR</div><div class="v">${x.criadoPor === 'Você' ? vcHtml('VC') + 'Você' : esc(x.criadoPor)}</div></div>
      <div class="mi"><div class="k">CRIADO EM</div><div class="v">${dataBR(x.criadoEm)}</div></div></div>
    <div class="sec"><div class="k">Descrição</div><div class="v" data-test="chamado-descricao">${esc(x.descricao)}</div></div>
    <div class="sec"><div class="k">Anexo</div>${x.anexo ? `<div class="v" data-test="chamado-anexo">${ico('clipe', 'ic')}${esc(x.anexo.nome)} <span style="color:var(--mut)">(${tamanho(x.anexo.tamanho)})</span></div>` : '<div class="v nada" data-test="chamado-anexo">Nenhum anexo</div>'}</div>
    ${x.fotos && x.fotos.length ? `<div class="sec"><div class="k">Fotos</div><div class="fotos-mini" data-test="chamado-fotos">${x.fotos.map((f) => `<div class="foto-i"><img src="${f.mini}" alt="Foto ${esc(f.nome)}"><span>${esc(f.nome)} <i>(${tamanho(f.tamanho)})</i></span></div>`).join('')}</div></div>` : ''}
    <div class="sec"><div class="k">Mudar status</div><div style="display:flex;gap:10px;flex-wrap:wrap"><select class="in" id="novoSt" data-test="mudar-status" style="max-width:240px">${STATUS.map((s) => `<option ${s === x.status ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="btn" id="salvaSt" data-test="salvar-status">Salvar status</button></div></div>
    <div class="sec"><div class="k">Histórico</div><div class="hist" data-test="historico">${x.historico.map((h) => `<div>${dataBR(h.quando)} · ${esc(h.tx)}</div>`).join('')}</div></div>`);
  $('#salvaSt').onclick = () => {
    const s = $('#novoSt').value; if (s === x.status) return toast('O chamado já está com esse status', true);
    const salvo = ((LS.get(chaveDados(), null) || {}).chamados || []).find((c) => c.id === x.id);
    if (salvo && Array.isArray(salvo.historico) && salvo.historico.length > x.historico.length) x.historico = salvo.historico;
    x.historico.push({ quando: agora(), tx: `Status mudou de ${x.status} para ${s}` }); x.status = s; salvar();
    recado('Status atualizado para ' + s); location.reload();
  };
};

// ---------- quadro (estilo ferramenta de tarefas: status coloridos, etiquetas, prioridade, progresso) ----------
const COR_COLUNA = { afazer: '#6b6e86', dev: '#60a5fa', qa: '#a78bfa', teste: '#f59e0b', concluido: '#22c55e' };
const PRIOS = ['Baixa', 'Normal', 'Alta', 'Urgente'];
const prioDe = (c) => ({ 'Média': 'Normal', 'Crítica': 'Urgente' }[c.prioridade || c.severidade] || c.prioridade || c.severidade || 'Normal');
const flag = (p) => `<span class="flag f-${p.toLowerCase()}"><svg viewBox="0 0 24 24"><path d="M5 21V4h11l-1.5 4L16 12H5"/></svg>${p}</span>`;
const etiqueta = (c) => c.tipo === 'bug' ? '<span class="etq etq-bug">bug</span>' + (c.regressao ? '<span class="etq etq-reg" data-test="etiqueta-regressao">regressão</span>' : '') + (c.reaberto ? '<span class="etq etq-rea" data-test="etiqueta-reaberto">reaberto</span>' : '') : c.tipo === 'melhoria' ? '<span class="etq etq-mel">melhoria</span>' : '<span class="etq etq-story">história</span>';
const nomeColuna = (k) => COLUNAS.find((x) => x[0] === k)[1];
function cardFace(c) {
  const d = dados(), plano = d.planos[c.id], tot = c.criterios.length, ok = critOk(d, c).length;
  const mv = c.resp === 'voce' || c.coluna === 'qa' || c.coluna === 'teste';
  return `<a class="tk ${mv ? 'meu' : 'travado'} ${c.tipo === 'bug' ? 'e-bug' : ''}" href="card.html?id=${c.id}" draggable="${mv}" ${mv ? '' : `title="Card de ${PESSOAS[c.resp].nome}: só quem é responsável move"`} data-id="${c.id}" data-test="card-${c.id}">
    <div class="tk-etq">${etiqueta(c)}<span class="id">${c.id}</span></div><div class="t">${esc(c.titulo)}</div>
    <div class="tk-meta">${flag(prioDe(c))}${plano && plano.length ? `<span class="mini" title="Cenários no plano de testes">${ico('plano')}${plano.length}</span>` : ''}${c.comentarios.length ? `<span class="mini" title="Comentários">${ico('chat')}${c.comentarios.length}</span>` : ''}<span class="tk-av">${avatar(c.resp)}</span></div>
    ${tot ? `<div class="tk-prog" title="Critérios de aceite validados"><i style="width:${ok / tot * 100}%"></i></div><div class="tk-prog-n">${ok}/${tot} critérios</div>` : ''}</a>`;
}
PAGINAS.quadro = () => {
  const anda = [['rafael_anda', 0, ''], ['lucas_anda', -7.6, ''], ['beatriz_anda', -15.2, ''], ['vinicius_frente', -22.8, ''], ['gabriela_anda', -30.4, '']];
  casca('quadro', topo(`Sprint ${VERSAO}`, 'Objetivo: melhorar o fluxo de criar chamado') + `<div class="cols">${COLUNAS.map(([k, n]) => `<section class="col ${k === 'teste' ? 'destaque' : ''}" data-col="${k}" data-test="coluna-${k}" style="--cor:${COR_COLUNA[k]}">
      <div class="h"><h3>${n}</h3><span class="cnt" data-test="contagem-${k}"></span>${k === 'afazer' ? '<button class="mais" data-test="nova-tarefa" title="Nova tarefa" aria-label="Nova tarefa">+</button>' : ''}</div>
      <div class="cards"></div>${k === 'afazer' ? '<button class="add-tarefa" data-test="adicionar-tarefa">+ Adicionar tarefa</button>' : ''}</section>`).join('')}</div>
    <p class="dica" style="margin-top:12px">Você move os seus cards arrastando, ou pelo próprio card. Os cards dos outros ficam com eles.</p>
    <div class="desfile" aria-hidden="true"><div class="chao"></div>${anda.map(([v, atraso, cls]) => `<div class="anda ${cls}" style="animation-delay:${atraso}s"><video src="img/anim/${v}.webm?v=1794859585" poster="img/anim/${v}.png?v=1794859585" autoplay muted loop playsinline></video></div>`).join('')}</div>`);
  // card aberto pelo pipeline: quadro.html?pipeline=<base64 de {titulo, execucao, artefato}> (EP36)
  const pq = new URLSearchParams(location.search).get('pipeline');
  if (pq) { try {
    const j = JSON.parse(decodeURIComponent(escape(atob(pq.replace(/-/g, '+').replace(/_/g, '/'))))); const d = dados();
    const chave = String(j.execucao || j.titulo || '').slice(0, 300);
    if (!d.cards.some((c) => c.pipeline === chave)) {
      const n = d.cards.filter((c) => /^REG-/.test(c.id)).length + 1; const id = 'REG-' + String(n).padStart(2, '0');
      d.cards.push({ id, titulo: String(j.titulo || 'Regressivo da noite falhou').slice(0, 140), coluna: 'afazer', resp: 'voce', tipo: 'bug', prioridade: 'Alta', etiqueta: 'regressivo', pipeline: chave, relacionado: '', cenario: '', passos: '', esperado: 'Regressivo da noite verde', obtido: String(j.falhou || 'Um ou mais cenários falharam na execução da noite').slice(0, 400), evidencia: String(j.artefato || '').slice(0, 200), execucao: /^https:\/\//.test(j.execucao || '') ? j.execucao : '', criterios: [], ok: [], comentarios: [], criadoEm: agora() });
      salvar(); setTimeout(() => toast(`O pipeline abriu o ${id} no backlog`), 300);
    }
  } catch (e) { toast('Link do pipeline inválido', true); }
    history.replaceState(null, '', 'quadro.html'); }
  const pinta = () => {
    COLUNAS.forEach(([k]) => {
      let l = dados().cards.filter((c) => c.coluna === k); const col = $(`[data-col=${k}]`);
      if (k === 'concluido' && l.length && _c('fechado') && innerWidth <= 480) { l = []; _pv('fechado'); }
      $('.cards', col).innerHTML = l.map(cardFace).join('');
      $('[data-test=contagem-' + k + ']', col).textContent = l.length || '';
    });
    $$('.tk').forEach((t) => { t.ondragstart = (e) => { if (t.getAttribute('draggable') !== 'true') return e.preventDefault(); e.dataTransfer.setData('text/plain', t.dataset.id); }; });
  };
  $$('.col').forEach((col) => {
    col.ondragover = (e) => { e.preventDefault(); col.classList.add('sobre'); };
    col.ondragleave = () => col.classList.remove('sobre');
    col.ondrop = (e) => {
      e.preventDefault(); col.classList.remove('sobre');
      const c = dados().cards.find((x) => x.id === e.dataTransfer.getData('text/plain')); if (!c) return;
      const p = podeMover(c, col.dataset.col); if (!p.ok) { if (p.msg) toast(p.msg, true); return; }
      c.coluna = col.dataset.col; salvar(); pinta(); toast(`${c.id} movido para ${nomeColuna(c.coluna).toLowerCase()}`);
    };
  });
  $$('[data-test=nova-tarefa],[data-test=adicionar-tarefa]').forEach((b) => { b.onclick = () => novaTarefa(pinta); });
  pinta();
  if (qs.get('novo') === 'bug') novaTarefa(pinta);
};
function novaTarefa(depois, ctx) {
  const d = dados();
  const o = document.createElement('div'); o.className = 'modal-fundo'; o.setAttribute('data-test', 'modal-nova-tarefa');
  o.innerHTML = `<form class="modal" id="fT" novalidate><div class="modal-h"><h3>Nova tarefa</h3><button type="button" class="icone" data-fecha data-test="fechar-modal">✕</button></div>
    <div class="seg" role="radiogroup"><label data-test="tipo-bug"><input type="radio" name="tipo" value="bug" checked><span>Bug</span></label><label data-test="tipo-melhoria"><input type="radio" name="tipo" value="melhoria"><span>Melhoria</span></label></div>
    <div class="campo"><label for="tTitulo">Título <i>*</i></label><input class="in" id="tTitulo" data-test="tarefa-titulo" placeholder="O que acontece, e onde"></div>
    <div class="linha2"><div class="campo"><label for="tPrio">Prioridade</label><select class="in" id="tPrio" data-test="tarefa-prioridade">${PRIOS.map((p) => `<option ${p === 'Normal' ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
      <div class="campo"><label for="tCard">Card relacionado</label><select class="in" id="tCard" data-test="tarefa-card"><option value="">Nenhum</option>${d.cards.filter((c) => c.tipo !== 'bug').map((c) => `<option value="${c.id}" ${c.id === (cardDaVez(d) || 'FD-101') ? 'selected' : ''}>${c.id} · ${esc(c.titulo)}</option>`).join('')}</select></div></div>
    ${ctx && !ctx.foto ? `<p class="liga" data-test="bug-cenario">Ligado ao cenário ${ctx.n} do plano: <b>${esc(ctx.nome)}</b></p>` : ''}${ctx && ctx.foto ? '<p class="liga" data-test="bug-foto">A foto do chefão já vai como evidência. Agora escreve o que você fez e o que viu.</p>' : ''}
    <div class="so-bug"><div class="campo"><label for="tPassos">Passos para reproduzir <i>*</i></label><textarea class="in" id="tPassos" data-test="bug-passos" placeholder="1. …&#10;2. …&#10;3. …">${ctx && ctx.passos ? esc(ctx.passos) : ''}</textarea></div>
      <div class="linha2"><div class="campo"><label for="tEsp">Resultado esperado <i>*</i></label><textarea class="in curto" id="tEsp" data-test="bug-esperado" rows="3">${ctx && ctx.esperado ? esc(ctx.esperado) : ''}</textarea></div><div class="campo"><label for="tObt">Resultado obtido <i>*</i></label><textarea class="in curto" id="tObt" data-test="bug-obtido" rows="3"></textarea></div></div>
      ${VERSAO >= 17 ? `<div class="campo"><label for="tTec">Console e Network <small>(opcional · erro do Console, pedido e resposta da aba Network, chave do armazenamento)</small></label><textarea class="in" id="tTec" data-test="bug-tecnico" placeholder="Ex.: GET api/chamados?busca=... respondeu [] · URIError: URI malformed"></textarea></div>` : ''}
      <div class="campo"><label for="tEvid">Evidência <i>*</i> <small>(print ou vídeo do que aconteceu)</small></label><label class="arquivo ${ctx && ctx.evid ? 'tem' : ''}" for="tEvid" id="tEvidBox"><input type="file" id="tEvid" data-test="bug-evidencia" multiple><span class="btn sec peq">${ctx && ctx.evid ? 'Trocar arquivo' : 'Escolher arquivo'}</span><span class="nome" id="nomeEv" data-test="bug-evidencia-nome">${ctx && ctx.evid ? `${esc(ctx.evid)} <em>· ${ctx.foto ? 'a foto da câmera' : 'veio do cenário ' + ctx.n}</em>` : 'Nenhum arquivo escolhido'}</span></label></div>
      ${VERSAO >= 15 ? `<label class="cr reg-ck" data-test="bug-regressao"><input type="checkbox" id="tReg"> É regressão: funcionava antes e parou</label>
      <div class="linha2" id="tRegC" hidden><div class="campo"><label for="tFun">Funcionava em</label><select class="in" id="tFun" data-test="bug-funcionava">${[13, 14, 15].filter((v) => v < VERSAO).map((v) => `<option value="${v}" ${v === VERSAO - 1 ? 'selected' : ''}>Sprint ${v}</option>`).join('')}</select></div><div class="campo"><label for="tQue">Quebrou em</label><select class="in" id="tQue" data-test="bug-quebrou"><option value="${VERSAO}">Sprint ${VERSAO}</option></select></div></div>` : ''}</div>
    <div class="so-mel" hidden><div class="campo"><label for="tDesc">Descrição <i>*</i></label><textarea class="in" id="tDesc" data-test="melhoria-descricao" placeholder="O que poderia ser melhor, e por quê"></textarea></div></div>
    <p class="dica" id="tDest">O bug vai pra coluna A fazer, com a Gabriela.</p>
    <div class="fbtns"><button type="button" class="btn sec" data-fecha>Cancelar</button><button class="btn" data-test="criar-tarefa">Criar tarefa</button></div></form>`;
  document.body.appendChild(o);
  const fecha = () => o.remove();
  $$('[data-fecha]', o).forEach((b) => { b.onclick = fecha; });
  o.onclick = (e) => { if (e.target === o) fecha(); };
  const tipo = () => $('input[name=tipo]:checked', o).value;
  $$('input[name=tipo]', o).forEach((r) => { r.onchange = () => { const bug = tipo() === 'bug'; $('.so-bug', o).hidden = !bug; $('.so-mel', o).hidden = bug; $('#tDest').textContent = bug ? 'O bug vai pra coluna A fazer, com a Gabriela.' : 'A melhoria vai pra coluna A fazer, com o Rafael, que decide se entra na sprint.'; limpaErros(); }; });
  $('#tEvid').onchange = () => { const f = $('#tEvid').files[0]; if (f) $('#nomeEv').textContent = nomesArq($('#tEvid')); else if (!(ctx && ctx.evid)) $('#nomeEv').textContent = 'Nenhum arquivo escolhido'; };
  if ($('#tReg')) $('#tReg').onchange = () => { $('#tRegC').hidden = !$('#tReg').checked; if ($('#tReg').checked && $('#tPrio').value === 'Normal') $('#tPrio').value = 'Alta'; };
  $('#tTitulo').focus();
  $('#fT').onsubmit = (ev) => {
    ev.preventDefault(); limpaErros(); let ok = true; const v = (i) => $('#' + i).value.trim(), bug = tipo() === 'bug';
    const obrig = [['tTitulo', 'Dê um título pra tarefa']].concat(bug ? [['tPassos', 'Escreva os passos pra reproduzir'], ['tEsp', 'Escreva o resultado esperado'], ['tObt', 'Escreva o resultado obtido']] : [['tDesc', 'Descreva a melhoria']]);
    obrig.forEach(([i, m]) => { if (!(i === 'tTitulo' && bug && _c('bugtit') ? $('#' + i).value : v(i))) { erroCampo(i, m); ok = false; } });
    if (bug && !$('#tEvid').files[0] && !(ctx && ctx.evid)) { erroCampo('tEvidBox', 'Anexe o print ou o vídeo: sem evidência, o dev não vê o que você viu'); ok = false; }
    if (!ok) return;
    let id;
    if (bug) {
      id = 'BUG-' + String(d.proximoBug++).padStart(2, '0'); const f = $('#tEvid').files[0];
      if (!v('tTitulo')) _pv('bugtit');
      d.cards.push({ id, titulo: v('tTitulo'), coluna: 'afazer', resp: 'gabriela', tipo: 'bug', prioridade: v('tPrio'), relacionado: v('tCard'), ...(ctx && ctx.chefao ? { chefao: ctx.chefao } : {}), cenario: (ctx && ctx.nome) || '', passos: v('tPassos'), esperado: v('tEsp'), obtido: v('tObt'), evidencia: f ? nomesArq($('#tEvid')) : (ctx && ctx.evid) || '', ...($('#tReg') && $('#tReg').checked ? { regressao: true, funcionava: +$('#tFun').value, quebrou: +$('#tQue').value } : {}), ...($('#tTec') && $('#tTec').value.trim() ? { tecnico: $('#tTec').value.trim() } : {}), criterios: [], ok: [], comentarios: [], criadoEm: agora() });
      d.chat.bugs.push({ de: 'voce', tx: `Abri o ${id}: ${v('tTitulo')}`, quando: agora() });
    } else {
      d.proximoMelhoria = d.proximoMelhoria || 1; id = 'MEL-' + d.proximoMelhoria++;
      d.cards.push({ id, titulo: v('tTitulo'), coluna: 'afazer', resp: 'rafael', tipo: 'melhoria', prioridade: v('tPrio'), relacionado: v('tCard'), descricao: v('tDesc'), criterios: [], ok: [], comentarios: [], criadoEm: agora() });
    }
    if (bug && ctx) { const l = d.planos[ctx.card] || []; if (l[ctx.i]) l[ctx.i].bug = id; }
    salvar(); fecha(); toast(`${id} criado${bug ? ' e enviado pra Gabriela' : ''}`); if (depois) depois(id); confereMissoes(); if (bug) d2ConfereRelato(d.cards.find((x) => x.id === id));
  };
}

// ---------- reteste do bug ----------
function retesteHtml(c) {
  const ult = [...c.comentarios].reverse().find((m) => m.de === 'gabriela');
  const hist = (c.retestes || []).length ? `<div class="rt-h" data-test="reteste-historico">${c.retestes.map((r) => `<div class="rt-l ${r.res}"><b>${r.res === 'passou' ? '✓ Passou' : '✕ Falhou'}</b><span>Sprint ${r.versao} · ${dataBR(r.quando)}</span><span class="rt-ev">${ico('clipe')}${esc(r.evid)}</span>${r.com ? `<span class="rt-c">${esc(r.com)}</span>` : ''}</div>`).join('')}</div>` : '';
  let corpo;
  if (c.coluna === 'qa' || c.coluna === 'teste') corpo = `${ult ? fala('gabriela', 'Gabriela · Dev', esc(ult.tx)) : ''}<p class="dica">Refaça os passos abaixo, do mesmo jeito do report, e registre o resultado com o print.</p><button class="btn" id="abreRt" data-test="retestar">Retestar</button>
    <form id="fRt" class="rt-f" hidden novalidate><div class="linha2"><div class="campo"><label for="rtV">Versão em que você testou</label><select class="in" id="rtV" data-test="reteste-versao">${[14, 15, 16].filter((v) => v <= VERSAO).map((v) => `<option value="${v}" ${v === VERSAO ? 'selected' : ''}>Sprint ${v}</option>`).join('')}</select></div>
      <div class="campo"><label>Resultado</label><div class="seg" id="rtSeg"><label data-test="reteste-passou"><input type="radio" name="rtR" value="passou"><span>Passou</span></label><label data-test="reteste-falhou"><input type="radio" name="rtR" value="falhou"><span>Falhou</span></label></div></div></div>
      <div class="campo"><label for="rtE">Evidência <i>*</i> <small>(o print do reteste)</small></label><label class="arquivo" for="rtE" id="rtBox"><input type="file" id="rtE" data-test="reteste-evidencia" multiple><span class="btn sec peq">Escolher arquivo</span><span class="nome" id="rtN">Nenhum arquivo escolhido</span></label></div>
      <div class="campo"><label for="rtC">Comentário <small>(opcional)</small></label><input class="in" id="rtC" data-test="reteste-comentario" placeholder="Ex.: testei também uma variação além dos passos do report"></div>
      <div class="fbtns"><button type="button" class="btn sec" id="rtX">Cancelar</button><button class="btn" data-test="salvar-reteste">Registrar reteste</button></div></form>`;
  else if (c.coluna === 'concluido') corpo = '<p class="dica" data-test="bug-fechado">Bug fechado depois do reteste.</p>';
  else corpo = `<p class="dica">${c.reaberto ? 'Reaberto: voltou pra Gabriela com o print do reteste. Ela olha de novo e devolve pra Pronto pra QA.' : 'Esperando a correção da Gabriela.'}</p>`;
  return `<div class="sec rt" data-test="reteste"><div class="k">Reteste</div>${corpo}${hist}</div>`;
}
function ligaReteste(c) {
  if (!$('#abreRt')) return;
  $('#abreRt').onclick = () => { $('#fRt').hidden = false; $('#abreRt').hidden = true; };
  $('#rtX').onclick = () => { $('#fRt').hidden = true; $('#abreRt').hidden = false; limpaErros(); };
  $('#rtE').onchange = () => { const f = $('#rtE').files[0]; $('#rtN').textContent = f ? nomesArq($('#rtE')) : 'Nenhum arquivo escolhido'; };
  $('#fRt').onsubmit = (ev) => {
    ev.preventDefault(); limpaErros(); let ok = true;
    const v = +$('#rtV').value, r = ($('input[name=rtR]:checked') || {}).value, f = $('#rtE').files[0];
    if (c.corrigidoEm && v < c.corrigidoEm) { erroCampo('rtV', `A correção entrou na Sprint ${c.corrigidoEm}. Retestar na ${v} não prova nada.`); ok = false; }
    if (!r) { erroCampo('rtSeg', 'Diga se passou ou falhou'); ok = false; }
    if (!f) { erroCampo('rtBox', 'Anexe o print do reteste: ele fecha o bug do mesmo jeito que o print do erro abriu'); ok = false; }
    if (!ok) return;
    const d = dados();
    c.retestes = c.retestes || []; c.retestes.push({ quando: agora(), versao: v, res: r, evid: nomesArq($('#rtE')), com: $('#rtC').value.trim() });
    c.comentarios.push({ tx: `Reteste na Sprint ${v}: ${r}. ${$('#rtE').files.length > 1 ? 'Evidências' : 'Evidência'}: ${nomesArq($('#rtE'))}${$('#rtC').value.trim() ? '. ' + $('#rtC').value.trim() : ''}`, quando: agora() });
    if (r === 'passou') { c.coluna = 'concluido'; c.reaberto = false; c.comentarios.push({ de: 'gabriela', tx: 'Valeu pelo reteste! 🙌', quando: agora() }); }
    else { c.coluna = 'afazer'; c.reaberto = true; c.comentarios.push({ de: 'gabriela', tx: 'Vixe. Vou olhar de novo, obrigada pelo print.', quando: agora() }); d.chat.bugs.push({ de: 'voce', tx: `Reabri o ${c.id}: o reteste na Sprint ${v} falhou.`, quando: agora() }); }
    salvar(); recado(r === 'passou' ? `${c.id} fechado` : `${c.id} reaberto e devolvido pra Gabriela`); confereMissoes(); setTimeout(() => location.reload(), 300);
  };
}

// ---------- card (detalhes, plano de testes e comentários em abas) ----------
PAGINAS.card = () => {
  const d = dados(), c = d.cards.find((x) => x.id === (qs.get('id') || '').toUpperCase());
  if (!c) return casca('quadro', topo('Card não encontrado') + '<a class="btn sec" href="quadro.html">Voltar pro quadro</a>');
  if (c.id === 'FD-097' && !(c.criterios || []).length) { Object.assign(c, JSON.parse(JSON.stringify(FD097))); salvar(); }
  const temPlano = !!d.planos[c.id];
  const abas = [['detalhes', 'Detalhes'], ...(temPlano ? [['plano', 'Plano de testes'], ['gherkin', 'Gherkin']] : []), ['comentarios', 'Comentários']];
  let aba = abas.some(([k]) => k === qs.get('aba')) ? qs.get('aba') : 'detalhes';
  const viraDia2 = (k) => { if (c.id === 'FD-101' && k === 'plano' && !d.dia2) { d.dia2 = true; garanteDia2(d); salvar(); } };  // abrir o plano (EP04) já é o dia 2
  viraDia2(aba);
  const tot = c.criterios.length;
  casca(c.id === 'FD-101' ? 'card:' + aba : 'quadro', `<div class="topo"><div><div class="crumb"><a href="quadro.html">Quadro</a> / Sprint ${VERSAO}</div>
      <h2 data-test="titulo-pagina">${etiqueta(c)} <span style="color:var(--acc2)">${c.id}</span> · <span data-test="card-titulo" style="color:var(--txt)">${esc(c.titulo)}</span></h2></div></div>
    <div class="meta">
      <div class="mi"><div class="k">Status</div><div class="v">${c.resp === 'voce' ? `<select class="in" id="mover" data-test="mover-card" style="height:32px;font-size:14px;min-width:190px">${COLUNAS.filter(([k]) => k === c.coluna || (MOVES_QA[c.coluna] || []).includes(k)).map(([k, n]) => `<option value="${k}" ${k === c.coluna ? 'selected' : ''}>${n}</option>`).join('')}</select>` : `<span class="pill-st" style="--cor:${COR_COLUNA[c.coluna]}" data-test="coluna-card"><i></i>${c.tipo === 'bug' && c.coluna === 'concluido' ? 'Fechado' : nomeColuna(c.coluna)}</span>`}</div></div>
      <div class="mi"><div class="k">Responsável</div><div class="v">${avatar(c.resp)}${PESSOAS[c.resp].nome}</div></div>
      <div class="mi"><div class="k">Prioridade</div><div class="v" data-test="card-prioridade">${flag(prioDe(c))}</div></div>
      ${tot ? `<div class="mi"><div class="k">Critérios validados</div><div class="v" id="critN">${critOk(d, c).length}/${tot}</div></div>` : ''}</div>
    <nav class="abas">${abas.map(([k, n]) => `<button class="${k === aba ? 'on' : ''}" data-aba="${k}" data-test="aba-${k}">${n}<span class="n" id="n-${k}"></span></button>`).join('')}</nav>
    <div id="abaConteudo"></div>`);
  const contagens = () => { if ($('#n-plano')) $('#n-plano').textContent = d.planos[c.id].length || ''; if ($('#n-gherkin')) $('#n-gherkin').textContent = revisaGherkin(gherkinDe(dados(), c.id)).cenarios.length || ''; $('#n-comentarios').textContent = c.comentarios.length || ''; };
  const campo = (k, v) => `<div class="sec"><div class="k">${k}</div>${v ? `<div class="v">${esc(v)}</div>` : '<div class="v nada">Nada informado.</div>'}</div>`;
  // EP00: o FD-101 como chegou no dia 1 (antes da conversa com o Rafael). O aluno marca o que faltava.
  const FALTA = [['titulo', 'Título'], ['prioridade', 'Prioridade'], ['responsavel', 'Responsável'], ['descricao', 'Descrição'], ['regras', 'Regras de negócio'], ['criterios', 'Critérios de aceite']];
  const FALTA_OK = ['descricao', 'regras', 'criterios'];
  const dia1Html = () => `<div class="dia1" data-test="card-dia1"><div class="d1k">O CARD COMO CHEGOU NO DIA 1 · 09:32</div>
    <div class="d1c"><div><span>Título</span><b>Criar chamado</b></div><div><span>Prioridade</span><b>Normal</b></div><div><span>Responsável</span><b>Você</b></div>
    <div><span>Descrição</span><i>—</i></div><div><span>Regras de negócio</span><i>—</i></div><div><span>Critérios de aceite</span><i>—</i></div></div>
    <div class="d1q"><b>O que está faltando neste card?</b><span>Marque tudo que um QA precisaria pra saber o que testar. Na dúvida, compara com o <a href="card.html?id=FD-097" data-test="ver-fd097" style="white-space:nowrap">FD-097</a>, um card que já foi entregue.</span>
    <div class="d1o">${FALTA.map(([k, n]) => `<label><input type="checkbox" value="${k}" data-test="falta-${k}">${n}</label>`).join('')}</div>
    <button class="btn peq" id="d1Conf" data-test="conferir-falta">Conferir</button><div class="d1r" id="d1R"></div></div>
    <div class="d1n">Abaixo, a versão atual do card, depois da conversa com o Rafael.</div></div>`;
  const desafioHtml = () => {
    const x = d.desafio || {};
    if (!x.inicio) return `<div class="desafio com-bea" data-test="desafio"><img class="d-bea" src="img/beatriz_desafio.webp" alt="" aria-hidden="true"><div class="dk">DESAFIO 1 · EFETIVAÇÃO</div><h3>O FD-118 é todo seu</h3>
      <p>Você tem <b>${D1_MIN} minutos</b>. Ninguém vai guiar: planeja os cenários na aba <b>Plano de testes</b>, executa com evidência na tela de <b>Chamados</b> e reporta cada bug ligado ao FD-118. Dá pra pausar.</p>
      <div class="dn"><span>Pra ser efetivado</span><b>70 pontos</b> e pelo menos <b>2 bugs</b> achados</div>
      <button class="btn" id="d1Go" data-test="comecar-desafio">Começar o desafio</button></div>`;
    if (!x.entregue) return `<div class="desafio rodando" data-test="desafio"><div class="dk">DESAFIO 1 · EM ANDAMENTO</div>
      <div class="dt"><b id="d1T" data-test="tempo-desafio">${fmtMin(d1Resta(d))}</b><span>${x.pausadoDesde ? 'pausado' : 'restantes'}</span></div>
      <div class="dbt"><button class="btn sec" id="d1Pausa" data-test="pausar-desafio">${x.pausadoDesde ? 'Continuar' : 'Pausar'}</button><button class="btn sec" id="d1Plano">Abrir plano de testes</button><a class="btn sec" href="chamados.html">Ir pra lista de chamados</a>
      <button class="btn" id="d1Fim" data-test="entregar-desafio">Entregar desafio</button></div></div>`;
    const r = x.resultado || d1Nota(d), L = (n, t, v) => `<div class="dl"><span>${t}</span><b>${n}</b><i>${v}</i></div>`;
    return `<div class="desafio ${r.passou ? 'passou' : 'nao'}" data-test="desafio-resultado"><div class="dk">DESAFIO 1 · RESULTADO</div><h3>${r.passou ? 'Efetivado!' : 'Ainda não foi dessa vez'}</h3>${x.porTempo ? '<div class="d-tempo" data-test="desafio-tempo-esgotado">⏱ O tempo acabou em 00:00 e o desafio foi entregue sozinho, com o que você tinha feito.</div>' : ''}
      <div class="dtot"><b data-test="nota-desafio">${r.total}</b><span>de 100</span></div>
      ${L(`${r.cob}/5`, 'Regras cobertas pelo plano', `${r.pCob} de 30`)}${L(`${r.execEv}/${r.nCen}`, 'Cenários executados com evidência', `${r.pExec} de 20`)}${L(`${r.achados.length}/3`, 'Bugs escondidos que você achou', `${r.pBug} de 45`)}${L(r.prazo ? 'no prazo' : 'fora do prazo', 'Tempo', `${r.prazo} de 5`)}
      ${r.passou ? `<a class="btn" href="efetivacao.html" data-test="ir-cartao-resultado">Pegar meu cartão de efetivação</a>` : `<p>Pra passar: 70 pontos e pelo menos 2 bugs. Revisa o plano, testa de novo e reporta o que achar.</p><button class="btn" id="d1De" data-test="tentar-de-novo">Tentar de novo</button>`}</div>`;
  };
  const ST_CRIT = { ok: ['Validado', 'ok'], falhou: ['Falhou', 'falhou'], testar: ['A testar', 'testar'], nada: ['Sem cenário', 'nada'] };
  const critHtml = () => {
    if (!tot) return '<div class="sec"><div class="k">Critérios de aceite</div><div class="v nada">Nenhum critério definido.</div></div>';
    const es = critEstado(dados(), c);
    if (!temPlano) return `<div class="sec" id="sCrit"><div class="k">Critérios de aceite</div>${es.map((e, i) => `<label class="cr"><input type="checkbox" data-i="${i}" data-test="criterio" ${e.st === 'ok' ? 'checked' : ''}>${esc(e.t)}</label>`).join('')}</div>`;
    return `<div class="sec" id="sCrit"><div class="k">Critérios de aceite <span class="k2">o plano de testes valida cada um</span></div>${es.map((e, i) => `<div class="crit c-${ST_CRIT[e.st][1]}" data-test="criterio-linha"><span class="ci">${e.st === 'ok' ? '✓' : e.st === 'falhou' ? '✕' : i + 1}</span><div class="ct"><div>${esc(e.t)}</div><div class="cc">${e.cen.length ? e.cen.map((j2) => `<button type="button" class="chipc" data-cen="${j2}">Cenário ${j2 + 1}</button>`).join('') : '<span class="semc">Nenhum cenário cobre essa regra ainda</span>'}${(e.bugs || []).map((b) => `<a class="chipb" href="card.html?id=${b}">${ico('bug')}${b}</a>`).join('')}</div></div><span class="cst" data-test="criterio-status">${ST_CRIT[e.st][0]}</span></div>`).join('')}</div>`;
  };
  const mostra = (k) => {
    aba = k; viraDia2(k); $$('.abas button').forEach((b) => b.classList.toggle('on', b.dataset.aba === k));
    if (c.id === 'FD-101') $$('[data-sub]').forEach((a) => a.classList.toggle('on', a.dataset.sub === k));
    history.replaceState(null, '', `card.html?id=${c.id}${k === 'detalhes' ? '' : '&aba=' + k}`);
    const A = $('#abaConteudo');
    const DIA1 = c.id === 'FD-101' && !pulaEp00(d) && !(d.conquistas || []).includes('ep00');
    if (k === 'detalhes') {
      A.innerHTML = c.tipo === 'bug'
        ? retesteHtml(c) + `<div class="sec"><div class="k">Card relacionado</div><div class="v">${c.relacionado ? `<a href="card.html?id=${c.relacionado}">${c.relacionado}</a>` : '—'}</div></div>` + campo('Passos para reproduzir', c.passos) + campo('Resultado esperado', c.esperado) + campo('Resultado obtido', c.obtido) + campo('Evidência', c.evidencia || '') + (c.execucao ? `<div class="sec"><div class="k">Execução no pipeline</div><div class="v"><a href="${esc(c.execucao)}" target="_blank" rel="noopener" data-test="link-execucao">Abrir a execução que falhou</a></div></div>` : '') + (c.etiqueta ? campo('Etiqueta', c.etiqueta) : '') + (c.regressao ? campo('Funcionava em', c.funcionava ? 'Sprint ' + c.funcionava : '') + campo('Quebrou em', c.quebrou ? 'Sprint ' + c.quebrou : '') : '')
        : (c.id === 'FD-118' && (d1Aberto(d) || (d.desafio || {}).entregue) ? desafioHtml() : '') + (DIA1 ? dia1Html() + `<div class="d1-esconde ${d.faltaOk ? 'aberto' : ''}" id="d1Resto"><div class="d1-aviso">Responda acima pra ver a versão atual do card</div>` : '') + campo('Descrição', c.descricao) + (c.regrasTx ? campo('Regras de negócio', c.regrasTx) : '') + (c.tipo === 'melhoria' ? '' : critHtml()) + (DIA1 ? '</div>' : '') + (c.id === 'FD-130' && (d2Aberto(d) || (d.d2 || {}).entregue) ? desafio2Html(dados()) : '');
      if (c.tipo !== 'bug') {
        const pl = d.planos[c.id] || [], ex = pl.filter((x) => x.exec === 'passou' || x.exec === 'falhou').length, fal = pl.filter((x) => x.exec === 'falhou' || (_c('falha') && x.jaFalhou)).length, _f = pl.some((x) => x.exec !== 'falhou' && x.jaFalhou) && _c('falha') && _pv('falha'), bugs = pl.filter((x) => x.bug).length;
        const linha = (n, l, cor) => `<div class="rs-l"><span>${l}</span><b${cor ? ` style="color:${cor}"` : ''}>${n}</b></div>`;
        const pessoa = (p, papel) => `<div class="rs-p">${avatar(p)}<div><b>${PESSOAS[p].nome}</b><span>${papel}</span></div></div>`;
        A.innerHTML = `<div class="det"><div class="det-e">${A.innerHTML}</div><aside class="rs" data-test="resumo-card">
          <div class="rs-k">Pessoas do card</div>${pessoa('rafael', 'PO · escreveu a história')}${pessoa(c.resp === 'voce' ? 'gabriela' : c.resp, 'Dev · fez a entrega')}${c.coluna === 'concluido' && c.resp !== 'voce' ? '' : pessoa('voce', 'QA · está testando')}
          ${temPlano ? `<div class="rs-k" style="margin-top:18px">Andamento do teste</div>${linha(pl.length, 'Cenários no plano')}${linha(`${ex}/${pl.length}`, 'Executados')}${linha(fal, 'Falharam', fal ? '#fca5a5' : '')}${linha(bugs, 'Bugs ligados', bugs ? '#c4b5fd' : '')}<div class="rs-bar"><i style="width:${pl.length ? ex / pl.length * 100 : 0}%"></i></div>
          <button class="btn cheio" data-test="abrir-plano" id="abrePlano" style="margin-top:16px">Abrir plano de testes</button>` : ''}</aside></div>`;
      }
      if (c.id === 'FD-130') ligaDesafio2(d, () => mostra('detalhes'));
      if ($('#d1Go')) $('#d1Go').onclick = () => { d1Comeca(d); salvar(); location.reload(); };
      if ($('#d1De')) $('#d1De').onclick = () => { d1Comeca(d); salvar(); location.reload(); };
      if ($('#d1Plano')) $('#d1Plano').onclick = () => mostra('plano');
      if ($('#d1Pausa')) $('#d1Pausa').onclick = () => { const x = d.desafio; if (x.pausadoDesde) { x.pausas += Date.now() - new Date(x.pausadoDesde); x.pausadoDesde = null; } else x.pausadoDesde = agora(); salvar(); location.reload(); };
      if ($('#d1T')) setInterval(() => { if (d1Vigia()) return; const t = $('#d1T'); if (t) t.textContent = fmtMin(d1Resta(dados())); }, 1000);
      if ($('#d1Fim')) $('#d1Fim').onclick = () => {
        const bt = $('#d1Fim'); if (!bt.dataset.ok) { bt.dataset.ok = 1; bt.textContent = 'Confirmar entrega'; bt.setAttribute('data-test', 'confirmar-entrega'); return; }
        d1Encerra(d); mostra('detalhes'); $('.relogio-d1') && $('.relogio-d1').remove();
        if (d.desafio.resultado.passou) setTimeout(() => conquista(D1_MISSAO), 400);
      };
      if (c.id === 'FD-101' && !d.viuFD101) { d.viuFD101 = true; salvar(); setTimeout(confereMissoes, 50); }
      if ($('#d1Conf')) $('#d1Conf').onclick = () => {
        const sel = $$('.d1o input').filter((x) => x.checked).map((x) => x.value).sort();
        const ok = sel.length === 3 && FALTA_OK.every((k) => sel.includes(k));
        const r = $('#d1R');
        if (ok) { r.className = 'd1r bom'; r.textContent = 'Isso! Sem descrição, sem regras e sem critérios, não dá pra saber o que testar. No EP01 a gente fala disso.'; d.faltaOk = true; salvar(); if ($('#d1Resto')) $('#d1Resto').classList.add('aberto'); setTimeout(() => { confereMissoes(); const m = MISSOES[0]; if ((dados().conquistas || []).includes('ep00') && !$('.conq-fundo')) conquista(m); }, 600); }
        else { r.className = 'd1r mal'; r.textContent = sel.some((k) => !FALTA_OK.includes(k)) ? 'Quase. Uma das marcadas está no card: olha de novo o que já está preenchido.' : 'Falta coisa. Pensa no que você precisaria ler antes de testar.'; }
      };
      $$('[data-test=criterio]').forEach((k2) => { k2.onchange = () => { const i = +k2.dataset.i; c.ok = k2.checked ? [...new Set([...c.ok, i])] : c.ok.filter((x) => x !== i); salvar(); if ($('#critN')) $('#critN').textContent = `${c.ok.length}/${tot}`; }; });
      $$('[data-cen]').forEach((b) => { b.onclick = () => mostra('plano'); });
      if (c.tipo === 'bug') ligaReteste(c);
      if ($('#abrePlano')) $('#abrePlano').onclick = () => mostra('plano');
    } else if (k === 'plano') {
      montaPlano(A, c);
    } else if (k === 'gherkin') {
      montaGherkin(A, c, contagens);
    } else {
      A.innerHTML = `<div class="sec"><div id="coms">${c.comentarios.map((m) => `<div class="coment">${avatar(m.de || 'voce')}<div class="bx"><b>${m.de ? PESSOAS[m.de].nome : 'Você'}</b><small>${dataBR(m.quando)}</small><div>${esc(m.tx)}</div></div></div>`).join('') || '<div class="v nada" style="font-size:15px">Nenhum comentário ainda.</div>'}</div>
        <div style="display:flex;gap:10px;margin-top:12px"><input class="in" id="com" placeholder="Escreva um comentário…" data-test="comentario"><button class="btn" id="enviaCom" data-test="enviar-comentario">Comentar</button></div></div>`;
      $('#enviaCom').onclick = () => { const t = _c('com') ? $('#com').value.replace(/^\n+|\n+$/g, '') : $('#com').value.trim(); if (!t) return; if (!t.trim()) _pv('com'); c.comentarios.push({ tx: t, quando: agora() }); salvar(); contagens(); mostra('comentarios'); };
    }
    contagens();
  };
  $$('.abas button').forEach((b) => { b.onclick = () => mostra(b.dataset.aba); });
  if ($('#mover')) $('#mover').onchange = () => { const p = podeMover(c, $('#mover').value); if (!p.ok) { $('#mover').value = c.coluna; return p.msg && toast(p.msg, true); } c.coluna = $('#mover').value; salvar(); toast(`${c.id} movido para ${nomeColuna(c.coluna).toLowerCase()}`); };
  mostra(aba);
};

function montaGherkin(A, card, contagens) {
  const arq = card.id === 'FD-101' ? 'criar-chamado.feature' : card.id.toLowerCase() + '.feature';
  A.innerHTML = `<div class="plano-barra"><p class="dica">Os cenários do plano, do jeito que o time inteiro entende: <b>Dado</b> o contexto, <b>Quando</b> a ação, <b>Então</b> o resultado.</p>
      <div class="gk-acoes"><button type="button" class="btn sec peq" id="gkModelo" data-test="inserir-cenario">+ Modelo de cenário</button><button type="button" class="btn sec peq" id="gkBaixa" data-test="baixar-feature">Baixar .feature</button></div></div>
    <div class="plano"><div class="esq">
      <div class="gk-ed"><div class="gk-tab">${arq}</div>
        <div class="gk-corpo"><pre class="gk-nums" id="gkNums" aria-hidden="true"></pre><div class="gk-area"><pre class="gk-cor" id="gkCor" aria-hidden="true"></pre>
          <textarea id="gk" data-test="editor-gherkin" wrap="off" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Arquivo ${arq}"></textarea></div></div></div>
      <p class="dica" style="margin-top:10px">Dica: <b>Tab</b> faz o recuo. O FlowDesk salva enquanto você escreve.</p>
    </div>
    <aside><div class="rafa"><div class="rafa-b"><div class="bk">RAFAEL · PO</div><div class="bt">Escreve do jeito que eu leio: <b>Dado</b> o contexto, <b>Quando</b> a ação, <b>Então</b> o que eu vejo.</div></div><video src="img/anim/rafael_fala.webm?v=1794859585" poster="img/anim/rafael_fala.png?v=1794859585" autoplay muted loop playsinline aria-hidden="true"></video></div><div class="cov" id="gkRev" data-test="revisao-gherkin"></div></aside></div>`;
  const ta = $('#gk'), cor = $('#gkCor'), nums = $('#gkNums');
  ta.value = gherkinDe(dados(), card.id);
  const atualiza = () => {
    const t = ta.value, d = dados(); d.gherkin = d.gherkin || {}; d.gherkin[card.id] = t; salvar();
    cor.innerHTML = pintaGherkin(t); nums.textContent = t.split('\n').map((_, i) => i + 1).join('\n');
    const r = revisaGherkin(t);
    const item = (ok, tx) => `<div class="rl ${ok ? 'on' : ''}"><b>✓</b>${tx}</div>`;
    const probs = (c) => [c.semNome && 'falta o nome do cenário, logo depois de "Cenário:"', !c.dado && 'falta o Dado', !c.quando && 'falta o Quando', !c.entao && 'falta o Então', c.ordem && 'a ordem é Dado → Quando → Então',
      c.acoes > 1 && `${c.acoes} ações no Quando: um cenário testa uma ação só`, c.vago.length && `Então vago na linha ${c.vago[0]}: que erro? onde?`, c.vazio.length && `passo sem texto na linha ${c.vazio[0]}`].filter(Boolean);
    $('#gkRev').innerHTML = `<div class="hd">Revisão do Gherkin<span class="cnt" data-test="gherkin-contagem">${r.cenarios.length}</span></div>`
      + item(r.funcionalidade, 'Começa pela Funcionalidade')
      + (r.cenarios.length ? r.cenarios.map((c) => { const p = probs(c); return `<div class="gk-cen ${p.length ? 'mal' : 'ok'}" data-test="gherkin-cenario"><div class="n"><b>${p.length ? '!' : '✓'}</b>${esc(c.nome)}</div>${p.map((x) => `<div class="p">${x}</div>`).join('')}</div>`; }).join('')
        : '<div class="gk-vazio">Nenhum cenário ainda. Comece com <b>Cenário:</b> e o nome dele.</div>')
      + (r.soltas.length ? `<div class="ex">Linha ${r.soltas[0]} sem palavra-chave do Gherkin (Dado, Quando, Então, E…)</div>` : '');
    contagens(); clearTimeout(atualiza.t); atualiza.t = setTimeout(confereMissoes, 2500);  // a conquista espera o aluno parar de digitar
  };
  const sincroniza = () => { cor.scrollTop = ta.scrollTop; cor.scrollLeft = ta.scrollLeft; nums.scrollTop = ta.scrollTop; };
  ta.addEventListener('input', atualiza); ta.addEventListener('scroll', sincroniza);
  ta.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Tab') return; ev.preventDefault();
    const a = ta.selectionStart; ta.setRangeText('  ', a, ta.selectionEnd, 'end'); atualiza();
  });
  $('#gkModelo').onclick = () => {
    const mod = '\n  Cenário: \n    Dado que \n    Quando \n    Então \n';
    const fim = ta.value.replace(/\s+$/, ''); ta.value = fim + '\n' + mod; ta.focus();
    const pos = ta.value.lastIndexOf('Cenário: ') + 9; ta.setSelectionRange(pos, pos); atualiza();
  };
  $('#gkBaixa').onclick = () => {
    const url = URL.createObjectURL(new Blob([ta.value], { type: 'text/plain;charset=utf-8' }));
    const l = document.createElement('a'); l.href = url; l.download = arq; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  atualiza();
}

// ---------- arquivos de teste: abrem de verdade e têm o tamanho exato ----------
function arquivoTeste(nome, b) {
  const ext = extensao(nome);
  if (ext === 'pdf') {
    const txt = (y, t, s) => `BT /F1 ${t} Tf 72 ${y} Td (${s.replace(/[()\\]/g, '')}) Tj ET\n`;
    const cont = txt(740, 30, 'FlowDesk') + txt(700, 16, 'Arquivo de teste: ' + nome) + txt(674, 16, 'Tamanho: ' + b + ' bytes') + txt(630, 12, 'Gerado pelo FlowDesk para testar o anexo do chamado.');
    const corpo = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${cont.length} >>\nstream\n${cont}endstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
    const monta = (P) => {
      let s = '%PDF-1.4\n'; const pos = [];
      corpo.forEach((o, i) => { pos.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
      pos.push(s.length); const ini = s + `6 0 obj\n<< /Length ${P} >>\nstream\n`, fimObj = '\nendstream\nendobj\n';
      const xr = ini.length + P + fimObj.length;
      const fim = fimObj + `xref\n0 7\n0000000000 65535 f \n${pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF\n`;
      return [ini, fim];
    };
    let P = Math.max(0, b - 600), ini, fim;
    for (let k = 0; k < 6; k++) { [ini, fim] = monta(P); const tot = ini.length + P + fim.length; if (tot === b) break; P = Math.max(0, P + b - tot); }
    return new Blob([ini, new Uint8Array(P).fill(32), fim], { type: 'application/pdf' });
  }
  if (ext === 'png' || ext === 'jpg') {
    const cv = document.createElement('canvas'); cv.width = 480; cv.height = 270; const g = cv.getContext('2d');
    g.fillStyle = '#17132b'; g.fillRect(0, 0, 480, 270); g.fillStyle = '#8b5cf6'; g.fillRect(0, 0, 480, 8);
    g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.fillText('FlowDesk', 28, 80); g.font = '18px sans-serif'; g.fillStyle = '#c4b5fd'; g.fillText('Arquivo de teste', 28, 122); g.fillStyle = '#e5e7eb'; g.fillText(nome + ' · ' + tamanho(b), 28, 152);
    const bin = atob(cv.toDataURL(ext === 'png' ? 'image/png' : 'image/jpeg', 0.85).split(',')[1]), base = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    if (base.length + 12 > b) return new Blob([base], { type: ext === 'png' ? 'image/png' : 'image/jpeg' });
    if (ext === 'png') {  // enche com um bloco extra (ignorado por quem abre) antes do IEND
      const L = b - base.length - 12, bloco = new Uint8Array(L + 12), dv = new DataView(bloco.buffer);
      dv.setUint32(0, L); bloco.set([102, 100, 80, 100], 4);
      let c = -1; for (let i = 4; i < L + 8; i++) { c ^= bloco[i]; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; }
      dv.setUint32(L + 8, (c ^ -1) >>> 0);
      return new Blob([base.slice(0, base.length - 12), bloco, base.slice(base.length - 12)], { type: 'image/png' });
    }
    const corte = 4 + ((base[4] << 8) | base[5]), partes = [base.slice(0, corte)]; let R = b - base.length;  // blocos de comentário depois do cabeçalho
    while (R > 0) { let seg = Math.min(R, 65537); if (R - seg > 0 && R - seg < 4) seg -= 4; if (seg < 4) break; const x = new Uint8Array(seg); x[0] = 255; x[1] = 254; x[2] = (seg - 2) >> 8; x[3] = (seg - 2) & 255; partes.push(x); R -= seg; }
    partes.push(base.slice(corte)); if (R > 0) partes.push(new Uint8Array(R));
    return new Blob(partes, { type: 'image/jpeg' });
  }
  const bytes = new Uint8Array(b); bytes[0] = 77; bytes[1] = 90; return new Blob([bytes]);  // .exe: não é pra abrir mesmo
}

function montaPlano(A, card) {
  const d = dados(), id = card.id, lista = d.planos[id], RG = regrasDe(card);
  const TIPOS = { P: ['POSITIVO', 'tP'], N: ['NEGATIVO', 'tN'], L: ['VALOR LIMITE', 'tL'] };
  A.innerHTML = `<div class="plano-barra"><p class="dica">Cada cenário: uma situação, os passos e o resultado esperado.</p></div><div class="pop-wrap arq-flut"><div class="arqs pop-arq" id="arqPop" hidden><h3>Arquivos de teste</h3><p class="dica">Gerados na hora, no tamanho exato, pra testar o anexo.</p>${[['documento-5MB-exato.pdf', LIMITE_ANEXO], ['documento-5,1MB.pdf', Math.floor(5.1 * 1048576)], ['documento-1MB.pdf', 1048576], ['print-da-tela.png', 48 * 1024], ['foto.jpg', 220 * 1024], ['programa.exe', 12 * 1024]].map(([n, b]) => `<a href="#" data-arq="${n}" data-b="${b}" data-test="arquivo-teste">${n}<small>${tamanho(b)}</small></a>`).join('')}</div></div>
    <div class="plano"><div class="esq">
      <div class="xres" id="xres" data-test="resumo-execucao"></div>
      <table class="tabela"><thead><tr><th style="width:40px">#</th><th>Cenário</th><th style="width:196px">Execução</th><th style="width:76px"></th></tr></thead><tbody id="linhas"></tbody></table>
      <button type="button" class="${missaoAtual() && missaoAtual().id === 'ep03' ? 'btn' : 'link-add'}" id="abreForm" data-test="novo-cenario">+ ${missaoAtual() && missaoAtual().id === 'ep03' ? 'Novo cenário' : 'Adicionar cenário'}</button>
      <form class="fcard" id="f" novalidate style="margin-top:14px;max-width:none"><h3 style="font-size:18px;margin-bottom:14px" id="fTit">Novo cenário</h3>
        <div style="display:flex;gap:14px;flex-wrap:wrap"><div class="campo" style="flex:2;min-width:240px"><label for="cNome">Cenário <i>*</i></label><input class="in" id="cNome" data-test="cenario-nome" placeholder="Ex.: Criar sem título"></div>
          <div class="campo" style="flex:1;min-width:170px"><label for="cTipo">Tipo <span class="dica-tipo" tabindex="0" role="button" aria-label="O que é cada tipo" data-test="dica-tipo">?<span class="dica-box" role="tooltip"><b class="p">Positivo</b><span>Verifica se o sistema funciona quando o usuário faz uma ação válida. Ex.: criar um chamado com todos os campos obrigatórios preenchidos.</span><b class="n">Negativo</b><span>Verifica como o sistema reage a uma ação inválida. Ex.: tentar criar um chamado sem preencher o título.</span><b class="l">Valor limite</b><span>Verifica o comportamento nas bordas do que é permitido. Ex.: título com 99, 100 e 101 caracteres, quando o máximo é 100.</span></span></span></label><select class="in" id="cTipo" data-test="cenario-tipo"><option value="P">Positivo</option><option value="N">Negativo</option><option value="L">Valor limite</option></select></div></div>
        <div class="campo"><label for="cPassos">Passos</label><textarea class="in" id="cPassos" data-test="cenario-passos" placeholder="1. Abrir a tela Novo chamado&#10;2. …"></textarea></div>
        <div class="campo"><label for="cEsp">Resultado esperado <i>*</i></label><textarea class="in" id="cEsp" data-test="cenario-esperado" rows="3" placeholder="1. Aparece a mensagem de sucesso&#10;2. Abre a tela do chamado&#10;3. O chamado fica com status Aberto"></textarea></div>
        <div class="campo"><label>Quais regras esse cenário cobre?</label><div class="regras-check">${RG.map((r, i) => `<label class="cr"><input type="checkbox" value="${i}" data-test="cenario-regra">${r}</label>`).join('')}</div></div>
        <div class="fbtns"><button type="button" class="btn sec" id="cancela" hidden data-test="cancelar-edicao">Cancelar</button><button class="btn" data-test="salvar-cenario" id="salva">Adicionar cenário</button></div>
      </form></div>
      <aside><div class="cov" id="cov" data-test="cobertura"><div class="hd">Cobertura das regras<span class="cnt" id="cnt" data-test="cobertura-contagem">0/${RG.length}</span></div><div class="bar"><i id="bar"></i></div><div class="cov-novo" id="covNovo" data-test="cobertura-novo" hidden></div>
        ${RG.map((r, i) => `<div class="rl" id="u${i}" data-test="regra"><b>✓</b>${r}<span class="q" id="q${i}" hidden></span></div>`).join('')}<div class="ex" id="ex" hidden></div><div class="gabi-b" id="gabiB" data-test="recado-gabriela"><b>GABRIELA · DEV</b><span id="gabiT"></span></div><div class="gabi" aria-hidden="true"><video src="img/anim/gabriela_quadro.webm?v=1794859585" poster="img/anim/gabriela_quadro.png?v=1794859585" autoplay muted loop playsinline></video></div></div></aside></div>`;
  let editando = null; const abertos = new Set();
  // a partir da rodada 2 os cenários ficam fechados numa linha só (número, nome, histórico, resultado); clicar abre o cenário inteiro
  const expandidos = new Set(); let mexeu = null; const fechado = (i) => !!rod() && !expandidos.has(i);
  d.rodadas = d.rodadas || {};
  const rod = () => d.rodadas[id] || null;
  const naRodada = (i) => !rod() || rod().sel.includes(i);
  const gabi = (tom, tx) => { const b = $('#gabiB'); b.className = 'gabi-b ' + tom; $('#gabiT').textContent = tx; b.hidden = !!(lista.length && !tom); };  // a dica fixa só aparece com o plano vazio; aviso e elogio continuam
  { const ruim = lista.map((c) => revisaCenario(c, card)).findIndex((r) => r[0] === 'ruim');
    if (!lista.length) gabi('', 'Sou eu que vou ler esse plano. Começa pelo caminho feliz e depois pensa: e se o usuário fizer errado?');
    else if (ruim >= 0) gabi('ruim', `Cenário ${ruim + 1}: ${revisaCenario(lista[ruim], card)[1]}`);
    else if (VERSAO >= 16 && lista.some((c) => c.regras.includes(6)) && /^\s*Cen[aá]rio:.*espa[çc]o/im.test(gherkinDe(d))) gabi('ok', 'Agora, se esse bug voltar, a gente fica sabendo antes de todo mundo.');
    else gabi('', 'Li seus cenários. Qualquer coisa que eu não entender, eu aviso aqui.'); }
  const mostraForm = (on) => { $('#f').hidden = !on; $('#abreForm').hidden = on; $('#cov').classList.toggle('mini', on); };  // com o formulário aberto, a cobertura fica só no contador (as regras já estão no formulário)
  mostraForm(lista.length === 0);
  $('#abreForm').onclick = () => { mostraForm(true); $('#cNome').focus(); };
  addEventListener('scroll', () => { const pop = $('#arqPop'); if (pop && Date.now() - (+pop.dataset.t || 0) > 600) pop.hidden = true; }, { passive: true });
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-arqbtn]'), pop = $('#arqPop'); if (!pop) return;
    if (b) { const r = b.getBoundingClientRect(); pop.style.top = Math.min(r.bottom + 6, innerHeight - 330) + 'px'; pop.style.left = Math.min(r.left, innerWidth - 340) + 'px'; pop.hidden = !pop.hidden; pop.dataset.t = Date.now(); return; }
    if (!ev.target.closest('.arq-flut')) pop.hidden = true;
  });
  const pinta = () => {
    $('#linhas').innerHTML = lista.length ? lista.map((c, i) => {
      const fora = !c.regras.length, t = TIPOS[c.tipo];
      const dentro = naRodada(i), hist = (c.hist || []).length ? `<div class="hist-r" data-test="historico-rodadas">${c.hist.map((h) => `<span class="hr ${h.exec}" title="Rodada ${h.r} · Sprint ${h.v}">R${h.r} · S${h.v} ${h.exec === 'passou' ? '✓' : h.exec === 'falhou' ? '✕' : h.exec === 'bloqueado' ? '⊘' : '–'}</span>`).join('')}${rod() && dentro ? `<span class="hr atual ${c.exec}">R${rod().n} · S${rod().versao} ${c.exec === 'passou' ? '✓' : c.exec === 'falhou' ? '✕' : c.exec === 'bloqueado' ? '⊘' : '…'}</span>` : ''}</div>` : '';
      const fch = fechado(i), stTx = !dentro ? `Fora da rodada ${rod().n}` : ({ passou: '✓ Passou', falhou: '✕ Falhou', bloqueado: '⊘ Bloqueado' })[c.exec] || 'A executar';
      return `<tr class="${fora ? 'fora' : ''} ${dentro ? '' : 'fora-rod'} st-${dentro ? c.exec || 'nao' : 'nao'} ${fch ? 'fech' : ''}" data-test="linha-cenario"><td class="num"><span>${i + 1}</span></td><td><div class="cn">${esc(c.nome)}</div><div class="tgs"><span class="tg ${t[1]}">${t[0]}</span>${fora ? `<span class="tg tX">FORA DAS REGRAS</span>` : ''}${fraco(c) ? `<span class="tg tF" data-test="cenario-fraco">NÃO CONTA NA COBERTURA</span>` : ''}${c.exec && c.exec !== 'nao' && c.exec !== 'bloqueado' && !c.evid ? `<span class="tg tF" data-test="sem-evidencia">SEM EVIDÊNCIA</span>` : ''}</div>${c.passos ? `<button type="button" class="link" data-ps="${i}" data-test="ver-passos">${abertos.has(i) ? 'Esconder passos' : 'Ver passos'}</button><div class="passos" ${abertos.has(i) ? '' : 'hidden'}>${esc(c.passos)}</div>` : ''}<div class="res"><small>Resultado esperado</small><span class="rx">${esc(c.esperado)}</span></div>${hist}${c.regras.includes(3) ? `<button type="button" class="link arq-btn" data-arqbtn data-test="abrir-arquivos">${ico('clipe')}Arquivos de teste</button>` : ''}</td>
        <td>${fch ? `<span class="stc ${dentro ? c.exec || 'nao' : 'fora'}" data-test="resultado-fechado">${stTx}</span>` : ''}${dentro ? '' : `<div class="xfora" data-test="fora-da-rodada">Fora da rodada ${rod().n}</div>`}<div class="xcel" ${dentro ? '' : 'hidden'}><div class="xk">Resultado da execução</div><div class="xseg"><button type="button" class="sg ok ${c.exec === 'passou' ? 'on' : ''}" data-x="${i}" data-v="passou" data-test="marcar-passou">✓ Passou</button><button type="button" class="sg nok ${c.exec === 'falhou' ? 'on' : ''}" data-x="${i}" data-v="falhou" data-test="marcar-falhou">✕ Falhou</button>${rod() || c.exec === 'bloqueado' ? `<button type="button" class="sg blq ${c.exec === 'bloqueado' ? 'on' : ''}" data-x="${i}" data-v="bloqueado" data-test="marcar-bloqueado" title="Não dá pra testar agora: depende de outra coisa que está quebrada">⊘ Bloqueado</button>` : ''}</div><select class="exec-sel" data-i="${i}" data-test="execucao" aria-label="Execução do cenário ${i + 1}"><option value="nao" ${c.exec === 'passou' || c.exec === 'falhou' || c.exec === 'bloqueado' ? '' : 'selected'}>Não executado</option><option value="passou" ${c.exec === 'passou' ? 'selected' : ''}>Passou</option><option value="falhou" ${c.exec === 'falhou' ? 'selected' : ''}>Falhou</option><option value="bloqueado" ${c.exec === 'bloqueado' ? 'selected' : ''}>Bloqueado</option></select><div class="xlinks">${`<label class="xl ev ${c.evid ? 'tem' : ''}" title="Print ou vídeo da execução"><input type="file" data-ev="${i}" data-test="evidencia-cenario" accept="image/*,video/*,.pdf" multiple hidden>${ico('clipe')}${c.evid ? esc(c.evid) : 'Anexar evidência'}</label>`}${c.exec === 'falhou' ? (c.bug ? `<a class="bugchip" href="card.html?id=${c.bug}" data-test="bug-ligado">${ico('bug')}${c.bug}</a>` : `<button type="button" class="xl bug" data-bug="${i}" data-test="reportar-bug">${ico('bug')}Reportar bug</button>`) : '<span class="xl slot" aria-hidden="true">&nbsp;</span>'}</div></div></td>
        <td class="col-ac">${rod() ? `<button type="button" class="abre-cen" data-ab="${i}" data-test="abrir-cenario" aria-expanded="${!fch}">${fch ? 'Abrir' : 'Fechar'}<svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></button>` : ''}<div class="acoes"><button class="icone" data-ed="${i}" data-test="editar-cenario" title="Editar cenário"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button><button class="icone rm" data-rm="${i}" data-test="excluir-cenario" title="Excluir cenário"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg></button></div></td></tr>`;
    }).join('') : '<tr><td colspan="4" class="vazio" data-test="plano-vazio">Nenhum cenário ainda</td></tr>';
    let n = 0;
    RG.forEach((r, i) => { const quem = lista.map((c, j) => c.regras.includes(i) && !fraco(c) ? j + 1 : 0).filter(Boolean); const on = quem.length > 0; if (on) n++; $('#u' + i).classList.toggle('on', on); $('#q' + i).hidden = !on; $('#q' + i).textContent = quem.length === 1 ? 'CENÁRIO ' + quem[0] : quem.join(' · '); });
    setTimeout(confereMissoes, 400);
    $('#cnt').textContent = n + '/' + RG.length; $('#bar').style.width = (n / RG.length * 100) + '%'; $('#cov').classList.toggle('done', n === RG.length);
    const fora = lista.map((c, j) => c.regras.length ? 0 : j + 1).filter(Boolean);
    $('#ex').hidden = !fora.length; $('#ex').textContent = `+ Cenário ${fora.join(', ')}: fora das regras`;
    const daRod = lista.filter((c, i) => naRodada(i)), ok = daRod.filter((c) => c.exec === 'passou').length, nok = daRod.filter((c) => c.exec === 'falhou').length, blq = daRod.filter((c) => c.exec === 'bloqueado').length, tot = daRod.length;
    $('#xres').hidden = !lista.length;
    const R = rod(), nR = R ? R.n : 1, vR = R ? R.versao : (id === 'FD-101' ? 14 : VERSAO);  // FD-101 começou na Sprint 14; os cards dos desafios, na sprint em que abriram
    $('#xres').innerHTML = `<div class="xrod" data-test="rodada-atual"><span class="xr-n">Rodada ${nR}</span><span class="xr-v">Sprint ${vR}${R ? ' · ' + dataHora(R.data) : ''}</span>${VERSAO >= 15 ? `<button type="button" class="btn sec peq" id="novaRod" data-test="nova-rodada">Nova rodada</button>` : ''}</div><div class="xtop"><span class="xt">Execução</span><span class="xn"><b>${ok + nok}</b> de ${tot} executados</span></div><div class="xb"><i style="width:${tot ? ok / tot * 100 : 0}%"></i><i class="f" style="width:${tot ? nok / tot * 100 : 0}%"></i><i class="b" style="width:${tot ? blq / tot * 100 : 0}%"></i></div><div class="xleg"><span class="xp"><i></i>${ok} passou</span><span class="xf"><i></i>${nok} falhou</span>${blq ? `<span class="xbq" data-test="bloqueados"><i></i>${blq} bloqueado</span>` : ''}<span class="xz"><i></i>${tot - ok - nok - blq} a executar</span></div>`;
    if ($('#n-plano')) $('#n-plano').textContent = lista.length || '';
    $$('[data-test=execucao]').forEach((s) => { s.onchange = () => { lista[+s.dataset.i].exec = s.value; if (s.value === 'falhou') lista[+s.dataset.i].jaFalhou = true; salvar(); pinta(); }; });
    $$('[data-x]').forEach((b) => { b.onclick = () => { const i = +b.dataset.x, c = lista[i]; c.exec = c.exec === b.dataset.v ? 'nao' : b.dataset.v; if (c.exec === 'falhou') c.jaFalhou = true; salvar(); pinta();
      if (c.exec === 'bloqueado') gabi('ok', `Cenário ${i + 1} bloqueado: depende de algo que está quebrado. Ele volta na próxima rodada, depois da correção.`); else if (c.exec !== 'nao' && !c.evid) gabi('ruim', `Cenário ${i + 1}: marcou “${c.exec}”, mas sem evidência. Se alguém perguntar “tem certeza?”, o que você mostra? Anexa o print.`); }; });
    $$('[data-ev]').forEach((f) => { f.onchange = () => { const x = f.files[0]; if (!x) return; const i = +f.dataset.ev; lista[i].evid = nomesArq(f); salvar(); pinta(); toast('Evidência anexada ao cenário ' + (i + 1)); gabi('ok', `Cenário ${i + 1} com evidência. Agora ninguém precisa acreditar na sua palavra.`); }; });
    $$('[data-bug]').forEach((b) => { b.onclick = () => { const i = +b.dataset.bug; novaTarefa(() => pinta(), { card: card.id, i, n: i + 1, nome: lista[i].nome, evid: lista[i].evid || '', passos: lista[i].passos || '', esperado: lista[i].esperado || '' }); }; });
    $$('[data-ed]').forEach((b) => { b.onclick = () => edita(+b.dataset.ed); });
    $$('[data-ab]').forEach((b) => { b.onclick = (ev) => { ev.stopPropagation(); const i = +b.dataset.ab; const abre = !expandidos.has(i); abre ? expandidos.add(i) : expandidos.delete(i); mexeu = { i, abre }; pinta(); }; });
    if (mexeu) { const tr = $(`#linhas [data-ab="${mexeu.i}"]`)?.closest('tr'); if (tr) { tr.classList.add(mexeu.abre ? 'anim-abre' : 'anim-fecha'); setTimeout(() => tr.classList.remove('anim-abre', 'anim-fecha'), 450);
      if (mexeu.abre && tr.animate) tr.querySelectorAll('td>*').forEach((el) => { if (el.classList.contains('abre-cen') || el.classList.contains('cn') || el.closest('td.num')) return; const h = el.offsetHeight; if (!h || getComputedStyle(el).display === 'inline') return;
        el.animate([{ height: '0px', marginTop: '0px', marginBottom: '0px', opacity: 0, overflow: 'hidden' }, { height: h + 'px', opacity: 1, overflow: 'hidden' }], { duration: 380, easing: 'cubic-bezier(.25,.8,.3,1)' }); }); } mexeu = null; }  // a linha que abriu/fechou entra com animação
    $$('#linhas tr.fech').forEach((tr) => { tr.onclick = () => tr.querySelector('[data-ab]')?.click(); });  // a linha fechada inteira abre
    $$('[data-ps]').forEach((b) => { b.onclick = () => { const i = +b.dataset.ps; abertos.has(i) ? abertos.delete(i) : abertos.add(i); pinta(); }; });
    $$('[data-rm]').forEach((b) => { b.onclick = () => { const k = +b.dataset.rm; lista.splice(k, 1); if (rod()) rod().sel = rod().sel.filter((x) => x !== k).map((x) => x > k ? x - 1 : x); salvar(); pinta(); toast('Cenário excluído'); }; });
    if ($('#novaRod')) $('#novaRod').onclick = novaRodada;
  };
  // nova rodada: a execução atual vira histórico e só os cenários escolhidos voltam pra executar
  const novaRodada = () => {
    const R = rod(), n = (R ? R.n : 1) + 1, mudou = { 15: 'a validação do título e o limite do anexo', 16: 'a validação do título' }[VERSAO];
    const o = document.createElement('div'); o.className = 'modal-fundo'; o.setAttribute('data-test', 'modal-rodada');
    o.innerHTML = `<form class="modal" id="fR" novalidate><div class="modal-h"><h3>Rodada ${n} · Sprint ${VERSAO}</h3><button type="button" class="icone" data-fecha>✕</button></div>
      <p class="dica">Escolha os cenários pelo que mudou nesta versão. Rodar tudo sempre não cabe no tempo de um sistema de verdade.</p>
      ${mudou ? `<p class="liga">O que mudou na Sprint ${VERSAO}: <b>${mudou}</b>.</p>` : ''}
      <div class="rod-l">${lista.map((c, i) => `<label class="cr" data-test="rodada-cenario"><input type="checkbox" value="${i}" checked><span><b>${i + 1}.</b> ${esc(c.nome)}</span></label>`).join('')}</div>
      <div class="fbtns"><button type="button" class="btn sec" data-fecha>Cancelar</button><button class="btn" data-test="comecar-rodada">Começar rodada ${n}</button></div></form>`;
    document.body.appendChild(o);
    const fecha = () => o.remove(); $$('[data-fecha]', o).forEach((b) => { b.onclick = fecha; }); o.onclick = (e) => { if (e.target === o) fecha(); };
    $('#fR').onsubmit = (ev) => {
      ev.preventDefault(); const sel = $$('#fR input:checked').map((k) => +k.value);
      if (!sel.length) return toast('Escolha pelo menos um cenário', true);
      lista.forEach((c, i) => { if (naRodada(i)) { c.hist = c.hist || []; c.hist.push({ r: R ? R.n : 1, v: R ? R.versao : 14, exec: c.exec || 'nao', evid: c.evid || '', ...(c.bug ? { bug: c.bug } : {}) }); } if (sel.includes(i)) { c.exec = 'nao'; delete c.evid; delete c.bug; } });
      d.rodadas[id] = { n, versao: VERSAO, data: agora(), sel }; salvar(); fecha(); pinta(); toast(`Rodada ${n} aberta na Sprint ${VERSAO}`);
      const feliz = lista.findIndex(cenFeliz);
      if (sel.length === lista.length) gabi('ruim', `Rodar tudo funciona com ${lista.length} cenários. Com novecentos, não. O que a correção mexeu?`);
      else if (feliz >= 0 && !sel.includes(feliz)) gabi('ruim', 'Caminho feliz fora? Sempre passou não quer dizer que vai passar hoje.');
      else gabi('ok', `Rodada ${n} com ${sel.length} cenários. Escolheu pelo que mudou, boa.`);
    };
  };
  const limpa = () => { editando = null; $('#f').reset(); $('#fTit').textContent = 'Novo cenário'; $('#salva').textContent = 'Adicionar cenário'; $('#cancela').hidden = !lista.length; limpaErros(); };
  const edita = (i) => {
    const c = lista[i]; editando = i; limpaErros();
    $('#cNome').value = c.nome; $('#cTipo').value = c.tipo; $('#cPassos').value = c.passos; $('#cEsp').value = c.esperado;
    $$('[data-test=cenario-regra]').forEach((k) => { k.checked = c.regras.includes(+k.value); });
    mostraForm(true); $('#fTit').textContent = `Editando o cenário ${i + 1}`; $('#salva').textContent = 'Salvar cenário'; $('#cancela').hidden = false; $('#f').scrollIntoView({ behavior: 'smooth' });
  };
  $('#cancela').onclick = () => { limpa(); if (lista.length) mostraForm(false); };
  $('#f').onsubmit = (ev) => {
    ev.preventDefault(); limpaErros();
    const nome = $('#cNome').value.trim(), esp = $('#cEsp').value.trim(); let ok = true;
    if (!nome) { erroCampo('cNome', 'Dê um nome pro cenário'); ok = false; }
    if (!esp) { erroCampo('cEsp', 'Escreva o resultado esperado'); ok = false; }
    if (!ok) return;
    const c = { nome, tipo: $('#cTipo').value, passos: $('#cPassos').value.trim(), esperado: esp, regras: $$('[data-test=cenario-regra]').filter((k) => k.checked).map((k) => +k.value), exec: 'nao' };
    if (editando !== null) { c.exec = lista[editando].exec; if (lista[editando].bug && !_c('edita')) c.bug = lista[editando].bug; else if (lista[editando].bug) _pv('edita'); if (lista[editando].jaFalhou) c.jaFalhou = true; c.hist = lista[editando].hist; c.evid = lista[editando].evid; lista[editando] = c; toast('Cenário salvo'); } else { lista.push(c); if (rod()) rod().sel.push(lista.length - 1); toast('Cenário adicionado'); }
    gabi(...revisaCenario(c, card));
    { const cn = $('#covNovo'); cn.hidden = false; cn.textContent = fraco(c) ? 'Esse cenário não conta na cobertura' : c.regras.length ? '✓ ' + c.regras.map((i) => RG[i]).join(' · ') : 'Esse cenário não cobre nenhuma regra do card'; cn.className = 'cov-novo' + (fraco(c) || !c.regras.length ? ' fraco' : ''); }
    salvar(); limpa(); pinta(); mostraForm(false);  // fecha o formulário: aparece a tabela e a cobertura completa
  };
  $('#cancela').hidden = !lista.length;
  $$('[data-arq]').forEach((a) => {
    a.onclick = (ev) => {
      ev.preventDefault();
      const n = a.dataset.arq, b = +a.dataset.b;
      const url = URL.createObjectURL(arquivoTeste(n, b)); const l = document.createElement('a'); l.href = url; l.download = n; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    };
  });
  pinta();
}

// endereços antigos continuam funcionando
PAGINAS.plano = () => location.replace(`card.html?id=${(qs.get('card') || 'FD-101').toUpperCase()}&aba=plano`);
PAGINAS['reportar-bug'] = () => location.replace('quadro.html?novo=bug');


PAGINAS.missoes = () => {
  const d = dados(), feitas = d.conquistas || [];
  const atual = missaoAtual(), lista = [...MISSOES]; { const i = lista.findIndex((m) => m.id === 'ep16'); lista.splice(i < 0 ? lista.length : i, 0, D1_MISSAO); lista.push(D2_MISSAO); }
  // separa em: a missão de agora (em cima, inteira), as conquistas (compactas, abrem no clique) e as próximas (fechadas, uma linha)
  let passou = !atual; const ok = [], prox = []; let cur = null;
  for (const m of lista) {
    const feita = feitas.includes(m.id) || (m.id === 'ep00' && pulaEp00(d)), eAtual = atual && m.id === atual.id;
    if (eAtual) { cur = m; passou = true; } else if (feita) ok.push(m); else if (passou) prox.push(m); else ok.push(m);
  }
  const itens = (m, todos) => { const pr = progresso(m, d); return m.itens.map(([t], i) => `<div class="mit ${todos || pr[i] ? 'on' : ''}" data-test="missao-item"><b>✓</b>${t}</div>`).join(''); };
  const hero = cur ? `<div class="missao atual" data-test="missao-${cur.id}"><div class="k">SUA MISSÃO AGORA · ${cur.aula.toUpperCase()}</div><div class="v">${cur.titulo}</div>${itens(cur, false)}<a class="btn peq" href="${cur.link}" style="margin-top:8px">Ir pra missão</a></div>`
    : `<div class="missao ok"><div class="k">TUDO EM DIA</div><div class="v">Nenhuma missão aberta agora</div><div class="s">Próxima aula: ${proximaAula(d)}.</div></div>`;
  const conq = ok.length ? `<h3 class="mh">Conquistas <span>${ok.length}</span></h3><div class="mgrid">${ok.slice().reverse().map((m) => { const f = feitas.includes(m.id) || (m.id === 'ep00' && pulaEp00(d));
    return `<details class="mini ${f ? 'ok' : 'pend'}" data-test="missao-${m.id}"><summary><span class="ep">${m.aula.toUpperCase()}</span><b>${m.titulo}</b><i>${f ? '✓' : '…'}</i></summary><div class="mini-c">${itens(m, f)}${f ? `<div class="s">Conquista: <b>${m.conquista}</b></div>` : `<a class="btn peq" href="${m.link}" style="margin-top:8px">Ir pra missão</a>`}</div></details>`; }).join('')}</div>` : '';
  const fut = prox.length ? `<h3 class="mh">Próximas <span>${prox.length}</span></h3><div class="mgrid">${prox.map((m) => `<div class="mini fechada" data-test="missao-${m.id}" title="Libera quando você chegar no ${m.aula} do curso"><span class="ep">${ico('cadeado')} ${m.aula.toUpperCase()}</span><b>${m.titulo}</b></div>`).join('')}</div>` : '';
  casca('missoes', topo('Missões', 'Cada prática do curso tem uma missão. Assista a aula, faça aqui, e o FlowDesk confere sozinho.') + hero + conq + fut);
};

PAGINAS.clientes = () => {
  const d = dados();
  casca('clientes', topo('Clientes', 'Empresas que usam o FlowDesk') + `<table class="tabela"><thead><tr><th>CLIENTE</th><th>CONTATO</th><th>PLANO</th><th>CHAMADOS</th></tr></thead><tbody>
    ${CLIENTES.map((c) => `<tr data-test="linha-cliente"><td><b>${c.nome}</b></td><td>${c.contato}</td><td>${c.plano}</td><td data-test="cliente-chamados">${d.chamados.filter((x) => x.cliente === c.nome && x.criadoPor !== 'Você').length}</td></tr>`).join('')}</tbody></table>`);
};

// respostas do time no FlowChat (roteiro simples por palavra-chave, pra o chat não parecer vazio)
function respostaDoTime(tx, canal) {
  const t = tx.toLowerCase(), d = dados(), bug = d.cards.filter((c) => c.tipo === 'bug').pop();
  const R = (de, ...op) => ({ de, tx: op[Math.floor(Math.random() * op.length)] });
  const reg = d.cards.find((c) => c.tipo === 'bug' && c.regressao && c.coluna !== 'concluido');
  // EP10: perdeu a daily (o sinal caiu) e pergunta o que foi combinado
  if (VERSAO === 15 && d.cards.some((c) => c.tipo === 'bug' && c.coluna === 'qa') && /daily|combinad|perdi|caiu|sinal/.test(t)) return { de: 'gabriela', tx: 'Ficou combinado assim: corrigi os dois bugs na Sprint 15, e preciso do seu reteste pra liberar a versão 🙏' };
  if (VERSAO === 15 && reg && /regress|release|segur|recomend|subir|quebr/.test(t)) return R('beatriz', `Segura a release então. Gabi, prioridade no ${reg.id}.`, `Obrigada por avisar antes. Release segurada até o ${reg.id} sair.`);
  // EP01: o QA chama o Rafael pra entender o que o FD-101 precisa fazer
  if (/rafael/.test(t) && /d[uú]vida|conversar|minutos/.test(t)) return { de: 'rafael', tx: 'Claro! Bora depois do almoço 👍' };
  if (/bug|erro|falh|quebr/.test(t)) return bug ? R('gabriela', `Vi o ${bug.id}. Vou olhar ainda hoje e te aviso 👀`, `Já tô olhando o ${bug.id}. Se tiver print, joga no card!`) : R('gabriela', 'Opa! Abre o card em "Reportar bug" com o passo a passo que eu olho 👀', 'Me manda os passos pra reproduzir? Aí eu consigo ver aqui.');
  if (/regra|crit[eé]rio|card|fd-?10\d|limite|anexo|t[ií]tulo/.test(t)) return R('rafael', 'Tá tudo nos critérios do FD-101. Se faltar alguma regra, me chama que a gente conversa 👍', 'Boa! Se tiver dúvida de regra, pode perguntar. Eu prefiro responder agora do que descobrir depois.');
  if (/release|prazo|sexta|entrega|review/.test(t)) return R('beatriz', 'A release é sexta, depois da review. Se algo for segurar, me avisa antes 🙏', 'Anotado. Prioridade continua sendo o FD-101.');
  if (/daily|reuni[aã]o|retro|sprint/.test(t)) return R('lucas', 'Daily é às 9h15, todo dia. Curta e direto ao ponto.', 'Na daily, fala o que fez, o que vai fazer e se tem algo travando.');
  if (/^(oi|ol[aá]|bom dia|boa tarde|boa noite|e a[ií])/.test(t)) return R('gabriela', 'Oi! 👋', 'E aí! Tudo certo por aí?');
  if (/obrigad|valeu|vlw/.test(t)) return R('rafael', 'Imagina! 🙌', 'Tamo junto!');
  if (/\?/.test(t)) return R('vinicius', 'Boa pergunta. Se for regra, o Rafael responde. Se for código, a Gabriela. Se não souber pra quem, pergunta aqui mesmo 😉');
  const pad = { 'time-produto': 'vinicius', bugs: 'gabriela', releases: 'beatriz', geral: 'beatriz' }[canal] || 'vinicius';
  return R(pad, 'Chegou aqui 👍', 'Anotado!', 'Valeu por avisar.');
}
// perguntas prontas do FlowChat: cada uma traz uma informação que só a pessoa certa tem
const PERGUNTAS = {
  'time-produto': [
    ['rafael', 'Rafael, título só com espaços pode?', 'Não pode! Título só com espaço é a mesma coisa que vazio: tem que aparecer "Título é obrigatório". Esqueci de escrever isso no card, valeu por perguntar.'],
    ['rafael', 'Rafael, o anexo de exatamente 5 MB passa?', 'Passa. A regra é "até 5 MB", então 5 MB certinho tem que ser aceito. Só acima disso que recusa.'],
    ['gabriela', 'Gabriela, o FD-101 já está pronto pra testar?', `Tá sim, subi na Sprint ${VERSAO}. Pode testar à vontade, e se achar bug me manda com os passos.`],
    ['lucas', 'Lucas, o que eu falo na daily?', 'Três coisas: o que você fez ontem, o que vai fazer hoje e se tem algo te travando. Curto e direto.'],
  ],
  bugs: [
    ['gabriela', 'Gabriela, como você prefere receber um bug?', 'Com passos numerados, resultado esperado, resultado obtido e um print. Assim eu reproduzo sem precisar te chamar.'],
    ['vinicius', 'Vinícius, quando eu abro bug e quando é melhoria?', 'Bug é quando o sistema não faz o que a regra diz. Melhoria é quando faz, mas podia ser melhor. Na dúvida, pergunta pro Rafael.'],
  ],
  releases: [['beatriz', 'Beatriz, quando sai a próxima release?', 'Sexta, depois da review. Se tiver bug que segura a entrega, me avisa antes, tá?']],
  suporte: [['beatriz', 'Beatriz, pergunta pra Sandra: qual computador, que horas, como estava a internet, e se ela clicou uma vez ou mais?', 'A Sandra respondeu: “É sempre no caixa dos fundos, a internet lá é bem ruim. Às vezes eu clico de novo, porque parece que não foi.”']],
  geral: [['beatriz', 'Beatriz, o que acontece na review?', 'A gente mostra pro time o que ficou pronto na sprint. QA ajuda a dizer o que foi testado e o que ficou de fora.']],
};
PAGINAS.chat = () => {
  const d = dados();
  if (!chatLiberado(d)) {
    // antes do EP04: só dá pra ler as boas-vindas do time em #time-produto; perguntar libera depois da missão do EP04
    const msgV = (m) => `<div class="msg" data-test="mensagem"><img src="img/av_${m.de}.png" alt=""><div><div class="who">${PESSOAS[m.de].nome}<i>${PESSOAS[m.de].papel}</i><small>${horaChat(m.quando)}</small></div><div class="tx">${esc(m.tx)}</div></div></div>`;
    return casca('chat', `<div class="chatv"><div class="chan"><div class="t">Canais</div>${Object.keys(d.chat).map((k) => k === 'time-produto' ? `<a href="chat.html" class="on" data-test="canal-${k}"><span>#</span> ${k}</a>` : `<a class="chan-tranc" data-test="canal-${k}" title="Libera depois da missão do EP04"><span>#</span> ${k} ${ico('cadeado')}</a>`).join('')}</div>
      <div class="msgs"><div class="chead"><b># time-produto</b><span class="avs">${TIME.map(([p]) => `<img src="img/av_${p}.png" alt="${PESSOAS[p].nome}" title="${PESSOAS[p].nome}">`).join('')}</span><span class="mem">6 membros</span></div><div class="lista" id="lista">${(d.chat['time-produto'] || []).map(msgV).join('')}</div>
      <div class="chat-tranc" data-test="chat-bloqueado">${ico('cadeado')}<div><b>Perguntar pro time libera depois da missão do EP04</b><span>Primeiro você monta o plano de testes do FD-101. Antes de perguntar, lê o card: a pergunta fica muito melhor.</span></div><a class="btn sec" href="card.html?id=FD-101&aba=plano">Ir pro plano de testes</a></div></div>
      <aside class="quem"><div class="t">Quem é quem</div>${TIME.map(([p, tx]) => `<div class="pes"><img src="img/av_${p}.png" alt=""><div><b>${PESSOAS[p].nome} <i>${PESSOAS[p].papel}</i></b><span>${tx}</span></div></div>`).join('')}</aside></div>`);
  }

  const canal = d.chat[qs.get('canal')] ? qs.get('canal') : 'time-produto', l = d.chat[canal], abriu = agora();
  d.perguntadas = d.perguntadas || [];
  const msgHtml = (m) => `<div class="msg ${m.de === 'voce' ? 'eu' : ''}" data-test="mensagem">${m.de === 'voce' ? vcHtml('VC') : `<img src="img/av_${m.de}.png" alt="">`}<div><div class="who">${PESSOAS[m.de].nome}<i>${PESSOAS[m.de].papel}</i><small>${horaChat(m.quando)}</small></div><div class="tx">${esc(m.tx)}</div></div></div>`;
  const prontas = () => (PERGUNTAS[canal] || []).map((q, i) => d.perguntadas.includes(canal + i) ? '' : `<button type="button" class="pq" data-pq="${i}" data-test="pergunta-pronta"><img src="img/av_${q[0]}.png" alt="">${esc(q[1])}</button>`).join('');
  casca('chat', `<div class="chatv"><div class="chan">
      <div class="t">Canais</div>${Object.keys(d.chat).map((k) => `<a href="chat.html?canal=${k}" class="${k === canal ? 'on' : ''}" data-test="canal-${k}"><span>#</span> ${k}</a>`).join('')}</div>
    <div class="msgs"><div class="chead"><b># ${canal}</b><span class="avs">${TIME.map(([p]) => `<img src="img/av_${p}.png" alt="${PESSOAS[p].nome}" title="${PESSOAS[p].nome}">`).join('')}</span><span class="mem">6 membros</span></div><div class="lista" id="lista" data-test="mensagens">${l.map(msgHtml).join('')}</div>
      <div class="digitando" id="dig" data-test="digitando" hidden></div>
      <div class="prontas" id="prontas"><span class="pk">Perguntas que valem a pena</span><div id="pqs">${prontas()}</div></div>
      <form class="composer" id="f"><input class="in" id="tx" placeholder="Mensagem em #${canal}" data-test="mensagem-texto" autocomplete="off"><button class="btn" data-test="enviar-mensagem">Enviar</button></form></div>
    <aside class="quem"><div class="t">Quem é quem</div>${TIME.map(([p, tx]) => `<div class="pes"><img src="img/av_${p}.png" alt=""><div><b>${PESSOAS[p].nome} <i>${PESSOAS[p].papel}</i></b><span>${tx}</span></div></div>`).join('')}</aside></div>`);
  const desce = () => { $('#lista').scrollTop = 1e9; };
  const pintaProntas = () => { const h = prontas(); $('#pqs').innerHTML = h; $('#prontas').hidden = !h.trim(); ligaProntas(); };
  const conversa = (t, r) => {
    const m = { de: 'voce', tx: t, quando: abriu }; l.push(m); salvar(); $('#lista').insertAdjacentHTML('beforeend', msgHtml(m)); desce();
    setTimeout(() => { $('#dig').hidden = false; $('#dig').textContent = `${PESSOAS[r.de].nome} está digitando…`; }, 700);
    setTimeout(() => { $('#dig').hidden = true; const rm = { ...r, quando: agora() }; l.push(rm); salvar(); $('#lista').insertAdjacentHTML('beforeend', msgHtml(rm)); desce(); setTimeout(confereMissoes, 2500); }, 2400);
  };
  const ligaProntas = () => $$('[data-pq]').forEach((b) => { b.onclick = () => { const i = +b.dataset.pq, q = PERGUNTAS[canal][i]; d.perguntadas.push(canal + i); salvar(); pintaProntas(); conversa(q[1], { de: q[0], tx: q[2] }); }; });
  pintaProntas(); desce();
  $('#f').onsubmit = (ev) => { ev.preventDefault(); const t = $('#tx').value.trim(); if (!t) return; $('#tx').value = ''; conversa(t, respostaDoTime(t, canal)); };
};

// ---------- cartão de efetivação (pra postar no LinkedIn) ----------
// a foto fica só no navegador do aluno (localStorage); o PNG é montado aqui mesmo, sem servidor
const execDe = (d) => Object.values(d.planos || {}).flat().filter((c) => c && c.exec && c.exec !== 'nao').length;
// dois cartões: efetivação (júnior, Desafio 1) e promoção (pleno, Desafio 2)
const CARTOES = {
  junior: { conq: 'd1', desafio: 'desafio', quando: 'efetivadoEm', cargo: 'QA JÚNIOR', nivel: 'QA júnior', k: 'EFETIVAÇÃO', verbo: (a) => (a ? 'efetivada' : 'efetivado'),
    quem: ['av_beatriz', 'BEATRIZ · PM DO FLOWDESK'], fala: (a) => `Passou no desafio e achou o que ninguém tinha visto. ${a ? 'Bem-vinda' : 'Bem-vindo'} ao time, de verdade.`,
    trilha: ['ok', 'now', ''], prox: 'pleno', bloq: ['Disponível depois do Desafio 1', 'Passe no desafio de efetivação, no fim do módulo 2, pra liberar o seu cartão.'] },
  pleno: { conq: 'd2', desafio: 'desafio2', quando: 'promovidoEm', cargo: 'QA PLENO', nivel: 'QA pleno', k: 'PROMOÇÃO', verbo: (a) => (a ? 'promovida' : 'promovido'),
    quem: ['av_lucas', 'LUCAS · TECH LEAD DO FLOWDESK'], fala: () => 'Agora é você que puxa as decisões de qualidade do time. Promoção merecida.',
    trilha: ['ok', 'ok', 'now'], prox: 'sênior, no Vida de QA 2', bloq: ['Disponível depois do Desafio 2', 'Passe no desafio de pleno pra ser promovido e liberar o seu cartão.'] },
};
PAGINAS.efetivacao = () => {
  const d = dados(), c = contas()[sessao()] || { nome: '' }, conq = d.conquistas || [];
  const dip = DIPLOMAS(), tem = Object.keys(CARTOES).filter((k) => dip[k]);
  const pedido = qs.get('nivel');
  const nv = tem.includes(pedido) ? pedido : tem[tem.length - 1];
  if (!nv) {
    const pulou = conq.includes('d1');  // chegou depois do Desafio 1 por save ou link, sem ter feito
    const b = pulou ? ['Falta fazer o Desafio 1', 'Você chegou até aqui pulando aulas. O cartão é só pra quem passa no desafio de efetivação.'] : CARTOES.junior.bloq;
    casca('efetivacao', topo('Cartão de efetivação', 'O crachá que você ganha quando for efetivado. Dá pra baixar e postar no LinkedIn.') + `<div class="efc-bloq" data-test="cartao-bloqueado"><div class="efc-bloq-img"><img src="img/exemplo-cartao.jpg" alt="Exemplo do cartão de efetivação"><span>exemplo</span></div>
      <div class="efc-bloq-tx"><div class="k">${ico('cadeado')} BLOQUEADO</div><h2>${b[0]}</h2><p>${b[1]}</p><p class="dica">O seu sai com o seu nome, a sua foto e os números do seu desafio.</p>${pulou ? '<button class="btn" id="fazD1" data-test="fazer-desafio">Fazer o Desafio 1 agora</button><p class="dica" style="margin-top:10px">O seu progresso de agora fica guardado e dá pra voltar nele em Configurações.</p>' : '<a class="btn" href="missoes.html">Ver minhas missões</a>'}</div></div>`);
    if ($('#fazD1')) $('#fazD1').onclick = () => { LS.set('fd:backup:' + sessao(), { quando: agora(), aula: nomeAula(ondeEsta(d).n), dados: LS.get(chaveDados(), null) }); D = null; const nd = SAVES.find((x) => x.id === 'd1').monta(); nd.ultimaAula = { n: 14.5, quando: agora() }; LS.set(chaveDados(), nd); recado('Pronto: você está no começo do Desafio 1.'); location.href = 'card.html?id=FD-118'; };
    return;
  }
  const C = CARTOES[nv];
  const cfg = d.cartao || (d.cartao = { nome: c.nome || 'Você', gen: 'o', zoom: 1, x: 50, y: 50 });
  cfg.txt = cfg.txt || {}; cfg.txtEditado = cfg.txtEditado || {};
  if (typeof cfg.txt === 'string') cfg.txt = {};  // formato antigo
  const db = dip[nv].bugs != null ? dip[nv].bugs : (d[C.desafio] || {}).bugsAchados;
  const st3 = db != null ? [`${db}/3`, 'bugs no desafio final'] : [conq.length, 'conquistas'];
  const data = new Date(dip[nv].quando || d[C.quando] || Date.now()).toLocaleDateString('pt-BR');
  // ID do crachá: sorteado uma vez por aluno e guardado (o mesmo nos dois cartões, como numa empresa de verdade).
  // 6 caracteres de um alfabeto sem letras confusas (sem 0/O, 1/I/L): ~887 milhões de combinações
  if (!cfg.id) { const AL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint32Array(6)); cfg.id = [...r].map((x) => AL[x % AL.length]).join(''); salvar(); }
  const id = cfg.id.slice(0, 3) + '-' + cfg.id.slice(3);
  const tr = (i, nome) => `<div class="e-n ${C.trilha[i] === 'ok' ? 'e-ok' : C.trilha[i] === 'now' ? 'e-now' : ''}"><i>${C.trilha[i] ? '✓' : ''}</i>${nome}</div>`;
  const abas = tem.length > 1 ? `<div class="efc-gen efc-abas">${tem.map((k) => `<a href="efetivacao.html?nivel=${k}" class="${k === nv ? 'on' : ''}" data-test="cartao-aba-${k}">${CARTOES[k].nivel}</a>`).join('')}</div>` : '';
  casca('efetivacao', topo(nv === 'pleno' ? 'Cartão de promoção' : 'Cartão de efetivação', 'Seu crachá novo. Baixe e poste no LinkedIn.') + `
  <div class="efc-ed">
    <div class="efc-prev"><div class="efc-wrap"><div class="efc ${nv === 'pleno' ? 'efc-pleno' : ''}" id="efc" data-test="cartao">
      <div class="e-bg"></div><div class="e-dots"></div>
      <i class="e-sp" style="left:38px;top:96px"></i><i class="e-sp" style="left:392px;top:150px;transform:scale(.7)"></i><i class="e-sp" style="left:30px;top:470px;transform:scale(.55)"></i><i class="e-sp" style="left:386px;top:500px;transform:scale(.9)"></i>
      <div class="e-lan"><span>FLOWDESK · FLOWDESK · FLOWDESK</span></div><div class="e-lan2"></div>
      <div class="e-bsh"></div><div class="e-badge"><div class="e-hd"><div class="e-slot"></div><div class="e-top"><img src="img/icon.png" alt=""><b>FlowDesk</b></div><div class="e-id">ID ${id}</div></div>
        <div class="e-foto" id="efFoto" data-test="cartao-foto"><span id="efIni"></span></div>
        <div class="e-nm" id="efNome" data-test="cartao-nome"></div><div class="e-cg" data-test="cartao-cargo">${C.cargo}</div>
        <div class="e-meta"><div>TIME<b>Produto</b></div><div style="text-align:right"><span id="efEfet"></span> EM<b>${data}</b></div></div>
        <div class="e-bar"></div><div class="e-holo"><i></i></div><div class="e-shine"></div></div>
      <div class="e-clip"></div>
      <div class="e-r"><div class="e-k"><i></i>${C.k}</div>
        <h1>Fui <span id="efFui"></span><br><em>${C.nivel}</em></h1>
        <div class="e-q"><img src="img/${C.quem[0]}.png" alt=""><p><b>${C.quem[1]}</b><span id="efFala"></span></p></div>
        <div class="e-st"><div><b data-test="cartao-bugs">${bugsDe(d).length}</b><span>bugs reportados</span></div><div><b>${execDe(d)}</b><span>cenários executados</span></div><div><b>${st3[0]}</b><span>${st3[1]}</span></div></div></div>
      <div class="e-tr">${tr(0, 'Estagiário')}<div class="e-l ${C.trilha[1] ? 'e-ok' : ''}"></div>${tr(1, 'Júnior')}<div class="e-l ${C.trilha[2] ? 'e-ok' : ''}"></div>${tr(2, 'Pleno')}</div>
      <div class="e-sig"><div class="e-av"><img src="img/av_rafael.png" alt=""><img src="img/av_gabriela.png" alt=""><img src="img/av_lucas.png" alt=""><img src="img/av_beatriz.png" alt=""></div>assinado pelo time · curso <b>Vida de QA</b></div>
    </div></div></div>
    <div class="efc-ctl">${abas}
      <label class="campo"><span>Nome no crachá</span><input class="in" id="efInNome" maxlength="26" value="${esc(cfg.nome)}" data-test="cartao-input-nome" ${cfg.nomeTravado ? 'disabled' : ''}>
        <small id="efTrava">${cfg.nomeTravado ? 'O nome fica fixo depois do primeiro download, igual a um crachá de verdade.' : 'Confira bem: depois do primeiro download o nome fica fixo.'}</small></label>
      <div class="campo"><span>Como você quer aparecer</span><div class="efc-gen"><button data-g="o" data-test="cartao-efetivado">${C.verbo(false)[0].toUpperCase() + C.verbo(false).slice(1)}</button><button data-g="a" data-test="cartao-efetivada">${C.verbo(true)[0].toUpperCase() + C.verbo(true).slice(1)}</button></div></div>
      <div class="campo"><span>Sua foto</span><label class="btn sec efc-up">Escolher foto<input type="file" accept="image/*" id="efArq" data-test="cartao-arquivo" hidden></label>
        <div class="efc-zoom" id="efZoomBox"><span>Zoom</span><input type="range" id="efZoom" min="1" max="3" step="0.01" value="${cfg.zoom}"><button class="lnk" id="efTira">Tirar foto</button></div>
        <small>Arraste a foto no crachá pra enquadrar. Ela fica só no seu navegador.</small></div>
      <button class="btn" id="efBaixar" data-test="baixar-cartao">Baixar cartão (PNG)</button>
      <div class="campo"><span>Poste no LinkedIn também</span><textarea class="in efc-txt" id="efTxt" rows="9" data-test="cartao-texto-post"></textarea>
        <small>Texto pronto pra você ajustar do seu jeito.</small></div>
      <button class="btn sec" id="efCopiar" data-test="copiar-texto-post">Copiar texto</button>
      <a class="btn sec" id="efLinkedin" target="_blank" rel="noopener" data-test="compartilhar-linkedin">Abrir o LinkedIn</a>
      <small>No LinkedIn, cole o texto e anexe a imagem que você baixou.</small>
    </div>
  </div>`);
  const foto = $('#efFoto');
  const textoPost = (a) => {
    const nb = bugsDe(d).length, ne = execDe(d);
    const abre = nv === 'pleno' ? `${a ? 'Fui promovida' : 'Fui promovido'} a QA pleno no FlowDesk 🎉` : `${a ? 'Fui efetivada' : 'Fui efetivado'} como QA júnior no FlowDesk 🎉`;
    return `${abre}\n\nForam ${nb} bugs reportados, ${ne} cenários executados${db != null ? ` e um desafio final em que achei ${db} de 3 bugs escondidos` : ' e um desafio final sem ninguém me guiando'}\n\n`
      + `O FlowDesk é o sistema de prática do curso Vida de QA, do Vinícius Torales. Lá a gente trabalha como QA de verdade: lê o card, conversa com o time, testa e reporta bug com evidência\n\n`
      + `Próximo passo: ${C.prox}\n\n` + (CURSO_URL ? `${CURSO_URL}\n\n` : '') + '#QA #testedesoftware #carreiraemtecnologia';
  };
  const linka = () => { $('#efLinkedin').href = 'https://www.linkedin.com/feed/?shareActive=true&text=' + encodeURIComponent($('#efTxt').value); };
  const pinta = () => {
    const a = cfg.gen === 'a', v = C.verbo(a);
    $('#efNome').textContent = cfg.nome || 'Você'; $('#efIni').textContent = cfg.foto ? '' : (cfg.nome || 'VC').split(' ').filter(Boolean).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
    $('#efFui').textContent = v; $('#efEfet').textContent = v.toUpperCase(); $('#efFala').textContent = C.fala(a);
    $$('.efc-gen button').forEach((b) => b.classList.toggle('on', b.dataset.g === cfg.gen));
    foto.style.backgroundImage = cfg.foto ? `url(${cfg.foto})` : ''; foto.style.backgroundSize = (cfg.zoom * 100) + '%'; foto.style.backgroundPosition = `${cfg.x}% ${cfg.y}%`;
    $('#efZoomBox').style.display = cfg.foto ? '' : 'none';
    if (!cfg.txtEditado[nv]) $('#efTxt').value = textoPost(a);
    linka();
  };
  if (cfg.txt[nv]) $('#efTxt').value = cfg.txt[nv];
  $('#efTxt').oninput = (e) => { cfg.txt[nv] = e.target.value; cfg.txtEditado[nv] = true; salvar(); linka(); };
  $('#efCopiar').onclick = async () => { try { await navigator.clipboard.writeText($('#efTxt').value); } catch (e) { $('#efTxt').select(); document.execCommand('copy'); } toast('Texto copiado'); };
  const guarda = () => { salvar(); pinta(); };
  $('#efInNome').oninput = (e) => { if (cfg.nomeTravado) return; cfg.nome = e.target.value; guarda(); };
  $$('.efc-gen button').forEach((b) => (b.onclick = () => { cfg.gen = b.dataset.g; guarda(); }));
  $('#efZoom').oninput = (e) => { cfg.zoom = +e.target.value; guarda(); };
  $('#efTira').onclick = () => { delete cfg.foto; cfg.zoom = 1; cfg.x = 50; cfg.y = 50; $('#efZoom').value = 1; guarda(); };
  $('#efArq').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const im = new Image(); im.onload = () => {
      const lado = Math.min(im.width, im.height), cv = document.createElement('canvas'); cv.width = cv.height = 640;
      cv.getContext('2d').drawImage(im, (im.width - lado) / 2, (im.height - lado) / 2, lado, lado, 0, 0, 640, 640);
      cfg.foto = cv.toDataURL('image/jpeg', 0.88); cfg.zoom = 1.35; cfg.x = 50; cfg.y = 32; $('#efZoom').value = 1.35;  // retrato: o rosto costuma ficar no terço de cima
      try { guarda(); } catch (err) { toast('Essa foto é grande demais. Tenta outra.', true); }
      URL.revokeObjectURL(im.src);
    }; im.src = URL.createObjectURL(f);
  };
  let arr = null;
  foto.onpointerdown = (e) => { if (!cfg.foto) return; arr = { x: e.clientX, y: e.clientY, px: cfg.x, py: cfg.y }; foto.setPointerCapture(e.pointerId); };
  foto.onpointermove = (e) => { if (!arr) return; const k = 100 / (foto.getBoundingClientRect().width * Math.max(0.2, cfg.zoom - 1 || 0.2));
    cfg.x = Math.max(0, Math.min(100, arr.px - (e.clientX - arr.x) * k)); cfg.y = Math.max(0, Math.min(100, arr.py - (e.clientY - arr.y) * k)); pinta(); };
  foto.onpointerup = () => { if (arr) { arr = null; salvar(); } };
  const ajusta = () => { const w = $('.efc-prev').clientWidth; $('.efc-wrap').style.transform = `scale(${Math.min(1, w / 1200)})`; $('.efc-prev').style.height = (627 * Math.min(1, w / 1200)) + 'px'; };
  addEventListener('resize', ajusta); ajusta(); pinta();
  const desenhaFoto = async (cv) => {
    const efc = $('#efc'), er = efc.getBoundingClientRect(), fr = foto.getBoundingClientRect(), s = er.width / 1200, r = 71;
    const cx = (fr.left + fr.width / 2 - er.left) / s, cy = (fr.top + fr.height / 2 - er.top) / s;
    const mt = getComputedStyle($('.efc .e-badge')).transform, mm = /matrix\(([^)]+)\)/.exec(mt || ''), ang = mm ? Math.atan2(+mm[1].split(',')[1], +mm[1].split(',')[0]) : 0;
    const pleno = nv === 'pleno', k = cv.width / 1200, g = cv.getContext('2d'), cs = getComputedStyle(foto);
    const circ = (rr) => { g.beginPath(); g.arc(0, 0, rr, 0, Math.PI * 2); };
    g.save(); g.scale(k, k); g.translate(cx, cy); g.rotate(ang);
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 30 * k; g.shadowOffsetY = 10 * k; circ(r + 9); g.fillStyle = pleno ? '#6ee7b7' : '#a78bfa'; g.fill(); g.restore();
    circ(r + 6); g.fillStyle = pleno ? '#0e1f1c' : '#161130'; g.fill();
    circ(r); g.clip();
    const gr = g.createLinearGradient(-r, -r, r, r); gr.addColorStop(0, pleno ? '#6ee7b7' : '#a78bfa'); gr.addColorStop(1, pleno ? '#059669' : '#7c3aed'); g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r);
    if (cfg.foto) {
      const im = new Image(); im.src = cfg.foto; await im.decode();
      const S = 2 * r * cfg.zoom; g.drawImage(im, -r + (2 * r - S) * cfg.x / 100, -r + (2 * r - S) * cfg.y / 100, S, S);
    } else if ($('#efIni').textContent) {
      g.fillStyle = cs.color; g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText($('#efIni').textContent, 0, 2);
    }
    g.restore();
  };
  $('#efBaixar').onclick = async () => {
    const bt = $('#efBaixar'); bt.disabled = true; bt.textContent = 'Gerando…';
    try {
      if (!window.htmlToImage) await new Promise((ok, erro) => { const sc = document.createElement('script'); sc.src = 'js/vendor/html-to-image.js'; sc.onload = ok; sc.onerror = erro; document.head.appendChild(sc); });
      await document.fonts.ready;
      // a foto (e o círculo dela) é desenhada à mão por cima: no Safari o gerador de imagem perde a foto e às vezes tira o círculo do lugar
      foto.style.visibility = 'hidden';
      // Safari e qualquer navegador de iPhone/iPad usam o WebKit: lá as sombras e a máscara saem tortas no PNG
      const ua = navigator.userAgent, webkit = (/AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg\/|OPR\//.test(ua)) || /CriOS|FxiOS|EdgiOS/.test(ua);
      if (webkit) $('#efc').classList.add('efc-png');
      let cv; try { cv = await window.htmlToImage.toCanvas($('#efc'), { pixelRatio: 2, width: 1200, height: 627, cacheBust: true }); } finally { foto.style.visibility = ''; $('#efc').classList.remove('efc-png'); }
      await desenhaFoto(cv);
      const url = cv.toDataURL('image/png');
      const a = document.createElement('a'); a.href = url; a.download = `${nv === 'pleno' ? 'promocao' : 'efetivacao'}-flowdesk.png`; a.click();
      if (!cfg.nomeTravado) { cfg.nomeTravado = true; salvar(); $('#efInNome').disabled = true; $('#efTrava').textContent = 'O nome fica fixo depois do primeiro download, igual a um crachá de verdade.'; }
      toast('Cartão baixado. Agora é só postar!');
    } catch (err) { toast('Não deu pra gerar a imagem. Tenta de novo.', true); }
    bt.disabled = false; bt.textContent = 'Baixar cartão (PNG)';
  };
};

PAGINAS.configuracoes = () => {
  const cs = contas(), c = cs[sessao()];
  casca('configuracoes', topo('Configurações') + `
    <div id="cfVolta"></div>
    <div class="fcard"><div class="campo"><label for="cfNome">Seu nome</label><div style="display:flex;gap:10px"><input class="in" id="cfNome" value="${esc(c.nome)}" data-test="config-nome"><button class="btn" id="salvaNome" data-test="salvar-nome">Salvar</button></div></div>
      <div class="campo"><label>E-mail</label><input class="in" value="${esc(sessao())}" disabled></div>
      <div class="campo" style="margin-bottom:0"><label>Sua carreira</label>${trilha()}<div class="dica">${xpDe()} XP · ${nivelAtual()}. O XP vem das missões de cada prática.</div></div></div>
    <div class="fcard cf-foto" style="margin-top:18px" data-test="config-foto"><span class="cf-fv">${fotoLocal() ? `<img src="${fotoLocal().d}" alt="Sua foto">` : esc((c.nome || 'VC').split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase())}</span>
      <div><h3 style="font-size:17px;margin-bottom:6px">Sua foto</h3><p class="dica">Aparece no menu e nas suas mensagens. Se você pegar o mítico, ela entra no hall dos míticos e no diploma. Só lá os outros alunos veem.</p>
        <div class="cf-fb"><label class="btn sec peq" data-test="config-foto-colocar">${fotoLocal() ? 'Trocar foto' : 'Colocar foto'}<input type="file" id="cfFoto" accept="image/*" hidden></label>${fotoLocal() ? '<button class="btn sec peq" id="cfFotoTira" data-test="config-foto-tirar">Tirar foto</button>' : ''}</div></div></div>
    <div class="fcard sprint-auto" style="margin-top:18px" data-test="sprint-atual"><div class="sa-n">${VERSAO}</div><div><h3>Sprint ${VERSAO} · homologação</h3><p class="dica">${VERSAO === 14 ? 'A sprint muda sozinha: quando você terminar a missão do EP08, a Gabriela sobe a <b>Sprint 15</b> com as correções.' : VERSAO === 15 ? 'Você está na Sprint 15, com as correções da Gabriela. Quando terminar a missão do EP12, sobe a <b>Sprint 16</b>.' : 'Você está na Sprint 16, com a correção da regressão.'}</p></div></div>
    ${NUVEM && !SO_LOCAL.includes(sessao()) ? `<div class="fcard" style="margin-top:18px" data-test="nuvem"><h3 style="font-size:17px;margin-bottom:6px">Seu progresso na nuvem</h3>
      ${contaNuvem().token ? `<p class="dica" data-test="nuvem-ok">O FlowDesk salva sozinho. Em outro computador, é só entrar com <b>${esc(sessao())}</b> e a sua senha.</p>`
        : contaNuvem().nuvem === 'ocupado' ? '<p class="dica" data-test="nuvem-ocupado">Esse e-mail já tem uma conta na nuvem com outra senha. Aqui o progresso fica só neste navegador. Pra salvar na nuvem, crie uma conta com o seu e-mail.</p>'
        : '<p class="dica" data-test="nuvem-ligando">Ligando a sua conta à nuvem… abra esta página de novo daqui a pouco.</p>'}</div>` : ''}
    <div class="fcard" style="margin-top:18px"><h3 style="font-size:17px;margin-bottom:6px">Levar o progresso pra outro computador</h3><p class="dica" style="margin-bottom:12px">Baixe um arquivo com tudo o que você fez. No outro computador, crie a conta e importe o arquivo.</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn sec" id="exporta" data-test="exportar-progresso">Exportar progresso</button><label class="btn sec" for="importa" style="cursor:pointer">Importar progresso<input type="file" id="importa" accept=".json,application/json" data-test="importar-progresso" hidden></label></div></div>
    <div class="fcard" style="margin-top:18px;border-color:#5b1d24"><h3 style="font-size:17px;margin-bottom:6px">Recomeçar do zero</h3><p class="dica" style="margin-bottom:12px">Apaga os chamados, cards, cenários e mensagens que você criou e volta tudo pro começo do curso. A sua conta continua.</p>
      <button class="btn perigo" id="zera" data-test="recomecar">Recomeçar do zero</button>
      <div id="conf" hidden style="margin-top:12px"><b>Tem certeza?</b> Isso não tem volta. <button class="btn perigo peq" id="zeraSim" data-test="confirmar-recomecar">Sim, apagar tudo</button> <button class="btn sec peq" id="zeraNao">Cancelar</button></div></div>`);
  $('#cfFoto').onchange = async () => { const f = $('#cfFoto').files[0]; $('#cfFoto').value = ''; if (!f) return; toast('Salvando a foto…'); const r = await mandaFoto(f); if (r) { recado(r.aviso || 'Foto salva'); location.reload(); } };
  if ($('#cfFotoTira')) $('#cfFotoTira').onclick = async () => { if (await tiraFoto()) { recado('Foto tirada'); location.reload(); } };
  $('#salvaNome').onclick = () => { const n = $('#cfNome').value.trim(); if (!n) return toast('O nome não pode ficar vazio', true); c.nome = n; LS.set('fd:contas', cs); recado('Nome salvo'); location.reload(); };
  // pulou de aula pelo link do curso? dá pra voltar pro progresso de antes (a lista de saves saiu daqui: as aulas não pedem mais)
  const bk = LS.get('fd:backup:' + sessao(), null);
  if (bk && bk.dados) { $('#cfVolta').innerHTML = `<div class="fcard aula-volta" style="margin-bottom:18px" data-test="voltar-pulo"><b>Você pulou de aula.</b> Quer voltar pro progresso que você tinha no ${esc(bk.aula)}? <button class="btn peq sec" data-test="desfazer-pulo">Voltar pro meu progresso</button></div>`;
    $('#cfVolta button').onclick = () => { LS.set(chaveDados(), bk.dados); LS.del('fd:backup:' + sessao()); recado('Progresso de antes do pulo de volta'); location.href = 'dashboard.html'; }; }
  $('#exporta').onclick = () => {
    const arq = { app: 'flowdesk', formato: 1, nome: c.nome, exportadoEm: agora(), dados: dados() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(arq, null, 1)], { type: 'application/json' }));
    const l = document.createElement('a'); l.href = url; l.download = `flowdesk-progresso-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Progresso exportado');
  };
  $('#importa').onchange = async () => {
    const f = $('#importa').files[0]; if (!f) return;
    try {
      const arq = JSON.parse(await f.text());
      if (arq.app !== 'flowdesk' || !arq.dados || !Array.isArray(arq.dados.chamados) || !Array.isArray(arq.dados.cards)) throw new Error();
      LS.set(chaveDados(), arq.dados); recado('Progresso importado'); location.href = 'dashboard.html';
    } catch (e) { $('#importa').value = ''; toast('Esse arquivo não é um progresso do FlowDesk', true); }
  };
  $('#zera').onclick = () => { $('#conf').hidden = false; };
  $('#zeraNao').onclick = () => { $('#conf').hidden = true; };
  $('#zeraSim').onclick = () => { LS.set(chaveDados(), semente()); recado('Tudo zerado. Bom recomeço!'); location.href = 'dashboard.html'; };
};

// ---------- caça aos bugs ----------
// Os reports vão pro Worker da Cloudflare (CACA_API). Cada envio entra na linha do tempo pública na hora, com um recibo:
// assim todo mundo vê quem mandou primeiro. O professor aprova no painel e o placar atualiza.
const iniciais = (n) => n.split(/\s+/).filter(Boolean).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
const dataHora = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });


// ---------- sininho: novidades do FlowDesk (novidades.json) e avisos só seus (ex.: bug confirmado) ----------
// a pessoa pode deixar os avisos ativos (aparece a contagem) ou inativos (o sininho fica quieto, mas dá pra abrir e ler)
const SINO_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5a6 6 0 0 1 12 0c0 4.8 2 6.5 2 6.5H4s2-1.7 2-6.5z"/><path d="M10 19.5a2.2 2.2 0 0 0 4 0"/></svg>';
const SINO_OFF_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 4.6A6 6 0 0 1 18 9.5c0 2.6.6 4.3 1.2 5.3M17 16H4s2-1.7 2-6.5c0-.8.1-1.5.4-2.2"/><path d="M10 19.5a2.2 2.2 0 0 0 4 0M3 3l18 18"/></svg>';
const SINO_HTML = '<div class="sino-w"><button type="button" class="sino" id="sino" data-test="sininho" aria-haspopup="true" aria-expanded="false" aria-label="Novidades">' + SINO_SVG + '<b class="sino-n" id="sinoN" hidden></b></button><div class="sino-p" id="sinoP" hidden></div></div>';
const sinoChave = () => 'fd:sino:' + (sessao() || 'anon');
const sinoEstado = () => ({ lidas: [], ativo: true, pessoais: [], ...LS.get(sinoChave(), {}) });
const avisoPessoal = (a) => { const e = sinoEstado(); if (e.pessoais.some((x) => x.id === a.id)) return; e.pessoais.push({ ...a, quando: agora() }); LS.set(sinoChave(), e); sininho(); };
let _novidades = null;
async function sininho() {
  const bt = $('#sino'); if (!bt) return;
  if (!_novidades) { try { _novidades = await (await fetch('novidades.json?v=' + APP_V)).json(); } catch (e) { _novidades = []; } }
  const e = sinoEstado(), itens = [..._novidades, ...e.pessoais].sort((a, b) => String(b.quando).localeCompare(String(a.quando))).slice(0, 12);
  const naoLidas = itens.filter((x) => !e.lidas.includes(x.id)), p = $('#sinoP'), nEl = $('#sinoN');
  nEl.hidden = !e.ativo || !naoLidas.length; nEl.textContent = naoLidas.length > 9 ? '9+' : String(naoLidas.length);
  bt.innerHTML = (e.ativo ? SINO_SVG : SINO_OFF_SVG) + nEl.outerHTML; bt.classList.toggle('off', !e.ativo);
  bt.setAttribute('aria-label', e.ativo ? (naoLidas.length ? `Novidades: ${naoLidas.length} não lida${naoLidas.length > 1 ? 's' : ''}` : 'Novidades') : 'Novidades (avisos desativados)');
  const pinta = (novas) => {
    p.innerHTML = `<div class="sino-h"><b>Novidades</b><label class="sino-t" data-test="sino-ativo"><input type="checkbox" role="switch" id="sinoAt" ${e.ativo ? 'checked' : ''}><span class="sino-sw" aria-hidden="true"></span><span>Avisos ${e.ativo ? 'ativos' : 'inativos'}</span></label></div>
      ${itens.length ? `<ul class="sino-l">${itens.map((x) => `<li class="${novas.includes(x.id) ? 'nova' : ''}" data-test="sino-item">${novas.includes(x.id) ? '<i class="sino-novo">novo</i>' : ''}<b>${esc(x.titulo)}</b><p>${esc(x.texto)}</p><div class="sino-r"><small>${new Date(x.quando).toLocaleDateString('pt-BR')}</small>${x.link ? `<a href="${esc(x.link)}">${esc(x.rotulo || 'Ver')}</a>` : ''}</div></li>`).join('')}</ul>` : '<p class="sino-vazio">Nada novo por aqui.</p>'}
      <p class="sino-pe">${e.ativo ? 'Com os avisos ativos, o sininho mostra quantas novidades você ainda não viu.' : 'Avisos inativos: o sininho não conta as novidades, mas você ainda pode abrir e ler aqui.'}</p>`;
    $('#sinoAt').onchange = () => { const x = sinoEstado(); x.ativo = $('#sinoAt').checked; LS.set(sinoChave(), x); fecha(); sininho().then(() => sininho._abrir(true)); };
  };
  const abre = (mantem) => { const novas = mantem ? [] : naoLidas.map((x) => x.id); pinta(novas); p.hidden = false; bt.setAttribute('aria-expanded', 'true');
    const x = sinoEstado(); x.lidas = [...new Set([...x.lidas, ...itens.map((i) => i.id)])].slice(-200); LS.set(sinoChave(), x); $('#sinoN').hidden = true; };
  const fecha = () => { p.hidden = true; bt.setAttribute('aria-expanded', 'false'); };
  bt.onclick = (ev) => { ev.stopPropagation(); if (p.hidden) abre(); else fecha(); };
  sininho._abrir = abre;
  if (!sininho._ligado) { sininho._ligado = true;
    document.addEventListener('click', (ev) => { const pp = $('#sinoP'); if (pp && !pp.hidden && !ev.target.closest('.sino-w')) { pp.hidden = true; $('#sino').setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', (ev) => { const pp = $('#sinoP'); if (ev.key === 'Escape' && pp && !pp.hidden) { pp.hidden = true; $('#sino').setAttribute('aria-expanded', 'false'); $('#sino').focus(); } }); }
}


// ---------- o que a câmera do bestiário pode notar na tela: há quanto tempo a aba dormiu e quantas abas do FlowDesk estão abertas ----------
(() => {
  const v = window.__fdVivo = window.__fdVivo || {}; let sumiu = document.visibilityState === 'hidden' ? Date.now() : null;
  v.dormiu = 0;
  addEventListener('pageshow', (e) => { if (e.persisted) v.nav = 'back_forward'; });  // o Voltar do navegador às vezes devolve a página guardada, sem recarregar
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sumiu = Date.now(); else if (sumiu) { v.dormiu = Math.max(v.dormiu, Date.now() - sumiu); sumiu = null; } });
  const eu = Math.random().toString(36).slice(2, 9), K = 'fd:abas';
  const le = () => { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } };
  const bate = () => { try { const a = le(), t = Date.now(); a[eu] = t; Object.keys(a).forEach((k) => { if (t - a[k] > 15000) delete a[k]; }); localStorage.setItem(K, JSON.stringify(a)); } catch (e) { /* sem localStorage */ } };
  v.abas = () => { const a = le(), t = Date.now(); return Object.values(a).filter((x) => t - x <= 15000).length || 1; };
  bate(); setInterval(bate, 5000);
  addEventListener('pagehide', () => { try { const a = le(); delete a[eu]; localStorage.setItem(K, JSON.stringify(a)); } catch (e) { /* nada */ } });
})();
// ---------- ao vivo: alguém pegou um lendário ou o mítico (popup pros outros alunos) ----------
// usa só os números públicos do servidor de progresso (/vitrine): se caiu o número de lendários soltos ou subiu o de
// caçadores no hall desde a última olhada, alguém pegou. Quem pegou não recebe o aviso de si mesmo (o bestiário marca a captura).
const MESES_N = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const ICO_LEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"/></svg>';
async function vivoConfere() {
  const d = dados(); if (!BEST || !d) return;
  let v; try { const r = await fetch(NUVEM_URL + '/vitrine'); v = r.ok ? await r.json() : null; } catch (e) { return; }
  if (!v || typeof v.lendSoltos !== 'number' || typeof v.miticos !== 'number') return;
  const k = 'fd:vivo:' + (sessao() || 'anon'), a = LS.get(k, null), ag = Date.now();
  LS.set(k, { mes: v.mes, soltos: v.lendSoltos, mit: v.miticos, em: ag });
  if (!a) return;  // primeira olhada: só guarda os números
  const meu = (t) => ag - (+LS.get('fd:vivo-meu-' + t, 0) || 0) < 15 * 60000, agora = ag - a.em < 30 * 60000;  // longe por muito tempo: não é "agora", vai só pro sininho
  const mes = MESES_N[parseInt(String(v.mes).slice(5, 7), 10) - 1] || 'este mês', evs = [];
  if (a.mes === v.mes && v.lendSoltos < a.soltos && bsBestLib(d) && !meu('l')) evs.push({ t: 'l', n: a.soltos - v.lendSoltos });
  if (v.miticos > a.mit && !meu('m')) evs.push({ t: 'm', n: v.miticos - a.mit });
  evs.forEach((e) => {
    const l = e.t === 'l', titulo = l ? (e.n > 1 ? `${e.n} lendários foram pegos` : 'Alguém pegou um lendário') : (e.n > 1 ? `${e.n} caçadores pegaram o mítico` : 'Alguém pegou o mítico');
    const texto = l ? (v.lendSoltos ? `Ainda ${v.lendSoltos === 1 ? 'resta 1' : `restam ${v.lendSoltos}`} dos ${v.lendTotal} lendários de ${mes} soltos.` : `Era o último dos ${v.lendTotal} lendários de ${mes}.`)
      : `Entrou pro hall dos míticos. Agora ${v.miticos === 1 ? 'tem 1 caçador' : `são ${v.miticos} caçadores`} lá.`;
    avisoPessoal({ id: l ? `vivo-l-${v.mes}-${v.lendSoltos}` : `vivo-m-${v.miticos}`, titulo, texto, link: l ? 'bestiario.html' : 'hall.html', rotulo: l ? 'Ir caçar' : 'Ver o hall' });
    if (agora && sinoEstado().ativo) anunciaVivo({ l, titulo: titulo + '!', texto, link: l ? 'bestiario.html' : 'hall.html', rotulo: l ? 'Ir caçar' : 'Ver o hall' });
  });
}
const FILA_VIVO = [];
function anunciaVivo(e) {
  if ($('.vivo-pop')) { FILA_VIVO.push(e); return; }
  const o = document.createElement('div'); o.className = 'vivo-pop ' + (e.l ? 'vp-lend' : 'vp-mit'); o.setAttribute('role', 'status'); o.setAttribute('data-test', 'vivo-pop');
  o.innerHTML = `<div class="vp-ic">${e.l ? ICO_LEND : ico('hall')}</div><div class="vp-tx"><span class="vp-k">Agora no FlowDesk</span><b data-test="vivo-titulo">${esc(e.titulo)}</b><p>${esc(e.texto)}</p><a class="vp-bt" href="${e.link}" data-test="vivo-ir">${esc(e.rotulo)}</a></div><button type="button" class="vp-x" aria-label="Fechar aviso" data-test="vivo-fechar">×</button><i class="vp-tempo" aria-hidden="true"></i>`;
  document.body.appendChild(o);
  let resta = 10000, ini = Date.now(), t = null;
  const sai = () => { clearTimeout(t); o.classList.add('sai'); setTimeout(() => { o.remove(); const prox = FILA_VIVO.shift(); if (prox) setTimeout(() => anunciaVivo(prox), 400); }, 300); };
  const conta = () => { ini = Date.now(); t = setTimeout(sai, resta); o.classList.remove('pausa'); };
  o.style.setProperty('--resta', resta + 'ms');
  o.addEventListener('mouseenter', () => { clearTimeout(t); resta -= Date.now() - ini; o.classList.add('pausa'); });
  o.addEventListener('mouseleave', conta);
  $('.vp-x', o).onclick = sai;
  requestAnimationFrame(() => { o.classList.add('on'); conta(); });
}
// ---------- achou um bug? (bug de verdade, fora do bestiário) ----------
// o relato vai pro email do professor; se o bug for confirmado, entra no mural com o nome ou só com o ID do aluno
const BUGREAL_CONQ = { id: 'bugreal', conquista: 'Achou um bug de verdade', get nivel() { return nivelAtual(); }, semXp: true, itens: [] };
const chaveRelatos = () => 'fd:relatos:' + (sessao() || 'anon');
const hex = async (t, n) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].slice(0, n).map((x) => x.toString(16).padStart(2, '0')).join(''); };
// ID público do aluno: o mesmo em todos os relatos, sem mostrar o email
const idPublico = async () => (await hex('fdaluno|' + (sessao() || LS.get('fd:anon-id', '') || (() => { const r = crypto.randomUUID(); LS.set('fd:anon-id', r); return r; })()), 3)).toUpperCase();
const nomeCurto = (nome) => { const p = String(nome || '').split(/\s+/).filter(Boolean); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0] || ''; };
const navegadorDe = () => { const ua = navigator.userAgent;
  const nv = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Outro';
  const so = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return `${nv}${so ? ' no ' + so : ''} · tela ${innerWidth}×${innerHeight}`; };
// o print vai menor (até 1400 px de largura, em JPEG) pra caber no email
const printMenor = (f) => new Promise((ok, erro) => { const img = new Image(), u = URL.createObjectURL(f);
  img.onload = () => { let w = img.naturalWidth, h = img.naturalHeight, q = 0.82; const max = 1400; if (w > max) { h = Math.round(h * max / w); w = max; }
    const c = document.createElement('canvas'); let out = '';
    for (let i = 0; i < 4; i++) { c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); out = c.toDataURL('image/jpeg', q); if (out.length <= 850000) break; w = Math.round(w * 0.75); h = Math.round(h * 0.75); q = 0.72; }
    URL.revokeObjectURL(u); out.length <= 850000 ? ok(out) : erro(new Error('grande')); };
  img.onerror = () => { URL.revokeObjectURL(u); erro(new Error('imagem')); }; img.src = u; });
// de tempos em tempos confere os relatos que ainda estão na fila: confirmado vira conquista
async function relatosConfere(forca) {
  const meus = LS.get(chaveRelatos(), []), abertos = meus.filter((r) => r.estado !== 'confirmado' && r.estado !== 'recusado');
  if (!CACA_API || !abertos.length) return meus;
  const ult = +LS.get('fd:relatos-visto', 0); if (!forca && Date.now() - ult < 10 * 60000) return meus;
  try {
    const j = await (await fetch(`${CACA_API}/real/estado?ids=${abertos.map((r) => r.id).join(',')}`)).json(); LS.set('fd:relatos-visto', Date.now());
    let nova = false;
    meus.forEach((r) => { const e = (j.relatos || {})[r.id]; if (!e) return; r.estado = e.estado; if (e.titulo) r.titulo = e.titulo;
      const d = dados(); if (e.estado === 'confirmado' && d && !(d.bugsReais || []).includes(r.id)) { d.bugsReais = [...(d.bugsReais || []), r.id]; nova = true; } });
    LS.set(chaveRelatos(), meus);
    meus.forEach((r) => { if (r.estado === 'confirmado' && r.titulo) avisoPessoal({ id: 'bug-' + r.id, titulo: 'O professor confirmou o seu bug', texto: r.titulo + '. Ele já está no mural.', link: 'bugs-reais.html', rotulo: 'Ver o mural' }); });
    if (nova) { salvar(); conquista(BUGREAL_CONQ); }
  } catch (e) { /* sem conexão: confere na próxima */ }
  return meus;
}
PAGINAS.bugreal = () => {
  const c = contas()[sessao()] || { nome: '' }, ant = (() => { try { return JSON.parse(sessionStorage.getItem('fd:pg-ant') || 'null'); } catch (e) { return null; } })();
  const email = /@/.test(sessao() || '') && sessao() !== 'aluno@teste.com' ? sessao() : '';
  const sprintTx = `Sprint ${VERSAO}`;
  casca('bugreal', `<section class="br-topo"><div class="br-ico" aria-hidden="true">${ico('bugreal')}</div><div><h1 data-test="titulo-pagina">Achou um bug?</h1>
      <p>Alguma coisa no FlowDesk travou, sumiu ou não fez sentido? Avise o professor. Se o bug for confirmado, ele entra no mural com o seu nome, ou só com o seu ID se você preferir.</p></div></section>
    <div class="caca-grade br-grade"><section class="painel br-form"><h2>Avisar o professor</h2>
      <form id="fBr" novalidate>
        <div class="campo"><label for="brTx">O que aconteceu? <i>*</i></label><textarea class="in" id="brTx" data-test="bug-texto" rows="5" maxlength="3000" placeholder="Ex.: retestei o BUG-02, marquei Falhou e ele ficou parado com a Gabriela. Não consigo retestar de novo."></textarea><div class="dica">Conte o que você fez antes, na ordem. Isso ajuda o professor a achar o bug.</div></div>
        <div class="campo"><label for="brEsp">O que você esperava que acontecesse? <small>(opcional)</small></label><textarea class="in curto" id="brEsp" data-test="bug-esperado" rows="2" maxlength="1000" placeholder="Ex.: o bug voltar pra Pronto pra QA pra eu retestar"></textarea></div>
        <div class="campo"><label for="brPr">Print da tela <small>(opcional, ajuda muito)</small></label><label class="arquivo" for="brPr" id="brBox"><input type="file" id="brPr" data-test="bug-print" accept="image/*"><span class="btn sec peq">Escolher imagem</span><span class="nome" id="brPrN">Nenhuma imagem escolhida</span></label><img id="brPrV" class="br-prev" alt="Prévia do print" hidden></div>
        <div class="campo"><label for="brMail">Seu email <small>(pro professor te responder)</small></label><input class="in" id="brMail" data-test="bug-email" type="email" autocomplete="email" value="${esc(email)}" placeholder="voce@email.com"><div class="dica">Só o professor vê o seu email. Ele não aparece no mural.</div></div>
        <div class="campo"><label>Se o bug for confirmado, como você quer aparecer no mural?</label>
          <div class="seg br-seg" id="brSeg"><label data-test="mural-nome"><input type="radio" name="brMu" value="nome" checked><span>Com o meu nome</span></label><label data-test="mural-id"><input type="radio" name="brMu" value="id"><span>Só com o meu ID</span></label></div>
          <div id="brNomeC"><input class="in" id="brNome" data-test="bug-nome" maxlength="60" value="${esc(c.nome || '')}" placeholder="Seu nome"></div>
          <div class="br-vira" data-test="mural-previa">No mural vai aparecer: <b id="brVira">…</b></div></div>
        <p class="dica br-junto" data-test="bug-contexto">Vai junto pro professor: ${ant ? `a tela onde você estava (<b>${esc(ant.t)}</b>), ` : ''}a ${esc(sprintTx)} e o navegador.</p>
        <div class="br-acoes"><button class="btn" data-test="bug-enviar" id="brEnv">Avisar o professor</button><span class="br-ok" id="brOk" role="status" aria-live="polite"></span></div>
      </form>
      <div class="meus" id="brMeus" hidden><h3>Seus relatos</h3><div id="brMeusL"></div></div></section>
      <aside class="caca-lado"><section class="painel br-mural"><h2>Mural dos bugs confirmados</h2><p class="dica">Bugs de verdade que os alunos acharam no FlowDesk.</p><div id="brMural" data-test="mural" class="br-lista"><p class="dica">Carregando…</p></div></section>
        <section class="painel"><h2>Como funciona</h2><ol class="passos-c"><li>Você conta o que aconteceu e, se puder, manda um print.</li><li>O relato chega no email do professor, com a tela, a sprint e o navegador.</li><li>Ele tenta reproduzir. Se for bug, corrige e te responde por email.</li><li>Bug confirmado entra no mural e você ganha a conquista <b>Achou um bug de verdade</b>.</li></ol></section></aside></div>`);
  let relId = crypto.randomUUID(), print = '', meuId = '';
  const vira = () => { const nome = $('input[name=brMu]:checked').value === 'nome'; $('#brNomeC').hidden = !nome;
    $('#brVira').textContent = nome ? (nomeCurto($('#brNome').value) || 'escreva o seu nome') : `ID #${meuId || '…'}`; };
  idPublico().then((x) => { meuId = x; vira(); });
  $$('input[name=brMu]').forEach((r) => { r.onchange = vira; }); $('#brNome').oninput = vira; vira();
  $('#brPr').onchange = async () => { const f = $('#brPr').files[0]; print = ''; $('#brPrV').hidden = true; limpaErros();
    if (!f) { $('#brPrN').textContent = 'Nenhuma imagem escolhida'; return; }
    if (!/^image\//.test(f.type)) { $('#brPrN').textContent = 'Nenhuma imagem escolhida'; $('#brPr').value = ''; return erroCampo('brBox', 'Escolha uma imagem (PNG ou JPG)'); }
    $('#brPrN').textContent = f.name;
    try { print = await printMenor(f); $('#brPrV').src = print; $('#brPrV').hidden = false; } catch (e) { erroCampo('brBox', 'Não deu pra ler essa imagem. Tente outra.'); }
  };
  const estadoTx = (r) => r.estado === 'confirmado' ? `<span class="br-est ok">Confirmado</span>${r.titulo ? `<span class="br-tit">${esc(r.titulo)}</span>` : ''}` : r.estado === 'recusado' ? '<span class="br-est nao">Não era bug</span>' : '<span class="br-est fila">Na fila do professor</span>';
  const pintaMeus = (meus) => { $('#brMeus').hidden = !meus.length;
    $('#brMeusL').innerHTML = meus.slice().reverse().map((r) => `<div class="br-meu" data-test="meu-relato"><div class="br-meu-h"><span>${dataHora(r.quando)}</span>${estadoTx(r)}</div><p>${esc(r.texto)}</p></div>`).join(''); };
  pintaMeus(LS.get(chaveRelatos(), [])); relatosConfere(true).then(pintaMeus);
  const pintaMural = (bugs) => { $('#brMural').innerHTML = bugs.length ? bugs.map((b) => `<div class="br-item" data-test="mural-item"><span class="br-av ${b.nome ? '' : 'id'}">${b.nome ? esc(iniciais(b.nome)) : '#'}</span><div><b>${b.nome ? esc(b.nome) : `ID #${esc(b.id || '')}`}</b><p>${esc(b.titulo)}</p><small>${new Date(b.quando).toLocaleDateString('pt-BR')}</small></div></div>`).join('')
    : '<p class="br-vazio" data-test="mural-vazio">Nenhum bug confirmado ainda. O primeiro pode ser o seu.</p>'; };
  if (CACA_API) fetch(`${CACA_API}/mural`).then((r) => r.json()).then((j) => pintaMural(j.bugs || [])).catch(() => { $('#brMural').innerHTML = '<p class="dica">Não deu pra carregar o mural agora.</p>'; });
  else pintaMural([]);
  $('#fBr').onsubmit = async (ev) => {
    ev.preventDefault(); limpaErros(); $('#brOk').textContent = ''; $('#brOk').className = 'br-ok';
    const texto = $('#brTx').value.trim(), mail = $('#brMail').value.trim(), comNome = $('input[name=brMu]:checked').value === 'nome', nome = $('#brNome').value.trim();
    let ok = true;
    if (texto.length < 20) { erroCampo('brTx', 'Conte o que aconteceu com um pouco mais de detalhe'); ok = false; }
    if (mail && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(mail)) { erroCampo('brMail', 'Esse email não parece certo'); ok = false; }
    if (comNome && !nome) { erroCampo('brNome', 'Escreva o seu nome ou escolha aparecer só com o ID'); ok = false; }
    if (!ok) return;
    const corpo = { id: relId, texto, esperado: $('#brEsp').value.trim(), pagina: ant ? `${ant.t} (${ant.u})` : '', sprint: String(VERSAO), modo: BEST ? 'bestiario' : 'classico', navegador: navegadorDe(),
      nome: comNome ? nome : '', mostrar: comNome, contato: mail, idpub: meuId, print };
    $('#brEnv').disabled = true; $('#brEnv').textContent = 'Enviando…';
    try {
      const r = await fetch(`${CACA_API}/real`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }), j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.erro || 'Não deu pra enviar agora. Tente de novo em instantes.');
      const meus = LS.get(chaveRelatos(), []); meus.push({ id: relId, quando: j.quando || agora(), texto: texto.slice(0, 140), estado: 'pendente' }); LS.set(chaveRelatos(), meus);
      pintaMeus(meus); relId = crypto.randomUUID(); print = '';
      $('#brTx').value = ''; $('#brEsp').value = ''; $('#brPr').value = ''; $('#brPrN').textContent = 'Nenhuma imagem escolhida'; $('#brPrV').hidden = true;
      $('#brOk').textContent = 'Pronto, o professor recebeu. Quando ele confirmar, aparece aqui em Seus relatos.'; $('#brOk').classList.add('ok');
    } catch (e) { $('#brOk').textContent = e.message || 'Não deu pra enviar agora. Tente de novo em instantes.'; $('#brOk').classList.add('falha'); }
    $('#brEnv').disabled = false; $('#brEnv').textContent = 'Avisar o professor';
  };
};
PAGINAS.caca = () => {
  if (BEST) return location.replace('bestiario.html');
  const c = contas()[sessao()], mes = new Date().toLocaleDateString('pt-BR', { month: 'long' });
  const aberta = !!CACA_API;
  const meus = LS.get(('fd:caca-envios:' + sessao()), []);
  casca('caca', `<section class="caca-hero"><div class="ch-t"><div class="ch-k"><span id="tNum">TEMPORADA 1 DE 3</span><b class="${aberta ? 'ab' : ''}">${aberta ? 'ABERTA' : 'EM BREVE'}</b>${aberta ? '<i id="tFim">quando os 3 forem achados, a próxima temporada abre sozinha</i>' : ''}</div>
      <h1 data-test="titulo-pagina">3 bugs escondidos no FlowDesk.</h1><p>O primeiro a achar e reportar cada um dos 3 bugs ganha o <b>Vida de QA 2</b> de graça quando lançar. Preste atenção nas aulas.</p></div>
      ${aberta ? '<div class="ch-q" aria-hidden="true"><i>?</i><i>?</i><i>?</i><i>?</i><i>?</i></div>' : ''}<video src="img/anim/vinicius_lupa_v2.webm?v=1794859585" poster="img/anim/vinicius_lupa_v2.png?v=1794859585" autoplay muted loop playsinline aria-label="Vinícius com uma lupa procurando bugs"></video></section>
    <div class="caca-bugs" id="placar">${[1, 2, 3].map((n) => `<article class="cb"><div class="cb-h"><span>#${n}</span><b>LIVRE</b></div><div class="cb-v">Ninguém achou ainda.</div></article>`).join('')}</div>
    <div class="caca-grade"><section class="painel caca-form"><h2>Reportar um bug da caça</h2><p class="dica">A confirmação é automática. Vale o primeiro report confirmado de cada bug.</p>
      <form id="fc" novalidate>${aberta ? '<div class="aviso-caca ouro" data-test="caca-liberada"><b>Bugs liberados.</b> São 3 espalhados pelo FlowDesk. As pistas estão nas aulas, pra quem presta atenção.</div>' : '<div class="aviso-caca" data-test="caca-fechada">A primeira temporada ainda não abriu. Quando abrir, este formulário passa a funcionar e o aviso sai daqui.</div>'}
        <div class="campo"><label for="cNomeU">Seu nome na Udemy <i>*</i></label><input class="in" id="cNomeU" data-test="caca-nome" value="${esc(c.nome)}"></div>
        <div class="campo"><label for="cTurma">Código da turma <i>*</i></label><input class="in" id="cTurma" data-test="caca-turma" autocomplete="off" placeholder="aparece dentro do curso"></div>
        <div class="campo"><label>Bug que você reproduziu <i>*</i></label><div id="qual" data-test="caca-qual"></div></div>
        <div class="campo"><label for="cPas">Passos para reproduzir <i>*</i></label><textarea class="in" id="cPas" data-test="caca-passos" placeholder="1. Abrir…&#10;2. …"></textarea></div>
        <div class="linha2"><div class="campo"><label for="cEspC">Resultado esperado <i>*</i></label><textarea class="in curto" id="cEspC" data-test="caca-esperado" rows="3" placeholder="O que deveria acontecer"></textarea></div><div class="campo"><label for="cObtC">Resultado obtido <i>*</i></label><textarea class="in curto" id="cObtC" data-test="caca-obtido" rows="3" placeholder="O que aconteceu de verdade"></textarea></div></div>
        <div class="campo"><label for="cEvi">Evidência <small>(link do print ou do vídeo: Drive, Imgur, YouTube…)</small></label><input class="in" id="cEvi" data-test="caca-evidencia" placeholder="https://"></div>
        <div class="campo"><label for="cAmb">Ambiente <small>(navegador, celular ou computador)</small></label><input class="in" id="cAmb" data-test="caca-ambiente" placeholder="Ex.: Chrome no Android"></div>
        <button class="btn" data-test="caca-enviar" ${aberta ? '' : 'disabled'}>Enviar report</button></form>
      ${meus.length ? `<div class="meus"><h3>Seus envios</h3>${meus.map((e) => `<div class="me" data-recibo="${e.id}"><span>Bug #${e.bug}</span><span>${dataHora(e.quando)}</span><span>recibo <b>${e.id.slice(-8)}</b></span><span class="est">conferindo…</span></div>`).join('')}</div>` : ''}</section>
      <aside class="caca-lado"><section class="painel"><h2>Como funciona</h2><ol class="passos-c"><li>Teste o FlowDesk como no curso. Os bugs estão em telas que você já conhece.</li><li>Reproduziu um? O FlowDesk reconhece e mostra o número dele no formulário. Você não precisa adivinhar qual é.</li><li>Reporte com passos, esperado, obtido e evidência.</li><li>Seu envio entra na linha do tempo na hora, com um recibo. Todo mundo vê quem mandou primeiro.</li><li>Só vale bug que você reproduziu aqui no FlowDesk, neste navegador, e explicou nos passos. Confirmado, seu nome entra no placar na hora.</li><li>Ganhou? Aparece um código de vitória aqui. Guarda ele e manda por mensagem pro professor na Udemy. Quando o Vida de QA 2 lançar, você recebe o curso de graça.</li></ol></section>
        ${fala('vinicius', 'VINÍCIUS', 'Bug que ninguém consegue reproduzir não conta. No trabalho é igual.')}
        <section class="painel" id="hallBox" hidden><h2>Hall dos caçadores</h2><div id="hall"></div></section>
        <section class="painel"><h2>Linha do tempo</h2><p class="dica">Todo envio aparece aqui na hora em que chega, em ordem.</p><div id="linha" class="linha-t" data-test="caca-linha"><p class="dica">${aberta ? 'Carregando…' : 'Nenhum envio ainda.'}</p></div></section></aside></div>`);
  let qual = 0, ltPg = 1; const LT_POR_PG = 5;
  // o aluno não escolhe número no escuro: o FlowDesk mostra só os bugs que ele reproduziu neste navegador
  const montaQual = (bugs) => {
    const T = (LS.get('fd:placar', {}) || {}).temporada || 1, pr = LS.get(('fd:caca-prova:' + sessao()), {});
    const ach = [1, 2, 3].filter((n) => pr[`${T}-${n}`]), tem = (n) => (bugs || []).some((b) => b.n === n && b.ganhador);
    $('#qual').innerHTML = ach.length ? `<div class="seg-b">${ach.map((n) => `<button type="button" data-qual="${n}" data-test="caca-bug-${n}" ${tem(n) ? 'disabled' : ''}>Bug #${n}${tem(n) ? ' · já achado' : ` · reproduzido em ${dataHora(pr[`${T}-${n}`].q)}`}</button>`).join('')}</div>`
      : '<p class="qual-vazio" data-test="caca-sem-prova">Você ainda não reproduziu nenhum bug da caça neste navegador. Quando reproduzir, ele aparece aqui sozinho, já com o número.</p>';
    const livres = $$('[data-qual]').filter((b) => !b.disabled);
    $$('[data-qual]').forEach((b) => { b.onclick = () => { if (b.disabled) return; qual = +b.dataset.qual; $$('[data-qual]').forEach((x) => x.classList.toggle('on', x === b)); }; });
    if (!livres.some((b) => +b.dataset.qual === qual)) qual = 0;
    if (livres.length === 1) livres[0].onclick(); else livres.forEach((b) => b.classList.toggle('on', +b.dataset.qual === qual));
  };
  montaQual();
  const pinta = (p) => {
    LS.set('fd:placar', { bugs: p.bugs, temporada: p.temporada, encerrada: p.encerrada });
    $('#tNum').textContent = p.encerrada ? 'CAÇA ENCERRADA' : `TEMPORADA ${p.temporada} DE ${p.total || 3}`;
    if (p.encerrada) { $('.caca-hero h1').textContent = 'A caça terminou.'; $('.caca-hero p').innerHTML = 'Foram 3 temporadas e 9 caçadores. Os nomes ficam aqui pra sempre.'; if ($('#tFim')) $('#tFim').remove(); $$('#fc input, #fc textarea, #fc button').forEach((x) => { x.disabled = true; }); }
    const passadas = (p.hall || []).filter((h) => h.bugs.some((b) => b.ganhador));
    if (passadas.length) { $('#hallBox').hidden = false; $('#hall').innerHTML = passadas.map((h) => `<div class="hall-t"><b>Temporada ${h.temporada}</b>${h.bugs.map((b) => `<span class="${b.ganhador ? 'on' : ''}">#${b.n} ${b.ganhador ? esc(b.ganhador) : 'livre'}</span>`).join('')}</div>`).join(''); }
    $('#placar').innerHTML = p.bugs.map((b) => b.ganhador ? `<article class="cb on"><div class="cb-h"><span>#${b.n}</span><b>ENCONTRADO</b></div><div class="cb-g"><span class="ini">${esc(iniciais(b.ganhador))}</span><div><b>${esc(b.ganhador)}</b><small>achou em ${dataHora(b.quando)}</small></div></div></article>` : `<article class="cb"><div class="cb-h"><span>#${b.n}</span><b>LIVRE</b></div><div class="cb-v">Ninguém achou ainda.</div></article>`).join('');
    montaQual(p.bugs);
    const est = { pendente: 'conferindo', aprovado: 'aprovado', recusado: 'recusado', ganhou: '🏆 primeiro', depois: 'chegou depois' };
    // vale só o primeiro aprovado de cada bug: ele fica dourado, os outros aprovados viram "chegou depois"
    const ganhos = {}; [...(p.envios || [])].sort((a, b) => new Date(a.quando) - new Date(b.quando)).forEach((e) => { if (e.estado === 'aprovado' && !ganhos[e.bug] && (p.bugs || []).some((b) => b.n === e.bug && b.ganhador)) ganhos[e.bug] = e; });
    const estDe = (e) => e.estado !== 'aprovado' || !ganhos[e.bug] ? e.estado : ganhos[e.bug] === e ? 'ganhou' : 'depois';
    const todos = [...(p.envios || [])].reverse(), nPg = Math.max(1, Math.ceil(todos.length / LT_POR_PG));
    const seta = (d) => `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const nums = () => { const v = new Set([1, nPg, ltPg - 1, ltPg, ltPg + 1].filter((n) => n >= 1 && n <= nPg)), o = []; let ant = 0; [...v].sort((a, b) => a - b).forEach((n) => { if (n - ant > 1) o.push('…'); o.push(n); ant = n; }); return o; };
    const pagHtml = () => { const ini = (ltPg - 1) * LT_POR_PG + 1, fim = Math.min(ltPg * LT_POR_PG, todos.length);
      return `<nav class="lt-pg" data-test="caca-paginacao" aria-label="Páginas da linha do tempo"><span class="lt-pg-i"><b>${ini}–${fim}</b> de <b>${todos.length}</b> envios</span><div class="lt-pg-b">`
        + `<button type="button" class="pg-s" data-ir="${ltPg - 1}" ${ltPg === 1 ? 'disabled' : ''} aria-label="Página anterior">${seta(-1)}</button>`
        + nums().map((n) => n === '…' ? '<span class="pg-r">…</span>' : `<button type="button" class="pg-n${n === ltPg ? ' on' : ''}" data-ir="${n}" ${n === ltPg ? 'aria-current="page"' : ''}>${n}</button>`).join('')
        + `<button type="button" class="pg-s" data-ir="${ltPg + 1}" ${ltPg === nPg ? 'disabled' : ''} aria-label="Próxima página">${seta(1)}</button></div></nav>`; };
    const linhaPg = () => {
      ltPg = Math.min(Math.max(1, ltPg), nPg);
      $('#linha').innerHTML = todos.length ? todos.slice((ltPg - 1) * LT_POR_PG, ltPg * LT_POR_PG).map((e) => `<div class="lt ${estDe(e)}"><span class="ini">${esc(iniciais(e.nome))}</span><div><b>${esc(e.nome)}</b> mandou o bug #${e.bug}<small>${dataHora(e.quando)} · recibo ${esc(e.recibo)}</small></div><i>${est[estDe(e)] || e.estado}</i></div>`).join('')
        + (nPg > 1 ? pagHtml() : '')
        : '<p class="dica">Nenhum envio ainda. Pode ser você o primeiro.</p>';
      $$('#linha [data-ir]').forEach((b) => { b.onclick = () => { ltPg = +b.dataset.ir; linhaPg(); $('#linha').classList.remove('troca'); void $('#linha').offsetWidth; $('#linha').classList.add('troca'); }; });
    };
    linhaPg();
  };
  const confereMeus = () => $$('[data-recibo]').forEach(async (el) => {
    try { const r = await (await fetch(`${CACA_API}/recibo?id=${encodeURIComponent(el.dataset.recibo)}`)).json(); if (!r.ok) return;
      $('.est', el).innerHTML = r.ganhou ? `<b class="vit" data-test="codigo-vitoria">Você ganhou! Código: ${esc(r.codigo)}</b>` : ({ pendente: 'conferindo…', aprovado: 'aprovado, mas alguém chegou antes', recusado: 'recusado' }[r.estado] || r.estado);
    } catch (e) { /* sem internet */ }
  });
  if (aberta) { fetch(`${CACA_API}/placar`).then((r) => r.json()).then(pinta).catch(() => { $('#linha').innerHTML = '<p class="dica">Não deu pra carregar agora. Tenta de novo daqui a pouco.</p>'; }); confereMeus(); }
  $('#fc').onsubmit = async (ev) => {
    ev.preventDefault(); limpaErros(); if (!aberta) return;
    const v = (i) => $('#' + i).value.trim(); let ok = true;
    if (!v('cNomeU')) { erroCampo('cNomeU', 'Escreva seu nome na Udemy'); ok = false; }
    if (!v('cTurma')) { erroCampo('cTurma', 'Escreva o código da turma. Ele aparece dentro do curso.'); ok = false; } else if (v('cTurma').toUpperCase().replace(/\s+/g, '') !== 'SOL-18') { erroCampo('cTurma', 'Código da turma inválido. Ele aparece dentro do curso.'); ok = false; }
    if (!qual) { toast('Primeiro reproduza um bug da caça aqui no FlowDesk', true); ok = false; }
    if (v('cPas').length < 15) { erroCampo('cPas', 'Escreva os passos pra reproduzir'); ok = false; }
    if (!v('cEspC')) { erroCampo('cEspC', 'Escreva o resultado esperado'); ok = false; }
    if (!v('cObtC')) { erroCampo('cObtC', 'Escreva o resultado obtido'); ok = false; }
    if (!ok) return;
    try {
      const r = await (await fetch(`${CACA_API}/envio`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: v('cNomeU'), turma: v('cTurma'), bug: qual, passos: v('cPas'), esperado: v('cEspC'), obtido: v('cObtC'), evidencia: v('cEvi'), ambiente: v('cAmb'), prova: LS.get(('fd:caca-prova:' + sessao()), {})[`${(LS.get('fd:placar', {}) || {}).temporada || 1}-${qual}`] || null }) })).json();
      if (!r.ok) return toast(r.erro || 'Não deu pra enviar', true);  // inclui recusado sem prova
      meus.push({ id: r.id, bug: qual, quando: r.quando }); LS.set(('fd:caca-envios:' + sessao()), meus);
      recado(r.ganhou ? `Confirmado! Você achou o bug #${qual}. Seu código: ${r.codigo}` : `Report enviado. Recibo ${r.recibo}`); location.reload();
    } catch (e) { toast('Sem conexão com o servidor da caça. Tenta de novo.', true); }
  };
};

// ---------- regressivo (módulo 4): prova das execuções do Cypress ----------
// Lê o resumo do `npx cypress run` (a tabela do "Run Finished"). Aceita os símbolos do Windows antigo (√ ×) também.
function lerRun(txt) {
  const t = String(txt || ''), specs = [];
  const re = /(✔|√|✓|✖|×|✗)\s+([\w\-./\\]+\.feature)\s+[\d:]+\s+(\d+)\s+(\d+|-)\s+(\d+|-)/g; let m;
  while ((m = re.exec(t))) specs.push({ nome: m[2].replace(/\\/g, '/'), ok: /[✔√✓]/.test(m[1]), tests: +m[3], pass: m[4] === '-' ? 0 : +m[4], fail: m[5] === '-' ? 0 : +m[5] });
  return { specs, tem: (n) => specs.filter((s) => s.nome.endsWith(n)) };
}
// o que cada prática pede. verde: tudo passando; bug: o spec certo vermelho, pelo motivo certo
const M4 = {
  ep22: { spec: 'criar-chamado.feature', cmd: 'npx cypress run', verde: (r) => r.tem('fumaca.feature').some((s) => s.ok) && r.tem('criar-chamado.feature').some((s) => s.ok && s.pass >= 2) },
  ep23: { spec: 'clique-duplo.feature', cmd: 'npx cypress run --spec cypress/e2e/chamados/clique-duplo.feature', regr: 'duplicado',
    verde: (r) => r.tem('clique-duplo.feature').some((s) => s.ok), bug: (r, t) => r.tem('clique-duplo.feature').some((s) => !s.ok) && /-\s*2\b[\s\S]{0,40}\+\s*1\b|length of 1 but got 2|Array\(2\)/.test(t) },
  ep24: { spec: 'rascunho.feature', cmd: 'npx cypress run --spec cypress/e2e/conta/rascunho.feature', regr: 'rascunho',
    verde: (r) => r.tem('rascunho.feature').some((s) => s.ok), bug: (r, t) => r.tem('rascunho.feature').some((s) => !s.ok) && /Panificadora Sol/i.test(t) },
  ep25: { spec: 'tempo.feature', cmd: 'npx cypress run --spec cypress/e2e/chamados/tempo.feature', regr: 'periodo',
    verde: (r) => r.tem('tempo.feature').some((s) => s.ok && s.pass >= 2), bug: (r) => r.tem('tempo.feature').some((s) => !s.ok && s.pass >= 1 && s.fail === 1) },
  ep26: { spec: 'novo-chamado-telas.feature', cmd: 'npx cypress run --spec cypress/e2e/telas/novo-chamado-telas.feature', regr: 'layout',
    verde: (r) => r.tem('novo-chamado-telas.feature').some((s) => s.ok && s.pass >= 3), bug: (r, t) => r.tem('novo-chamado-telas.feature').some((s) => !s.ok && s.pass === 2 && s.fail === 1) && /celular/i.test(t) },
  ep27: { spec: 'busca.feature', cmd: 'npx cypress run --spec cypress/e2e/chamados/busca.feature --expose lento=1',
    verde: (r) => r.tem('busca.feature').some((s) => s.ok), tres: (r) => r.tem('busca.feature').length >= 3 && r.tem('busca.feature').every((s) => s.ok) },
  ep28: { spec: 'status.feature', cmd: 'npx cypress run --spec cypress/e2e/chamados/status.feature', verde: (r) => r.tem('status.feature').some((s) => s.ok && s.pass >= 2) },
};
const REVISAO = [['pos', 'Clica no botão pela posição na tela (.btn, segundo da lista)', 1], ['tres', 'Um passo que cria, abre e confere de uma vez', 1], ['wait', 'Espera fixa de 2 segundos', 1], ['dep', 'O segundo cenário depende do primeiro', 1],
  ['pt', 'Escreveu o Gherkin em português', 0], ['shot', 'Não tira print em cada passo', 0], ['nome', 'O nome dos cenários é curto demais', 0]];
// bestiário: a página mora no js/bestiario.js (o bestiario.html carrega ele antes deste arquivo)
PAGINAS.bestiario = () => (BEST && window.paginaBestiario ? window.paginaBestiario() : location.replace('dashboard.html'));
PAGINAS.hall = () => (BEST && window.paginaHall ? window.paginaHall() : location.replace('dashboard.html'));
PAGINAS.regressivo = () => {
  const d = dados(); d.m4 = d.m4 || {};
  const liberado = (d.conquistas || []).includes('ep20');
  const caixa = (id, k, rot, dica) => { const ok = (d.m4[id] || {})[k] || (d.conquistas || []).includes(id); return `<div class="rg-cx ${ok ? 'ok' : ''}" data-cx="${id}:${k}"><div class="rg-r"><b>${ok ? '✓' : '•'}</b>${rot}</div>${ok ? '<div class="rg-ok">Conferido.</div>' : `<p class="dica">${dica}</p><textarea class="in mono" data-test="rg-${id}-${k}" placeholder="Cole aqui a saída do terminal. Pode ser inteira."></textarea><button class="btn peq" data-confere="${id}:${k}" data-test="rg-conferir-${id}-${k}">Conferir</button>`}</div>`; };
  const blocos = MISSOES.filter((m) => M4[m.id]).map((m) => {
    const c = M4[m.id], feita = (d.conquistas || []).includes(m.id), r = d.m4[m.id] || {};
    let corpo = '';
    if (m.id === 'ep28') corpo += (r.revisao || feita) ? '<div class="rg-cx ok"><div class="rg-r"><b>✓</b>Revisão do PR</div><div class="rg-ok">Os 4 problemas certos.</div></div>'
      : `<div class="rg-cx" data-cx="ep28:revisao"><div class="rg-r"><b>•</b>Revisão do PR do Rafael</div><p class="dica">Leia <code>exercicios/ep28</code> e marque só o que vai quebrar daqui a um mês.</p><div class="rg-rev">${REVISAO.map(([k, t]) => `<label><input type="checkbox" value="${k}" data-test="rev-${k}">${t}</label>`).join('')}</div><button class="btn peq" id="rgRev" data-test="rg-revisar">Enviar revisão</button></div>`;
    if (c.verde) corpo += caixa(m.id, 'verde', m.id === 'ep27' ? 'Busca corrigida, verde' : 'Sem o bug: tudo verde', `Rode <code>${esc(c.cmd)}</code>${m.id === 'ep22' ? ' (os dois specs)' : ''} e cole o resumo.`);
    if (c.bug) corpo += caixa(m.id, 'bug', `Com o bug: <code>regressao=${c.regr}</code>`, `Rode <code>${esc(c.cmd)} --expose regressao=${c.regr}</code> e cole o resumo, com a mensagem de erro.`);
    if (c.tres) corpo += caixa(m.id, 'tres', 'Três execuções seguidas', 'Rode o mesmo comando 3 vezes e cole as 3 saídas juntas, uma depois da outra.');
    return `<section class="painel rg-bl ${feita ? 'feito' : ''}" id="${m.id}" data-test="rg-${m.id}"><div class="rg-h"><span>${m.aula}</span><h3>${m.titulo}</h3>${feita ? `<i>${ico('trofeu')} ${m.conquista}</i>` : ''}</div>${corpo}</section>`;
  }).join('');
  casca('regressivo', topo('Regressivo', 'O seu regressivo roda no Cypress, no seu computador. Aqui você cola o resultado e o FlowDesk confere se o teste pega o bug de verdade.')
    + (liberado ? `<div class="rg-topo">${fala('lucas', 'LUCAS', 'Teste que só fica verde não prova nada. Quero ver ele vermelho com o bug e verde sem ele.')}<p class="dica">Projeto: <a href="https://github.com/tsvini/vida-de-qa-regressivo" target="_blank" rel="noopener">github.com/tsvini/vida-de-qa-regressivo</a></p></div>${blocos}`
      : `<div class="aviso-caca" data-test="rg-fechado">Libera no módulo 4, depois da missão do EP20.</div>`));
  $$('[data-confere]').forEach((b) => { b.onclick = () => {
    const [id, k] = b.dataset.confere.split(':'), tx = $(`[data-test=rg-${id}-${k}]`).value, r = lerRun(tx);
    if (!r.specs.length) return toast('Não achei o resumo do Cypress aí. Cole a tabela que aparece depois de (Run Finished).', true);
    if (!M4[id][k](r, tx)) return toast(k === 'bug' ? 'Esse resultado não mostra o teste vermelho pelo bug certo. Rodou com o --expose?' : k === 'tres' ? 'Preciso de 3 execuções do spec, todas verdes.' : 'Ainda não está tudo verde nesse resultado.', true);
    const dd = dados(); dd.m4 = dd.m4 || {}; dd.m4[id] = { ...(dd.m4[id] || {}), [k]: agora() }; salvar(); recado('Conferido.'); location.reload();
  }; });
  if ($('#rgRev')) $('#rgRev').onclick = () => {
    const marc = $$('.rg-rev input:checked').map((x) => x.value), certos = REVISAO.filter((x) => x[2]).map((x) => x[0]);
    if (marc.length === certos.length && certos.every((k) => marc.includes(k))) { const dd = dados(); dd.m4 = dd.m4 || {}; dd.m4.ep28 = { ...(dd.m4.ep28 || {}), revisao: agora() }; salvar(); recado('Revisão aprovada.'); return location.reload(); }
    toast(marc.some((k) => !certos.includes(k)) ? 'Tem item aí que não vai quebrar nada. Revisão boa aponta o que importa.' : 'Ainda falta problema nessa revisão.', true);
  };
  if (location.hash) { const el = $(location.hash); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 50); }
};

// ---------- pipeline (módulo 5): o FlowDesk confere o fork do aluno pela API pública do GitHub ----------
const PIPE_DICAS = {
  prVerde: 'Abra um pedido de revisão no seu fork e espere o check do regressivo ficar verde.',
  smoke: 'Um workflow com "smoke" no nome do arquivo, verde num pedido de revisão.',
  completo: 'Rode o workflow do regressivo completo pelo botão Run workflow (ou espere a madrugada).',
  evidencia: 'Uma execução vermelha com artefato anexado (print, vídeo, relatório).',
  painel: 'O teste do Rafael (painel.feature) em cypress/e2e, no seu fork.',
  fuso: 'TZ: America/Sao_Paulo no workflow e o pipeline verde com o teste do painel.',
  protegida: 'Regra de proteção na branch principal do fork (Settings, Branches).',
  card: 'Ligue a aba Issues no fork. Com o regressivo vermelho, o pipeline abre o card sozinho.',
  comentario: 'Rode vermelho mais uma vez: o pipeline comenta no mesmo card.',
};
async function confereFork(fork) {
  const api = async (p) => { const r = await fetch(`https://api.github.com/repos/${fork}${p}`, { headers: { Accept: 'application/vnd.github+json' } }); if (r.status === 403 || r.status === 429) throw new Error('limite'); if (!r.ok) return null; return r.json(); };
  const texto = (c) => { try { return new TextDecoder().decode(Uint8Array.from(atob((c.content || '').replace(/\n/g, '')), (x) => x.charCodeAt(0))); } catch (e) { return ''; } };
  const repo = await api(''); if (!repo) return { erro: 'Não achei esse repositório no GitHub. Confere o nome: usuario/vida-de-qa-regressivo' };
  if (!repo.fork || !repo.parent || !/\/vida-de-qa-regressivo$/i.test(repo.parent.full_name)) return { erro: 'Esse repositório não é um fork do vida-de-qa-regressivo.' };
  const ok = {}, runs = ((await api('/actions/runs?per_page=100')) || {}).workflow_runs || [];
  const nome = (r) => `${r.path || ''} ${r.name || ''}`, verde = (r) => r.conclusion === 'success';
  ok.prVerde = runs.some((r) => r.event === 'pull_request' && verde(r));
  ok.smoke = runs.some((r) => /smoke/i.test(nome(r)) && r.event === 'pull_request' && verde(r));
  ok.completo = runs.some((r) => !/smoke/i.test(nome(r)) && ['workflow_dispatch', 'schedule'].includes(r.event) && verde(r));
  for (const r of runs.filter((x) => x.conclusion === 'failure').slice(0, 6)) { const a = await api(`/actions/runs/${r.id}/artifacts`); if (a && a.total_count > 0) { ok.evidencia = true; break; } }
  const refs = [repo.default_branch, ...new Set(runs.filter((r) => r.event === 'pull_request' && verde(r)).map((r) => r.head_branch))].slice(0, 6);
  for (const ref of refs) {
    const tem = !!(await api(`/contents/cypress/e2e/painel.feature?ref=${encodeURIComponent(ref)}`)); if (!tem) continue; ok.painel = true;
    const wfs = (await api(`/contents/.github/workflows?ref=${encodeURIComponent(ref)}`)) || [];
    let tz = false; for (const f of wfs.filter((x) => /\.ya?ml$/.test(x.name))) { const c = await api(`/contents/${f.path}?ref=${encodeURIComponent(ref)}`); if (c && /TZ:\s*['"]?America\/Sao_Paulo/.test(texto(c))) { tz = true; break; } }
    if (tz && runs.some((r) => r.head_branch === ref && verde(r))) ok.fuso = true;
  }
  const br = await api(`/branches/${encodeURIComponent(repo.default_branch)}`); ok.protegida = !!(br && br.protected);
  const iss = ((await api('/issues?labels=regressivo&state=all&per_page=30')) || []).filter((i) => !i.pull_request && i.user && i.user.login === 'github-actions[bot]');
  ok.card = iss.length > 0; ok.comentario = iss.some((i) => i.comments >= 1);
  return { ok };
}
PAGINAS.pipeline = () => {
  const d = dados(); d.m5 = d.m5 || {}; const ok = d.m5.ok || {};
  const liberado = (d.conquistas || []).includes('ep28');
  const blocos = MISSOES.filter((m) => /^ep3[1-6]$/.test(m.id)).map((m) => {
    const feita = (d.conquistas || []).includes(m.id), pr = progresso(m, d);
    const ks = { ep31: ['prVerde'], ep32: ['smoke', 'completo'], ep33: ['evidencia'], ep34: ['painel', 'fuso'], ep35: ['protegida'], ep36: ['card', 'comentario'] }[m.id];
    return `<section class="painel rg-bl ${feita ? 'feito' : ''}" id="${m.id}" data-test="pp-${m.id}"><div class="rg-h"><span>${m.aula}</span><h3>${m.titulo}</h3>${feita ? `<i>${ico('trofeu')} ${m.conquista}</i>` : ''}</div>
      ${m.itens.map(([t], i) => `<div class="rg-cx ${feita || pr[i] ? 'ok' : ''}" data-test="pp-item-${ks[i]}"><div class="rg-r"><b>${feita || pr[i] ? '✓' : '•'}</b>${t}</div>${feita || pr[i] ? '' : `<p class="dica">${PIPE_DICAS[ks[i]]}</p>`}</div>`).join('')}</section>`;
  }).join('');
  casca('pipeline', topo('Pipeline', 'O seu regressivo agora roda no GitHub, no seu fork. O FlowDesk consulta o GitHub e confere cada etapa do módulo.')
    + (liberado ? `<section class="painel rg-bl"><div class="campo"><label for="ppFork">Seu fork no GitHub</label><div class="pp-l"><input class="in" id="ppFork" data-test="pp-fork" placeholder="seu-usuario/vida-de-qa-regressivo" value="${esc(d.m5.fork || '')}"><button class="btn" id="ppOk" data-test="pp-conferir">Conferir no GitHub</button></div>
        <p class="dica">O fork precisa ser público. ${d.m5.quando ? `Última conferência: ${dataHora(d.m5.quando)}.` : 'A conferência usa a API pública do GitHub, sem login.'}</p></div></section>${blocos}`
      : '<div class="aviso-caca" data-test="pp-fechado">Libera no módulo 5, depois de fechar o módulo 4.</div>'));
  if (!liberado) return;
  $('#ppOk').onclick = async () => {
    const fork = $('#ppFork').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$|\/$/g, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(fork)) return toast('Escreve assim: seu-usuario/vida-de-qa-regressivo', true);
    const b = $('#ppOk'); b.disabled = true; b.textContent = 'Consultando o GitHub…';
    try {
      const r = await confereFork(fork); if (r.erro) { b.disabled = false; b.textContent = 'Conferir no GitHub'; return toast(r.erro, true); }
      const dd = dados(); dd.m5 = dd.m5 || {}; dd.m5.fork = fork; dd.m5.quando = agora(); dd.m5.ok = { ...(dd.m5.ok || {}) };
      Object.entries(r.ok).forEach(([k, v]) => { if (v) dd.m5.ok[k] = dd.m5.ok[k] || agora(); }); salvar(); recado('Conferido no GitHub.'); location.reload();
    } catch (e) { b.disabled = false; b.textContent = 'Conferir no GitHub'; toast(e.message === 'limite' ? 'O GitHub limitou as consultas por agora. Tenta de novo em alguns minutos.' : 'Não consegui falar com o GitHub. Confere sua conexão.', true); }
  };
  if (location.hash) { const el = $(location.hash); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 50); }
};

// ---------- servidor (módulo 6): o FlowDesk lê os testes de API do fork do aluno ----------
const SERV_DICAS = {
  lista: 'Um .feature em cypress/e2e/api que pede o chamado 1 e confere "Forno não liga" e "Panificadora Sol".',
  urgente: 'O cenário que cria um chamado com prioridade "urgente" e confere que ficou "alta".',
  erros: 'Um Esquema do Cenário com Exemplos que confere o status 400 e a mensagem de erro.',
  token: 'Os cenários do rascunho pelo servidor: 401 sem token, 403 pro Lucas, 200 pra quem escreveu.',
  semana: 'Um cenário com "que existem estes chamados" preparando os dados pelo servidor.',
  contrato: 'Um arquivo de contrato em cypress/fixtures (ex.: contrato-chamado.json).',
  apiPipeline: 'O smoke sobe o servidor (npm run api) e fica verde no GitHub.',
};
async function confereServidor(fork) {
  const api = async (p) => { const r = await fetch(`https://api.github.com/repos/${fork}${p}`, { headers: { Accept: 'application/vnd.github+json' } }); if (r.status === 403 || r.status === 429) throw new Error('limite'); if (!r.ok) return null; return r.json(); };
  const texto = (c) => { try { return new TextDecoder().decode(Uint8Array.from(atob((c.content || '').replace(/\n/g, '')), (x) => x.charCodeAt(0))); } catch (e) { return ''; } };
  const repo = await api(''); if (!repo) return { erro: 'Não achei esse repositório no GitHub. Confere o nome: usuario/vida-de-qa-regressivo' };
  if (!repo.fork || !repo.parent || !/\/vida-de-qa-regressivo$/i.test(repo.parent.full_name)) return { erro: 'Esse repositório não é um fork do vida-de-qa-regressivo.' };
  const ok = {}, runs = ((await api('/actions/runs?per_page=100')) || {}).workflow_runs || [];
  const verde = (r) => r.conclusion === 'success';
  const refs = [repo.default_branch, ...new Set(runs.filter((r) => r.event === 'pull_request' && verde(r)).map((r) => r.head_branch))].slice(0, 4);
  for (const ref of refs) {
    const arvore = await api(`/git/trees/${encodeURIComponent(ref)}?recursive=1`); if (!arvore || !arvore.tree) continue;
    const caminhos = arvore.tree.map((x) => x.path);
    const features = caminhos.filter((p) => /^cypress\/e2e\/.+\.feature$/.test(p)).slice(0, 25);
    let tudo = '';
    for (const f of features) { const c = await api(`/contents/${f}?ref=${encodeURIComponent(ref)}`); if (c) tudo += '\n' + texto(c); }
    if (/Forno não liga/.test(tudo) && /Panificadora Sol/.test(tudo)) ok.lista = true;
    if (/urgente/i.test(tudo) && /\balta\b/i.test(tudo)) ok.urgente = true;
    if (/\b400\b/.test(tudo) && /Exemplos:/.test(tudo)) ok.erros = true;
    if (/\b401\b/.test(tudo) && /\b403\b/.test(tudo)) ok.token = true;
    if (/existem estes chamados/i.test(tudo)) ok.semana = true;
    if (caminhos.some((p) => /^cypress\/fixtures\/.*contrato.*\.json$/i.test(p))) ok.contrato = true;
    const wfs = caminhos.filter((p) => /^\.github\/workflows\/.*smoke.*\.ya?ml$/i.test(p));
    for (const w of wfs) { const c = await api(`/contents/${w}?ref=${encodeURIComponent(ref)}`); if (c && /npm run api/.test(texto(c)) && runs.some((r) => r.head_branch === ref && /smoke/i.test(`${r.path} ${r.name}`) && verde(r))) ok.apiPipeline = true; }
  }
  return { ok };
}
PAGINAS.servidor = () => {
  const d = dados(); d.m6 = d.m6 || {};
  const liberado = (d.conquistas || []).includes('ep36');
  const ks = { ep39: ['lista'], ep40: ['urgente'], ep41: ['erros'], ep42: ['token'], ep43: ['semana'], ep44: ['contrato', 'apiPipeline'] };
  const blocos = MISSOES.filter((m) => /^ep(39|4[0-4])$/.test(m.id)).map((m) => {
    const feita = (d.conquistas || []).includes(m.id), pr = progresso(m, d);
    return `<section class="painel rg-bl ${feita ? 'feito' : ''}" id="${m.id}" data-test="sv-${m.id}"><div class="rg-h"><span>${m.aula}</span><h3>${m.titulo}</h3>${feita ? `<i>${ico('trofeu')} ${m.conquista}</i>` : ''}</div>
      ${m.itens.map(([t], i) => `<div class="rg-cx ${feita || pr[i] ? 'ok' : ''}" data-test="sv-item-${ks[m.id][i]}"><div class="rg-r"><b>${feita || pr[i] ? '✓' : '•'}</b>${t}</div>${feita || pr[i] ? '' : `<p class="dica">${SERV_DICAS[ks[m.id][i]]}</p>`}</div>`).join('')}</section>`;
  }).join('');
  casca('servidor', topo('Servidor', 'Os testes de API rodam no seu computador (npm run api) e no seu pipeline. O FlowDesk lê o seu fork no GitHub e confere cada missão do módulo.')
    + (liberado ? `<section class="painel rg-bl"><div class="campo"><label for="svFork">Seu fork no GitHub</label><div class="pp-l"><input class="in" id="svFork" data-test="sv-fork" placeholder="seu-usuario/vida-de-qa-regressivo" value="${esc(d.m6.fork || (d.m5 || {}).fork || '')}"><button class="btn" id="svOk" data-test="sv-conferir">Conferir no GitHub</button></div>
        <p class="dica">Sobe os seus testes pro fork (pode ser num pedido de revisão). ${d.m6.quando ? `Última conferência: ${dataHora(d.m6.quando)}.` : 'A conferência usa a API pública do GitHub, sem login.'}</p></div></section>${blocos}`
      : '<div class="aviso-caca" data-test="sv-fechado">Libera no módulo 6, depois de fechar o módulo 5.</div>'));
  if (!liberado) return;
  $('#svOk').onclick = async () => {
    const fork = $('#svFork').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$|\/$/g, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(fork)) return toast('Escreve assim: seu-usuario/vida-de-qa-regressivo', true);
    const b = $('#svOk'); b.disabled = true; b.textContent = 'Consultando o GitHub…';
    try {
      const r = await confereServidor(fork); if (r.erro) { b.disabled = false; b.textContent = 'Conferir no GitHub'; return toast(r.erro, true); }
      const dd = dados(); dd.m6 = dd.m6 || {}; dd.m6.fork = fork; dd.m6.quando = agora(); dd.m6.ok = { ...(dd.m6.ok || {}) };
      Object.entries(r.ok).forEach(([k, v]) => { if (v) dd.m6.ok[k] = dd.m6.ok[k] || agora(); }); salvar(); recado('Conferido no GitHub.'); location.reload();
    } catch (e) { b.disabled = false; b.textContent = 'Conferir no GitHub'; toast(e.message === 'limite' ? 'O GitHub limitou as consultas por agora. Tenta de novo em alguns minutos.' : 'Não consegui falar com o GitHub. Confere sua conexão.', true); }
  };
  if (location.hash) { const el = $(location.hash); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 50); }
};

// ---------- incidente (módulo 7): a sexta-feira, o log, o relatório e os testes do fork ----------
const INC_DEPLOYS = [['14:05', 'v2.29', 'Corrige o texto do botão Salvar', 'texto'], ['17:30', 'v2.30', 'Relatório mensal em PDF', 'pdf'], ['22:40', 'v2.31', 'Ajusta o tempo da sessão', 'sessao']];
// o log daquela sexta: gerado sempre igual (semente fixa), umas 4 mil linhas
function logIncidente() {
  if (logIncidente.cache) return logIncidente.cache;
  let sem = 20261113; const rnd = () => { sem = (sem * 1103515245 + 12345) % 2147483648; return sem / 2147483648; };
  const hm = (t) => { const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = t % 60; return [h, m, x].map((v) => String(v).padStart(2, '0')).join(':'); };
  // o deploy começa 22:40 e a versão nova responde a partir das 22:41: daí, todo token com mais de 30 segundos vale nada
  const ini = 22 * 3600 + 15 * 60, fim = 23 * 3600 + 30 * 60, deploy = 22 * 3600 + 41 * 60, volta = 23 * 3600 + 25 * 60;
  const login = {}, linhas = [];
  for (let t = ini; t < fim; t++) {
    // ~33 pedidos por minuto; quando quebra, todo mundo tenta de novo e o tráfego explode (e vai caindo conforme as pessoas desistem)
    const lam = 0.4 + (t >= deploy && t < volta ? 3.0 * Math.exp(-(t - deploy) / 330) : 0), n = Math.floor(lam) + (rnd() < lam % 1 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const u = 'u' + (100 + Math.floor(rnd() * 260)), r = rnd();
      let rota = r < 0.45 ? 'GET /api/chamados' : r < 0.62 ? 'GET /api/chamados/' + (1000 + Math.floor(rnd() * 400)) : r < 0.76 ? 'POST /api/chamados' : r < 0.88 ? 'GET /api/rascunhos' : 'POST /api/entrar';
      let st = 200;
      const quebrado = t >= deploy && t < volta;
      if (rota === 'POST /api/entrar') { st = rnd() < 0.04 ? 401 : 200; if (st === 200) login[u] = t; }
      else if (quebrado) { if (login[u] === undefined || login[u] < deploy || t - login[u] > 30) { linhas.push([t, u, rota, 401]); rota = 'POST /api/entrar'; login[u] = t; } }
      else if (rota === 'POST /api/chamados') st = 201;
      linhas.push([t, u, rota, st]);
    }
  }
  const lin = linhas.map(([t, u, rota, st]) => ({ t, hora: hm(t), u, rota, st, ms: st === 401 ? 3 + (t % 5) : 12 + (t % 40) }));
  const primeiro = lin.find((x) => x.st === 401 && x.t >= deploy && !x.rota.includes('/entrar'));
  logIncidente.cache = { lin, primeiro: primeiro.hora.slice(0, 5) };
  return logIncidente.cache;
}
const INC_ACOES = [['smoke', 'O teste da sessão roda no smoke, em todo pedido de revisão', true], ['horario', 'Deploy em produção só até as 16h, e nunca na sexta depois do almoço', true],
  ['alerta', 'Se os 401 passarem do normal, o celular de quem está de plantão toca', true], ['lucas', 'Todo deploy precisa da aprovação do Lucas', false]];
const INC_DICAS = {
  hora: 'Filtra o log pelo status 401 e olha a partir do deploy. Ignora os erros de senha no /api/entrar.',
  deploy: 'Compara a hora do primeiro 401 fora do comum com a lista de deploys.',
  duracao: 'Pega um usuário: quanto tempo passa entre o entrar e o primeiro 401 dele?',
  sessao: 'Um cenário que entra pelo servidor e confere que o token vale pelo menos 30 minutos (npm run api -- --regressao=sessao deixa ele vermelho).',
  lembrar: 'Um cenário com "lembrar de mim" que confere a sessão de 30 dias (--regressao=lembrar deixa ele vermelho).',
  acoes: 'Marca só as ações que funcionam sem depender de alguém lembrar.',
};
async function confereIncidente(fork) {
  const api = async (p) => { const r = await fetch(`https://api.github.com/repos/${fork}${p}`, { headers: { Accept: 'application/vnd.github+json' } }); if (r.status === 403 || r.status === 429) throw new Error('limite'); if (!r.ok) return null; return r.json(); };
  const texto = (c) => { try { return new TextDecoder().decode(Uint8Array.from(atob((c.content || '').replace(/\n/g, '')), (x) => x.charCodeAt(0))); } catch (e) { return ''; } };
  const repo = await api(''); if (!repo) return { erro: 'Não achei esse repositório no GitHub. Confere o nome: usuario/vida-de-qa-regressivo' };
  if (!repo.fork || !repo.parent || !/\/vida-de-qa-regressivo$/i.test(repo.parent.full_name)) return { erro: 'Esse repositório não é um fork do vida-de-qa-regressivo.' };
  const ok = {}, runs = ((await api('/actions/runs?per_page=100')) || {}).workflow_runs || [];
  const refs = [repo.default_branch, ...new Set(runs.filter((r) => r.event === 'pull_request' && r.conclusion === 'success').map((r) => r.head_branch))].slice(0, 4);
  for (const ref of refs) {
    const arvore = await api(`/git/trees/${encodeURIComponent(ref)}?recursive=1`); if (!arvore || !arvore.tree) continue;
    let tudo = '';
    for (const f of arvore.tree.map((x) => x.path).filter((p) => /^cypress\/e2e\/.+\.feature$/.test(p)).slice(0, 30)) { const c = await api(`/contents/${f}?ref=${encodeURIComponent(ref)}`); if (c) tudo += '\n' + texto(c); }
    if (/token/i.test(tudo) && /30 minutos/i.test(tudo)) ok.sessao = true;
    if (/lembrar de mim/i.test(tudo) && /30 dias/i.test(tudo)) ok.lembrar = true;
  }
  return { ok };
}
PAGINAS.incidente = () => {
  const d = dados(); d.m7 = d.m7 || {}; const ok = d.m7.ok || {};
  const liberado = (d.conquistas || []).includes('ep44');
  if (!liberado) return casca('incidente', topo('Incidente', 'A sexta-feira em que o FlowDesk caiu.') + '<div class="aviso-caca" data-test="in-fechado">Libera no módulo 7, depois de fechar o módulo 6.</div>');
  const L = logIncidente();
  const item = (k, t) => `<div class="rg-cx ${ok[k] ? 'ok' : ''}" data-test="in-item-${k}"><div class="rg-r"><b>${ok[k] ? '✓' : '•'}</b>${t}</div>${ok[k] ? '' : `<p class="dica">${INC_DICAS[k]}</p>`}</div>`;
  const bloco = (id, aula, titulo, corpo) => { const m = MISSOES.find((x) => x.id === id), feita = (d.conquistas || []).includes(id);
    return `<section class="painel rg-bl ${feita ? 'feito' : ''}" id="${id}" data-test="in-${id}"><div class="rg-h"><span>${aula}</span><h3>${titulo}</h3>${feita ? `<i>${ico('trofeu')} ${m.conquista}</i>` : ''}</div>${corpo}</section>`; };
  casca('incidente', topo('Incidente', 'Sexta, 22:40 até 23:25. Ninguém conseguia ficar no FlowDesk por mais de alguns segundos.')
    + `<section class="painel rg-bl"><div class="rg-h"><span>SEXTA</span><h3>Linha do tempo</h3></div><div class="in-tl" data-test="in-linha-tempo">
        <div><b>22:40</b>Deploy da v2.31</div><div><b>23:10</b>A Beatriz liga pro Lucas</div><div><b>23:20</b>Decisão: voltar a versão anterior</div><div><b>23:25</b>v2.30 no ar de novo</div></div></section>
      <section class="painel rg-bl"><div class="rg-h"><span>SEXTA</span><h3>Deploys do dia</h3></div>${INC_DEPLOYS.map(([h, v, t]) => `<div class="in-dp" data-test="in-deploy"><b>${h}</b><code>${v}</code>${t}</div>`).join('')}</section>
      <section class="painel rg-bl"><div class="rg-h"><span>${L.lin.length.toLocaleString('pt-BR')} LINHAS</span><h3>Log do servidor</h3></div>
        <div class="in-fil"><select class="in" id="inSt" data-test="in-filtro-status"><option value="">Todos os status</option><option>200</option><option>201</option><option>401</option></select>
          <input class="in" id="inRota" data-test="in-filtro-caminho" placeholder="Caminho (ex.: /api/chamados)"><input class="in" id="inDe" data-test="in-filtro-hora" placeholder="A partir de (ex.: 22:40)"><input class="in" id="inU" data-test="in-filtro-usuario" placeholder="Usuário (ex.: u183)"></div>
        <p class="dica" id="inN" data-test="in-contagem"></p><pre class="in-log" id="inLog" data-test="in-log"></pre></section>
      ${bloco('ep47', 'EP47', 'O que os registros contam', `${item('hora', 'A hora do primeiro 401 fora do comum')}${item('deploy', 'O deploy que causou')}${item('duracao', 'Quanto a sessão durava de verdade')}
        ${ok.hora && ok.deploy && ok.duracao ? '' : `<div class="in-resp"><input class="in" id="inHora" data-test="in-resp-hora" placeholder="Hora (hh:mm)"><select class="in" id="inDeploy" data-test="in-resp-deploy"><option value="">Qual deploy?</option>${INC_DEPLOYS.map(([h, v, t, k]) => `<option value="${k}">${h} · ${t}</option>`).join('')}</select>
          <select class="in" id="inDur" data-test="in-resp-duracao"><option value="">A sessão durava…</option><option value="30s">30 segundos</option><option value="2min">2 minutos</option><option value="30min">30 minutos</option></select><button class="btn" id="inOk" data-test="in-responder">Responder</button></div>`}`)}
      <section class="painel rg-bl"><div class="campo"><label for="inFork">Seu fork no GitHub</label><div class="pp-l"><input class="in" id="inFork" data-test="in-fork" placeholder="seu-usuario/vida-de-qa-regressivo" value="${esc(d.m7.fork || (d.m6 || {}).fork || (d.m5 || {}).fork || '')}"><button class="btn" id="inFk" data-test="in-conferir">Conferir no GitHub</button></div>
        <p class="dica">Os testes da sessão (EP48) e do lembrar de mim (EP50) são conferidos no seu fork.</p></div></section>
      ${bloco('ep48', 'EP48', 'Vermelho antes do conserto', item('sessao', 'O teste da sessão no projeto'))}
      ${bloco('ep50', 'EP50', 'Conferindo o conserto', item('lembrar', 'O teste do lembrar de mim no projeto'))}
      ${bloco('ep51', 'EP51', 'Relatório pós-incidente', `${item('acoes', 'As ações que funcionam sozinhas')}${ok.acoes ? '' : `<div class="in-acoes">${INC_ACOES.map(([k, t]) => `<label class="in-ac"><input type="checkbox" value="${k}" data-test="in-acao-${k}"> ${t}</label>`).join('')}<button class="btn" id="inRel" data-test="in-relatorio">Fechar o relatório</button></div>`}`)}`);
  const pinta = () => {
    const st = $('#inSt').value, rota = $('#inRota').value.trim(), de = $('#inDe').value.trim(), u = $('#inU').value.trim();
    const l = L.lin.filter((x) => (!st || String(x.st) === st) && (!rota || x.rota.includes(rota)) && (!de || x.hora >= de) && (!u || x.u === u));
    $('#inN').textContent = `${l.length.toLocaleString('pt-BR')} linhas${l.length > 80 ? ' · mostrando as 80 primeiras' : ''}`;
    $('#inLog').innerHTML = l.slice(0, 80).map((x) => `<span class="${x.st === 401 ? 'e' : ''}">${x.hora}  ${x.rota.padEnd(28)} ${x.st}  usuario=${x.u}  ${x.ms}ms</span>`).join('\n') || 'Nenhuma linha com esse filtro.';
  };
  ['#inSt', '#inRota', '#inDe', '#inU'].forEach((q) => { $(q).oninput = pinta; $(q).onchange = pinta; }); pinta();
  const marca = (ks) => { const dd = dados(); dd.m7 = dd.m7 || {}; dd.m7.ok = { ...(dd.m7.ok || {}) }; ks.forEach((k) => { dd.m7.ok[k] = dd.m7.ok[k] || agora(); }); salvar(); };
  if ($('#inOk')) $('#inOk').onclick = () => {
    const h = $('#inHora').value.trim().slice(0, 5), certo = [];
    if (h === L.primeiro) certo.push('hora'); if ($('#inDeploy').value === 'sessao') certo.push('deploy'); if ($('#inDur').value === '30s') certo.push('duracao');
    if (certo.length) marca(certo);
    if (certo.length === 3) { recado('Investigação fechada.'); location.reload(); } else toast(certo.length ? `${certo.length} de 3 certas. Olha de novo o que falta.` : 'Nenhuma bateu ainda. Filtra o log e confere.', true);
    if (certo.length && certo.length < 3) setTimeout(() => location.reload(), 1200);
  };
  if ($('#inRel')) $('#inRel').onclick = () => {
    const m = $$('.in-ac input:checked').map((x) => x.value);
    if (m.includes('lucas')) return toast('A aprovação do Lucas depende de uma pessoa lembrar, e cansar, e um dia aprovar sem olhar. Ação boa funciona sozinha.', true);
    if (m.length < 3) return toast('Ainda falta ação. Cada causa raiz precisa virar uma.', true);
    marca(['acoes']); recado('Relatório fechado, sem culpado.'); location.reload();
  };
  $('#inFk').onclick = async () => {
    const fork = $('#inFork').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$|\/$/g, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(fork)) return toast('Escreve assim: seu-usuario/vida-de-qa-regressivo', true);
    const b = $('#inFk'); b.disabled = true; b.textContent = 'Consultando o GitHub…';
    try {
      const r = await confereIncidente(fork); if (r.erro) { b.disabled = false; b.textContent = 'Conferir no GitHub'; return toast(r.erro, true); }
      const dd = dados(); dd.m7 = dd.m7 || {}; dd.m7.fork = fork; salvar(); marca(Object.keys(r.ok).filter((k) => r.ok[k])); recado('Conferido no GitHub.'); location.reload();
    } catch (e) { b.disabled = false; b.textContent = 'Conferir no GitHub'; toast(e.message === 'limite' ? 'O GitHub limitou as consultas por agora. Tenta de novo em alguns minutos.' : 'Não consegui falar com o GitHub. Confere sua conexão.', true); }
  };
  if (location.hash) { const el = $(location.hash); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 50); }
};

// ---------- acessibilidade e tempo (módulo 8): o FlowDesk lê os testes do fork ----------
const A11Y_DICAS = {
  teclado: 'Um cenário que aperta Tab a partir do título e confere o foco em cada campo (regressao=ordem deixa ele vermelho).',
  nome: 'Os passos do criar chamado achando cada campo e o botão pelo nome acessível (cy.findByRole).',
  robo: 'O axe-core instalado, com os comandos injectAxe e checkA11y no arquivo de suporte e um passo que manda o robô conferir a tela.',
  tempo: 'Um cenário que abre a lista com ?massa=2000 e confere o tempo em milissegundos (regressao=lista-lenta deixa ele vermelho).',
  orcamento: 'Um arquivo em cypress/fixtures com o limite de cada tela (ex.: orcamento.json).',
};
async function confereA11y(fork) {
  const api = async (p) => { const r = await fetch(`https://api.github.com/repos/${fork}${p}`, { headers: { Accept: 'application/vnd.github+json' } }); if (r.status === 403 || r.status === 429) throw new Error('limite'); if (!r.ok) return null; return r.json(); };
  const texto = (c) => { try { return new TextDecoder().decode(Uint8Array.from(atob((c.content || '').replace(/\n/g, '')), (x) => x.charCodeAt(0))); } catch (e) { return ''; } };
  const repo = await api(''); if (!repo) return { erro: 'Não achei esse repositório no GitHub. Confere o nome: usuario/vida-de-qa-regressivo' };
  if (!repo.fork || !repo.parent || !/\/vida-de-qa-regressivo$/i.test(repo.parent.full_name)) return { erro: 'Esse repositório não é um fork do vida-de-qa-regressivo.' };
  const ok = {}, runs = ((await api('/actions/runs?per_page=100')) || {}).workflow_runs || [];
  const refs = [repo.default_branch, ...new Set(runs.filter((r) => r.event === 'pull_request' && r.conclusion === 'success').map((r) => r.head_branch))].slice(0, 4);
  for (const ref of refs) {
    const arvore = await api(`/git/trees/${encodeURIComponent(ref)}?recursive=1`); if (!arvore || !arvore.tree) continue;
    const caminhos = arvore.tree.map((x) => x.path);
    let feat = '', code = '';
    for (const f of caminhos.filter((p) => /^cypress\/e2e\/.+\.feature$/.test(p)).slice(0, 30)) { const c = await api(`/contents/${f}?ref=${encodeURIComponent(ref)}`); if (c) feat += '\n' + texto(c); }
    for (const f of caminhos.filter((p) => /^cypress\/support\/.+\.js$/.test(p)).slice(0, 25)) { const c = await api(`/contents/${f}?ref=${encodeURIComponent(ref)}`); if (c) code += '\n' + texto(c); }
    if (/\bTab\b/i.test(feat) && /foco/i.test(feat)) ok.teclado = true;
    if (/findByRole/.test(code)) ok.nome = true;
    if (/checkA11y/.test(code) && /injectAxe/.test(code)) ok.robo = true;
    if (/2000|2 mil/.test(feat) && /milissegundos/i.test(feat)) ok.tempo = true;
    if (caminhos.some((p) => /^cypress\/fixtures\/.*or[cç]amento.*\.json$/i.test(p))) ok.orcamento = true;
  }
  return { ok };
}
PAGINAS.acessibilidade = () => {
  const d = dados(); d.m8 = d.m8 || {};
  const liberado = (d.conquistas || []).includes('ep51');
  const ks = { ep54: ['teclado'], ep55: ['nome'], ep56: ['robo'], ep58: ['tempo'], ep59: ['orcamento'] };
  const blocos = MISSOES.filter((m) => ks[m.id]).map((m) => {
    const feita = (d.conquistas || []).includes(m.id), pr = progresso(m, d);
    return `<section class="painel rg-bl ${feita ? 'feito' : ''}" id="${m.id}" data-test="ac-${m.id}"><div class="rg-h"><span>${m.aula}</span><h3>${m.titulo}</h3>${feita ? `<i>${ico('trofeu')} ${m.conquista}</i>` : ''}</div>
      ${m.itens.map(([t], i) => `<div class="rg-cx ${feita || pr[i] ? 'ok' : ''}" data-test="ac-item-${ks[m.id][i]}"><div class="rg-r"><b>${feita || pr[i] ? '✓' : '•'}</b>${t}</div>${feita || pr[i] ? '' : `<p class="dica">${A11Y_DICAS[ks[m.id][i]]}</p>`}</div>`).join('')}</section>`;
  }).join('');
  casca('acessibilidade', topo('Acessibilidade', 'Pra todo mundo, e rápido. Os bugs deste módulo ligam com ?regressao=foco, ordem, rotulo, acessibilidade, cor e lista-lenta. A lista grande vem com ?massa=2000.')
    + (liberado ? `<section class="painel rg-bl"><div class="campo"><label for="acFork">Seu fork no GitHub</label><div class="pp-l"><input class="in" id="acFork" data-test="ac-fork" placeholder="seu-usuario/vida-de-qa-regressivo" value="${esc(d.m8.fork || (d.m7 || {}).fork || (d.m6 || {}).fork || '')}"><button class="btn" id="acOk" data-test="ac-conferir">Conferir no GitHub</button></div>
        <p class="dica">${d.m8.quando ? `Última conferência: ${dataHora(d.m8.quando)}.` : 'A conferência usa a API pública do GitHub, sem login.'}</p></div></section>${blocos}`
      : '<div class="aviso-caca" data-test="ac-fechado">Libera no módulo 8, depois de fechar o módulo 7.</div>'));
  if (!liberado) return;
  $('#acOk').onclick = async () => {
    const fork = $('#acFork').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$|\/$/g, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(fork)) return toast('Escreve assim: seu-usuario/vida-de-qa-regressivo', true);
    const b = $('#acOk'); b.disabled = true; b.textContent = 'Consultando o GitHub…';
    try {
      const r = await confereA11y(fork); if (r.erro) { b.disabled = false; b.textContent = 'Conferir no GitHub'; return toast(r.erro, true); }
      const dd = dados(); dd.m8 = dd.m8 || {}; dd.m8.fork = fork; dd.m8.quando = agora(); dd.m8.ok = { ...(dd.m8.ok || {}) };
      Object.entries(r.ok).forEach(([k, v]) => { if (v) dd.m8.ok[k] = dd.m8.ok[k] || agora(); }); salvar(); recado('Conferido no GitHub.'); location.reload();
    } catch (e) { b.disabled = false; b.textContent = 'Conferir no GitHub'; toast(e.message === 'limite' ? 'O GitHub limitou as consultas por agora. Tenta de novo em alguns minutos.' : 'Não consegui falar com o GitHub. Confere sua conexão.', true); }
  };
  if (location.hash) { const el = $(location.hash); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 50); }
};

// ---------- IA no trabalho de QA (módulo 9): revisar o que a IA entrega ----------
const IA_REGRAS = ['Só foto: JPG ou PNG', 'Cada foto até 5 MB', 'No máximo 3 fotos por chamado', 'A foto é opcional: dá pra abrir chamado sem foto'];
const IA_CASOS = ['Anexar uma foto JPG de 2 MB: a foto aparece no chamado', 'Anexar uma foto PNG de 4 MB: a foto aparece no chamado', 'Anexar uma foto de 6 MB: recusada com a mensagem “A foto passa de 5 MB”',
  'Anexar um PDF: recusado com a mensagem “Só fotos: JPG ou PNG”', 'Anexar duas fotos no mesmo chamado: as duas aparecem', 'Remover uma foto antes de enviar: ela some da lista',
  'Anexar um vídeo MP4 de até 10 MB: aceito e aparece no chamado', 'Anexar uma foto de exatamente 5 MB: aceita', 'Abrir o chamado depois de criado: as fotos aparecem em miniatura',
  'Anexar uma foto retangular: ela é cortada pra ficar quadrada', 'Enviar o chamado sem foto: o chamado é criado normalmente', 'Anexar uma foto com acento no nome: aparece com o nome certo'];
const IA_INVENTADOS = [7, 10];
const IA_TESTE = `When('eu crio o chamado com clique duplo', () => {
  cy.abrir('novo-chamado.html');
  cy.get('#titulo').type('Impressora não liga');
  cy.get('#descricao').type('Desde cedo, nenhuma impressão sai.');
  cy.get('.btn.nc-aviao').dblclick();
  cy.wait(3000);
});

Then('o chamado é criado', () => {
  cy.get('.toast').should('exist');
});`;
const IA_PROBLEMAS = [['espera', 'Uma espera fixa de 3 segundos', 1], ['gherkin', 'O cenário foi escrito em Gherkin', 0], ['classe', 'Acha o botão pela classe do estilo', 1],
  ['titulo', 'O título do chamado é curto demais', 0], ['mensagem', 'Só confere que a mensagem apareceu, e não quantos chamados foram criados', 1], ['ordem', 'Digita o título antes da descrição', 0]];
const IA_RESUMO = [['comeco', 'O problema começou às 22:41, um minuto depois do deploy da v2.31.'], ['trafego', 'Às 22:41 o tráfego subiu muito: o servidor provavelmente ficou sobrecarregado e começou a recusar acesso.'],
  ['codigo', 'Os erros são 401: o servidor deixou de reconhecer quem fazia o pedido.'], ['volta', 'Às 23:25 a versão anterior voltou e os erros pararam.']];
const IA_PROVAS = [['volume', 'Às 22:41 o log tem muito mais pedidos por minuto do que às 22:30'], ['usuario', 'Um mesmo usuário entra (200) e, uns 30 segundos depois, recebe 401 em tudo que pede'], ['senha', 'Antes das 22:40 aparecem alguns 401 no /api/entrar']];
const IA_DICAS = {
  inventadas: 'Lê cada caso com as regras do card do lado. O que não está no card foi a IA que trouxe de outro lugar.',
  faltou: 'Uma regra do card não tem nenhum caso. Escreve qual é.',
  problemas: 'Três coisas fazem esse teste passar verde até com o bug. Uma delas é a mais grave.',
  teste: 'No seu fork: um cenário do chamado em dobro que acha o botão pelo nome e confere que só um chamado novo apareceu (a branch ep63-teste-da-ia tem o teste da IA, pra você consertar).',
  hipotese: 'Uma frase do resumo junta duas coisas que aconteceram ao mesmo tempo e chama de causa.',
  prova: 'Sobrecarga não tem relógio. O que no log tem?',
};
async function confereIA(fork) {
  const api = async (p) => { const r = await fetch(`https://api.github.com/repos/${fork}${p}`, { headers: { Accept: 'application/vnd.github+json' } }); if (r.status === 403 || r.status === 429) throw new Error('limite'); if (!r.ok) return null; return r.json(); };
  const texto = (c) => { try { return new TextDecoder().decode(Uint8Array.from(atob((c.content || '').replace(/\n/g, '')), (x) => x.charCodeAt(0))); } catch (e) { return ''; } };
  const repo = await api(''); if (!repo) return { erro: 'Não achei esse repositório no GitHub. Confere o nome: usuario/vida-de-qa-regressivo' };
  if (!repo.fork || !repo.parent || !/\/vida-de-qa-regressivo$/i.test(repo.parent.full_name)) return { erro: 'Esse repositório não é um fork do vida-de-qa-regressivo.' };
  const ok = {}, runs = ((await api('/actions/runs?per_page=100')) || {}).workflow_runs || [];
  const refs = [repo.default_branch, ...new Set(runs.filter((r) => r.event === 'pull_request' && r.conclusion === 'success').map((r) => r.head_branch))].slice(0, 4);
  for (const ref of refs) {
    const arvore = await api(`/git/trees/${encodeURIComponent(ref)}?recursive=1`); if (!arvore || !arvore.tree) continue;
    const caminhos = arvore.tree.map((x) => x.path); let feat = '', code = '';
    for (const p of caminhos.filter((x) => /^cypress\/e2e\/.+\.feature$/.test(x)).slice(0, 30)) { const c = await api(`/contents/${p}?ref=${encodeURIComponent(ref)}`); if (c && /duplicad|dobro/i.test(texto(c))) feat += '\n' + texto(c); }
    for (const p of caminhos.filter((x) => /^cypress\/support\/.+\.js$/.test(x)).slice(0, 25)) { const c = await api(`/contents/${p}?ref=${encodeURIComponent(ref)}`); if (c) code += '\n' + texto(c); }
    if (/s[óo] um|um s[óo]|apenas um/i.test(feat) && /findByRole\(\s*['"]button/.test(code)) ok.teste = true;
  }
  return { ok };
}
PAGINAS.ia = () => {
  const d = dados(); d.m9 = d.m9 || {}; const ok = d.m9.ok || {};
  const liberado = (d.conquistas || []).includes('ep59');
  if (!liberado) return casca('ia', topo('IA', 'O colega novo do time.') + '<div class="aviso-caca" data-test="ia-fechado">Libera no módulo 9, depois de fechar o módulo 8.</div>');
  const item = (k, t) => `<div class="rg-cx ${ok[k] ? 'ok' : ''}" data-test="ia-item-${k}"><div class="rg-r"><b>${ok[k] ? '✓' : '•'}</b>${t}</div>${ok[k] ? '' : `<p class="dica">${IA_DICAS[k]}</p>`}</div>`;
  const bloco = (id, corpo) => { const m = MISSOES.find((x) => x.id === id), feita = (d.conquistas || []).includes(id);
    return `<section class="painel rg-bl ${feita ? 'feito' : ''}" id="${id}" data-test="ia-${id}"><div class="rg-h"><span>${m.aula}</span><h3>${m.titulo}</h3>${feita ? `<i>${ico('trofeu')} ${m.conquista}</i>` : ''}</div>${corpo}</section>`; };
  casca('ia', topo('IA', 'A IA começa, você confere. Rascunho é dela, entrega é sua.')
    + bloco('ep62', `<p class="dica">Card <b>FD-130</b> · Foto pelo celular no chamado. As regras do card:</p><ol class="ia-regras" data-test="ia-regras">${IA_REGRAS.map((r) => `<li>${r}</li>`).join('')}</ol>
      <p class="dica">Os 12 casos que a IA escreveu. Marca os que <b>não estão no card</b>:</p>
      <div class="in-acoes">${IA_CASOS.map((c, i) => `<label class="in-ac"><input type="checkbox" value="${i + 1}" data-test="ia-caso-${i + 1}" ${ok.inventadas && IA_INVENTADOS.includes(i + 1) ? 'checked' : ''}> <b>${i + 1}.</b> ${c}</label>`).join('')}</div>
      <div class="campo" style="margin-top:12px"><label for="iaFaltou">A regra do card que nenhum caso testa</label><input class="in" id="iaFaltou" data-test="ia-faltou" placeholder="Escreve a regra" value="${esc(d.m9.faltou || '')}"></div>
      ${item('inventadas', 'As regras inventadas pela IA marcadas')}${item('faltou', 'A regra do card que ficou de fora')}
      ${ok.inventadas && ok.faltou ? '' : '<button class="btn" id="ia62" data-test="ia-conferir-62">Conferir a revisão</button>'}`)
    + bloco('ep63', `<p class="dica">O teste que a IA escreveu pro chamado em dobro. Passa verde, até com <code>?regressao=duplicado</code>.</p><pre class="in-log" data-test="ia-teste">${esc(IA_TESTE)}</pre>
      <p class="dica">Marca os <b>três</b> problemas que deixam ele verde com o bug:</p>
      <div class="in-acoes">${IA_PROBLEMAS.map(([k, t]) => `<label class="in-ac"><input type="checkbox" value="${k}" data-test="ia-problema-${k}" ${ok.problemas && IA_PROBLEMAS.find((x) => x[0] === k)[2] ? 'checked' : ''}> ${t}</label>`).join('')}</div>
      ${item('problemas', 'Os três problemas do teste da IA')}${ok.problemas ? '' : '<button class="btn" id="ia63" data-test="ia-conferir-63">Conferir</button>'}
      <div class="campo" style="margin-top:14px"><label for="iaFork">Seu fork no GitHub</label><div class="pp-l"><input class="in" id="iaFork" data-test="ia-fork" placeholder="seu-usuario/vida-de-qa-regressivo" value="${esc(d.m9.fork || (d.m8 || {}).fork || (d.m7 || {}).fork || '')}"><button class="btn" id="iaFk" data-test="ia-conferir-fork">Conferir no GitHub</button></div></div>
      ${item('teste', 'O teste consertado no seu fork')}`)
    + bloco('ep65', `<p class="dica">O resumo que a IA fez do log da sexta (página Incidente), com os dados pessoais tirados antes. Qual frase é a <b>hipótese errada</b>?</p>
      <div class="in-acoes">${IA_RESUMO.map(([k, t]) => `<label class="in-ac"><input type="radio" name="iaHip" value="${k}" data-test="ia-hipotese-${k}" ${ok.hipotese && k === 'trafego' ? 'checked' : ''}> ${t}</label>`).join('')}</div>
      <p class="dica" style="margin-top:12px">E o que no log prova a causa de verdade?</p>
      <div class="in-acoes">${IA_PROVAS.map(([k, t]) => `<label class="in-ac"><input type="radio" name="iaProva" value="${k}" data-test="ia-prova-${k}" ${ok.prova && k === 'usuario' ? 'checked' : ''}> ${t}</label>`).join('')}</div>
      ${item('hipotese', 'A frase com a hipótese errada')}${item('prova', 'O que no log prova a causa')}
      ${ok.hipotese && ok.prova ? '' : '<button class="btn" id="ia65" data-test="ia-conferir-65">Conferir</button>'}`));
  const marca = (ks) => { const dd = dados(); dd.m9 = dd.m9 || {}; dd.m9.ok = { ...(dd.m9.ok || {}) }; ks.forEach((k) => { dd.m9.ok[k] = dd.m9.ok[k] || agora(); }); salvar(); };
  if ($('#ia62')) $('#ia62').onclick = () => {
    const m = $$('#ep62 .in-ac input:checked').map((x) => +x.value).sort((a, b) => a - b), f = $('#iaFaltou').value.trim(), certo = [];
    const dd = dados(); dd.m9 = dd.m9 || {}; dd.m9.faltou = f; salvar();
    if (m.join() === IA_INVENTADOS.join()) certo.push('inventadas');
    if (/(3|tr[eê]s|quarta|4).{0,40}foto|foto.{0,40}(3|tr[eê]s|quarta|4)|m[áa]ximo|limite de/i.test(f)) certo.push('faltou');
    if (certo.length) marca(certo);
    if (certo.length === 2) { recado('Revisão conferida: duas invenções e um buraco.'); location.reload(); return; }
    toast(!certo.includes('inventadas') ? (m.length > 2 ? 'Tem caso marcado que está no card. Confere com as regras.' : 'Ainda tem invenção sem marcar.') : 'Faltou dizer qual regra do card nenhum caso testa.', true);
    if (certo.length) setTimeout(() => location.reload(), 1300);
  };
  if ($('#ia63')) $('#ia63').onclick = () => {
    const m = $$('#ep63 .in-ac input:checked').map((x) => x.value).sort(), certos = IA_PROBLEMAS.filter((x) => x[2]).map((x) => x[0]).sort();
    if (m.join() === certos.join()) { marca(['problemas']); recado('Os três problemas, achados.'); location.reload(); }
    else toast(m.length === 3 ? 'Quase. Um dos três não deixaria o teste verde com o bug.' : 'São três problemas. Marca os três.', true);
  };
  if ($('#ia65')) $('#ia65').onclick = () => {
    const h = ($('input[name=iaHip]:checked') || {}).value, p = ($('input[name=iaProva]:checked') || {}).value, certo = [];
    if (h === 'trafego') certo.push('hipotese'); if (p === 'usuario') certo.push('prova');
    if (certo.length) marca(certo);
    if (certo.length === 2) { recado('Hipótese separada da prova.'); location.reload(); return; }
    toast(h !== 'trafego' ? 'Essa frase o log confirma. Procura a que junta duas coisas e chama de causa.' : 'A prova tem que ter relógio: o que se repete sempre do mesmo jeito?', true);
    if (certo.length) setTimeout(() => location.reload(), 1300);
  };
  $('#iaFk').onclick = async () => {
    const fork = $('#iaFork').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$|\/$/g, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(fork)) return toast('Escreve assim: seu-usuario/vida-de-qa-regressivo', true);
    const b = $('#iaFk'); b.disabled = true; b.textContent = 'Consultando o GitHub…';
    try {
      const r = await confereIA(fork); if (r.erro) { b.disabled = false; b.textContent = 'Conferir no GitHub'; return toast(r.erro, true); }
      const dd = dados(); dd.m9 = dd.m9 || {}; dd.m9.fork = fork; salvar(); marca(Object.keys(r.ok).filter((k) => r.ok[k]));
      recado(r.ok.teste ? 'Conferido no GitHub: o teste consertado está lá.' : 'Conferido no GitHub, mas o teste consertado ainda não apareceu.'); location.reload();
    } catch (e) { b.disabled = false; b.textContent = 'Conferir no GitHub'; toast(e.message === 'limite' ? 'O GitHub limitou as consultas por agora. Tenta de novo em alguns minutos.' : 'Não consegui falar com o GitHub. Confere sua conexão.', true); }
  };
  if (location.hash) { const el = $(location.hash); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 50); }
};

// ---------- Desafio 2 · promoção pra pleno (FD-130, fotos pelo celular) ----------
// Três partes: revisar o plano que a IA escreveu, explorar o card (3 bugs escondidos) e decidir onde cada teste mora.
const D2_MISSAO = { id: 'd2', titulo: 'Desafio de promoção: FD-130', aula: 'Desafio 2', conquista: 'Promovido', nivel: 'QA pleno', link: 'card.html?id=FD-130', semXp: true, itens: [
  ['Comece o desafio no card FD-130', (d) => !!(d.d2 || {}).inicio],
  ['Revise o plano, teste o card e reporte o que achar', (d) => !!(d.d2 || {}).entregue],
  ['Passe com 70 pontos e pelo menos 2 bugs', (d) => (d.conquistas || []).includes('d2')]] };
const d2Aberto = (d = dados()) => !!d && (d.conquistas || []).includes('ep65') && !(d.conquistas || []).includes('d2');
const fotosLiberadas = (d = dados()) => !!d && (d.cards.some((c) => c.id === 'FD-130') || (d.conquistas || []).includes('d2'));
function garanteD2(d) {
  if (!d2Aberto(d) || d.cards.some((c) => c.id === 'FD-130')) return;
  d.cards.push({ id: 'FD-130', titulo: 'Foto pelo celular no chamado', coluna: 'qa', resp: 'gabriela', tipo: 'story', prioridade: 'Alta', descricao: 'O cliente quer mandar a foto do problema (o forno, a impressora, a tela de erro) junto com o chamado, direto do celular. A tela e o servidor conferem as regras.', criterios: [...IA_REGRAS], ok: [], comentarios: [] });
  (d.chat['time-produto'] = d.chat['time-produto'] || []).push({ de: 'lucas', tx: 'O FD-130 sobe sexta e é o seu desafio de pleno. Deixei no card um plano que a IA escreveu. Parece pronto. Não está. 😉', quando: agora() });
  LS.set(chaveDados(), d);
}
const D2_PLANO = [['Enviar uma foto JPG pequena', 'smoke'], ['Foto de até 10 MB é aceita', 'regressivo'], ['PDF é recusado com mensagem', 'regressivo'], ['Enviar uma foto de 20 MB pela tela e ver a mensagem de erro', 'smoke'],
  ['Foto PNG é aceita', 'regressivo'], ['Chamado sem foto continua sendo criado', 'smoke'], ['Foto de 5 MB é aceita', 'regressivo'], ['Três fotos no mesmo chamado são aceitas', 'regressivo']];
const D2_PLANO_CERTO = { 1: 'inventado', 3: 'lugar' };  // o 10 MB não está no card; os 20 MB no smoke travam todo pedido de revisão
const D2_ONDE = [['Enviar uma foto pequena', ['smoke']], ['A quarta foto é recusada', ['regressivo']], ['A tela do chamado com 3 fotos abre em menos de 2 segundos', ['regressivo']],
  ['O robô de acessibilidade no novo chamado, na tela do celular', ['regressivo']], ['Tirar foto de verdade num celular de verdade', ['manual']], ['Enviar uma foto de 20 MB e ver a recusa', ['regressivo', 'manual']]];
const D2_BUGS = [['api', /api|servidor|request|post\b|backend|porta de tr|curl|postman|rota/i, /mb|mega|tamanho|grande|limite|qualquer|pesad/i, 'O servidor aceita foto de qualquer tamanho'],
  ['nome', /leitor|sem nome|nome acess|aria|r[óo]tulo|label|acessibil|axe|[áa]udio|sem descri[çc][ãa]o|s[óo] (um )?[íi]cone|n[ãa]o (fala|diz|anuncia|l[êe])|screen ?reader/i, /c[aâ]mera|foto|bot[ãa]o|celular/i, 'No celular, o botão de foto não tem nome'],
  ['tempo', /lent|demor|segundos|tempo|trav|performance|desempenho|lighthouse|carreg|pesad|congel/i, /foto|chamado|imagem|miniatura/i, 'Com fotos grandes, a tela do chamado demora mais de 5 segundos']];
function d2Nota(d) {
  const x = d.d2 || {}, marcas = x.plano || {}, falta = x.falta || '', onde = x.onde || {};
  let pPlano = 0;
  if (marcas[1] === 'inventado') pPlano += 10; if (marcas[3] === 'lugar') pPlano += 10;
  if (/(4|quarta|quatro|mais de (3|tr[eê]s)|m[áa]ximo|limite de (3|tr[eê]s)).{0,40}foto|foto.{0,40}(4|quarta|quatro|m[áa]ximo|limite)/i.test(falta)) pPlano += 10;
  pPlano = Math.max(0, pPlano - 5 * Object.entries(marcas).filter(([i, v]) => v && v !== 'ok' && D2_PLANO_CERTO[i] !== v).length);
  const bugs = d.cards.filter((b) => b.tipo === 'bug' && b.relacionado === 'FD-130' && b.evidencia);  // bug sem evidência não conta
  const pv = x.provas || {}, mbDe = (t) => Math.max(0, ...[...t.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:mb|mega)/gi)].map((m) => parseFloat(m[1].replace(',', '.'))), ...[...t.matchAll(/\b(\d{7,})\b/g)].map((m) => +m[1] / 1048576));
  const reproduziu = { api: (t) => /\b201\b|created|aceit/i.test(t) && mbDe(t) > 5, nome: () => !!pv.celular, tempo: () => !!pv.lenta };
  const achados = D2_BUGS.filter(([id, a, b]) => bugs.some((bg) => { const t = textoBug(bg); return a.test(t) && b.test(t) && reproduziu[id](t); }));
  const certosOnde = D2_ONDE.filter(([, ok], i) => ok.includes(onde[i])).length;
  const pBug = Math.round(40 * achados.length / 3), pOnde = 5 * certosOnde, total = pPlano + pBug + pOnde;
  return { pPlano, achados: achados.map((a) => a[0]), pBug, certosOnde, pOnde, total, passou: total >= 70 && achados.length >= 2 };
}
function desafio2Html(d) {
  const x = d.d2 || {};
  if (!x.inicio) return `<div class="desafio" data-test="desafio2"><div class="dk">DESAFIO 2 · PROMOÇÃO</div><h3>O FD-130 é a sua prova de pleno</h3>
    <p>Pleno é quem decide. Três partes, aqui no card: <b>revisa o plano que a IA escreveu</b>, <b>explora o card</b> (na tela e no servidor) e reporta cada bug ligado ao FD-130, e <b>decide onde cada teste mora</b>. Sem relógio, mas sem ninguém guiando.</p>
    <p class="dica">O servidor do curso ganhou a rota das fotos (POST /api/chamados/:id/fotos). Atualiza o seu fork no GitHub (Sync fork) antes de começar.</p>
    <div class="dn"><span>Pra ser promovido</span><b>70 pontos</b> e pelo menos <b>2 bugs</b> achados</div>
    <button class="btn" id="d2Go" data-test="comecar-desafio2">Começar o desafio</button></div>`;
  if (!x.entregue) {
    const marcas = x.plano || {}, onde = x.onde || {}, nb = d.cards.filter((b) => b.tipo === 'bug' && b.relacionado === 'FD-130').length;
    const op = (v, t, cur) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${t}</option>`;
    return `<div class="desafio rodando d2" data-test="desafio2"><div class="dk">DESAFIO 2 · EM ANDAMENTO</div>
      <div class="d2-p"><h4>1 · O plano que a IA escreveu</h4><p class="dica">Pra cada linha: está certa, foi inventada (não está no card), ou está no lugar errado?</p>
        ${D2_PLANO.map(([t, o], i) => `<div class="d2-l"><span><b>${i + 1}.</b> ${t} <i>· ${o}</i></span><select class="in" data-d2p="${i}" data-test="d2-plano-${i + 1}">${op('ok', 'Certo', marcas[i] || 'ok')}${op('inventado', 'Inventado', marcas[i])}${op('lugar', 'No lugar errado', marcas[i])}</select></div>`).join('')}
        <div class="campo" style="margin-top:10px"><label for="d2Falta">O que falta no plano</label><div class="d2-falta"><input class="in" id="d2Falta" data-test="d2-falta" value="${esc(x.falta || '')}" placeholder="O caso que nenhuma linha testa"><button type="button" class="btn peq" id="d2FaltaOk" data-test="d2-salvar-falta">Salvar</button></div><span class="d2-fs" id="d2FaltaSt" data-test="d2-falta-status" aria-live="polite">${x.falta ? '✓ Salvo. Dá pra mudar até entregar o desafio.' : ''}</span></div></div>
      <div class="d2-p"><h4>2 · Explora o card e reporta os bugs</h4><p class="dica">Testa no <a href="novo-chamado.html">novo chamado</a> (no computador e na tela do celular), na tela do chamado e no servidor do curso (POST /api/chamados/:id/fotos). Achou um bug? Preenche um espaço abaixo e clica em <b>Salvar bug</b>: ele vira um card de bug no <a href="quadro.html">quadro</a>, ligado ao FD-130.</p>
        ${[0, 1, 2].map((k) => { const id = (x.slots || [])[k], b = id && d.cards.find((c) => c.id === id) || {};
          return `<div class="d2-bug${id ? ' salvo' : ''}" data-test="d2-bug-${k + 1}"><div class="d2-bh"><b>Bug ${k + 1}</b><span class="d2-bs" data-test="d2-bug-status-${k + 1}">${id ? `✓ salvo no quadro como <a href="card.html?id=${id}">${id}</a>` : 'ainda vazio'}</span></div>
            <div class="campo"><label for="d2bt${k}">Título</label><input class="in" id="d2bt${k}" data-test="d2-bug-titulo-${k + 1}" value="${esc(b.titulo || '')}" placeholder="O que está errado, numa frase"></div>
            <div class="campo"><label for="d2bp${k}">Passos pra reproduzir</label><textarea class="in" id="d2bp${k}" data-test="d2-bug-passos-${k + 1}" rows="2" placeholder="1. Abrir…  2. …">${esc(b.passos || '')}</textarea></div>
            <div class="d2-b2"><div class="campo"><label for="d2be${k}">Resultado esperado</label><input class="in" id="d2be${k}" data-test="d2-bug-esperado-${k + 1}" value="${esc(b.esperado || '')}"></div>
            <div class="campo"><label for="d2bo${k}">Resultado obtido</label><input class="in" id="d2bo${k}" data-test="d2-bug-obtido-${k + 1}" value="${esc(b.obtido || '')}"></div></div>
            <div class="campo"><label for="d2bv${k}">Evidência <small>(print ou vídeo do bug)</small></label><label class="arquivo" for="d2bv${k}"><input type="file" id="d2bv${k}" data-test="d2-bug-evidencia-${k + 1}" accept="image/*,video/*"><span class="btn sec peq">Escolher arquivo</span><span class="nome" id="d2bvn${k}" data-test="d2-bug-evidencia-nome-${k + 1}">${b.evidencia ? esc(b.evidencia) : 'Nenhum arquivo escolhido'}</span></label></div>
            <div class="d2-ba"><span class="erro" id="d2berr${k}" role="alert"></span><button type="button" class="btn peq" data-d2b="${k}" data-test="d2-salvar-bug-${k + 1}">${id ? 'Atualizar bug' : 'Salvar bug'}</button></div></div>`; }).join('')}
        <div class="dn" data-test="d2-bugs"><span>Bugs ligados ao FD-130</span><b>${nb}</b></div></div>
      <div class="d2-p"><h4>3 · Onde cada teste mora</h4>
        ${D2_ONDE.map(([t], i) => `<div class="d2-l"><span>${t}</span><select class="in" data-d2o="${i}" data-test="d2-onde-${i + 1}"><option value="">Escolhe…</option>${op('smoke', 'Smoke', onde[i])}${op('regressivo', 'Regressivo da noite', onde[i])}${op('manual', 'Manual antes de subir', onde[i])}</select></div>`).join('')}</div>
      <div class="dbt"><span class="d2-salvo" id="d2Salvo" data-test="d2-salvo" aria-live="polite">Suas respostas são salvas sozinhas, a cada mudança.</span><button class="btn" id="d2Fim" data-test="entregar-desafio2">Entregar desafio</button></div></div>`;
  }
  const r = x.resultado || d2Nota(d), L = (n, t, v) => `<div class="dl"><span>${t}</span><b>${n}</b><i>${v}</i></div>`;
  return `<div class="desafio ${r.passou ? 'passou' : 'nao'}" data-test="desafio2-resultado"><div class="dk">DESAFIO 2 · RESULTADO</div><h3>${r.passou ? 'Promovido!' : 'Ainda não foi dessa vez'}</h3>
    <div class="dtot"><b data-test="nota-desafio2">${r.total}</b><span>de 100</span></div>
    ${L(`${r.pPlano}/30`, 'Revisão do plano da IA', `${r.pPlano} de 30`)}${L(`${r.achados.length}/3`, 'Bugs escondidos que você achou', `${r.pBug} de 40`)}${L(`${r.certosOnde}/6`, 'Testes no lugar certo', `${r.pOnde} de 30`)}
    ${r.passou ? '<a class="btn" href="efetivacao.html?nivel=pleno" data-test="ir-cartao-pleno">Pegar meu cartão de promoção</a>' : `<p>Pra passar: 70 pontos e pelo menos 2 bugs. Revisa o plano, testa de novo e reporta o que achar.</p><button class="btn" id="d2De" data-test="tentar-de-novo2">Tentar de novo</button>`}</div>`;
}
function ligaDesafio2(d, refaz) {
  const avisa = () => { const el = $('#d2Salvo'); if (!el) return; el.textContent = '✓ Salvo'; el.classList.add('ok'); clearTimeout(avisa.t); avisa.t = setTimeout(() => { el.textContent = 'Suas respostas são salvas sozinhas, a cada mudança.'; el.classList.remove('ok'); }, 2200); };
  const guarda = (fn) => { const dd = dados(); dd.d2 = dd.d2 || {}; fn(dd.d2); salvar(); avisa(); };
  if ($('#d2Go')) $('#d2Go').onclick = () => { guarda((x) => { x.inicio = agora(); x.tentativa = (x.tentativa || 0) + 1; }); location.reload(); };
  if ($('#d2De')) $('#d2De').onclick = () => { guarda((x) => { x.entregue = null; x.resultado = null; x.tentativa = (x.tentativa || 0) + 1; }); location.reload(); };
  $$('[data-d2p]').forEach((el) => { el.onchange = () => { guarda((x) => { x.plano = { ...(x.plano || {}), [el.dataset.d2p]: el.value }; }); toast(`Linha ${+el.dataset.d2p + 1} salva`); }; });
  $$('[data-d2o]').forEach((el) => { el.onchange = () => { guarda((x) => { x.onde = { ...(x.onde || {}), [el.dataset.d2o]: el.value }; }); toast('Salvo'); }; });
  const salvaFalta = () => { const v = $('#d2Falta').value.trim(), st = $('#d2FaltaSt'); guarda((x) => { x.falta = v; }); st.textContent = v ? '✓ Salvo. Dá pra mudar até entregar o desafio.' : 'Escreve o caso que falta antes de salvar.'; st.classList.toggle('ok', !!v); };
  if ($('#d2Falta')) { $('#d2Falta').oninput = () => { $('#d2FaltaSt').textContent = 'Clica em Salvar (ou aperta Enter).'; $('#d2FaltaSt').classList.remove('ok'); };
    $('#d2Falta').onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); salvaFalta(); } }; $('#d2FaltaOk').onclick = salvaFalta; }
  [0, 1, 2].forEach((k) => { const f = $(`#d2bv${k}`); if (f) f.onchange = () => { $(`#d2bvn${k}`).textContent = f.files[0] ? f.files[0].name : 'Nenhum arquivo escolhido'; }; });
  $$('[data-d2b]').forEach((bt) => { bt.onclick = () => {
    const k = +bt.dataset.d2b, v = (q) => $(`#${q}${k}`).value.trim(), err = $(`#d2berr${k}`);
    const arq = $(`#d2bv${k}`).files[0], jaTem = (() => { const dd0 = dados(), id0 = ((dd0.d2 || {}).slots || [])[k], c0 = id0 && dd0.cards.find((x) => x.id === id0); return c0 && c0.evidencia; })();
    const falta = [['d2bt', 'o título'], ['d2bp', 'os passos'], ['d2be', 'o resultado esperado'], ['d2bo', 'o resultado obtido']].filter(([q]) => !v(q)).map(([, n]) => n);
    const fraco = [];
    if (v('d2bt') && v('d2bt').split(/\s+/).length < 4) fraco.push('o título precisa dizer o que está errado numa frase (pelo menos 4 palavras)');
    if (v('d2bp') && v('d2bp').split(/\n|\d+\.\s/).filter((x) => x.trim().length > 3).length < 2) fraco.push('os passos precisam ter pelo menos 2 passos (1. … 2. …)');
    if (v('d2be') && v('d2be').length < 10) fraco.push('o esperado precisa dizer o que deveria acontecer');
    if (v('d2bo') && v('d2bo').length < 10) fraco.push('o obtido precisa dizer o que aconteceu de verdade');
    if (fraco.length && !falta.length) { err.textContent = 'Quase: ' + fraco.join('; ') + '.'; return; }
    if (!arq && !jaTem) falta.push('a evidência (o print ou o vídeo: sem ela, o dev não vê o que você viu)');
    if (falta.length) { err.textContent = 'Falta preencher ' + falta.join(', ') + '.'; return; }
    err.textContent = '';
    const dd = dados(); dd.d2 = dd.d2 || {}; dd.d2.slots = dd.d2.slots || []; let id = dd.d2.slots[k], c = id && dd.cards.find((x) => x.id === id);
    if (!c) { id = 'BUG-' + String(dd.proximoBug++).padStart(2, '0'); c = { id, coluna: 'afazer', resp: 'gabriela', tipo: 'bug', prioridade: 'Alta', relacionado: 'FD-130', cenario: '', evidencia: '', criterios: [], ok: [], comentarios: [], criadoEm: agora() }; dd.cards.push(c); dd.d2.slots[k] = id; (dd.chat.bugs = dd.chat.bugs || []).push({ de: 'voce', tx: `Abri o ${id}: ${v('d2bt')}`, quando: agora() }); }
    Object.assign(c, { titulo: v('d2bt'), passos: v('d2bp'), esperado: v('d2be'), obtido: v('d2bo') }); if (arq) c.evidencia = arq.name;
    salvar(); refaz(); d2ConfereRelato(c, document.querySelector(`[data-test=d2-bug-${k + 1}]`));
  }; });
  if ($('#d2Fim')) $('#d2Fim').onclick = () => {
    const bt = $('#d2Fim'); if (!bt.dataset.ok) { bt.dataset.ok = 1; bt.textContent = 'Confirmar entrega'; bt.setAttribute('data-test', 'confirmar-entrega2'); return; }
    const dd = dados(); dd.d2 = dd.d2 || {}; dd.d2.entregue = agora(); const r = d2Nota(dd); dd.d2.resultado = r;
    const ch = (dd.chat['time-produto'] = dd.chat['time-produto'] || []);
    if (r.passou) { dd.conquistas.push('d2'); dd.promovidoEm = agora(); dd.festaPendente = 'pleno'; daDiploma('pleno', { nota: r.total, bugs: r.achados.length }); ch.push({ de: 'lucas', tx: `Desafio entregue: ${r.total} pontos e ${r.achados.length} de 3 bugs. Parabéns: você é QA pleno! 🎉`, quando: agora() }); }
    else ch.push({ de: 'lucas', tx: `Recebi o desafio: ${r.total} pontos e ${r.achados.length} de 3 bugs. Ainda não deu. Olha de novo o plano da IA e testa do jeito que o cliente vai usar: no celular.`, quando: agora() });
    salvar(); refaz(); if (r.passou) setTimeout(() => conquista(D2_MISSAO), 400);
  };
}
// tela do chamado com fotos: desenha as fotos no tamanho original (bug do FD-130). Fotos grandes travam a tela antes de aparecer.
// o que o aluno fez de verdade no site (o bug só conta na nota do D2 se ele reproduziu)
const provaD2 = (k) => { const d = dados(); if (!d) return; d.d2 = d.d2 || {}; d.d2.provas = d.d2.provas || {}; if (!d.d2.provas[k]) { d.d2.provas[k] = agora(); salvar(); } };
// D2: o Comilão mora no servidor (fora da tela). A prova é o report: bug do FD-130 que reproduziu o 201 com foto de mais de 5 MB derrota o chefão
const mbTexto = (t) => Math.max(0, ...[...t.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:mb|mega)/gi)].map((m) => parseFloat(m[1].replace(',', '.'))), ...[...t.matchAll(/\b(\d{7,})\b/g)].map((m) => +m[1] / 1048576));
function d2ConfereRelato(b, el) {
  if (!b || b.relacionado !== 'FD-130' || !b.evidencia) return; const t = textoBug(b), [, a1, a2] = D2_BUGS[0];
  if (!(a1.test(t) && a2.test(t) && /\b201\b|created|aceit/i.test(t) && mbTexto(t) > 5)) return;
  b.chefao = b.chefao || 'comilao'; salvar(); if (typeof window.bsFlagraRelato === 'function') window.bsFlagraRelato('comilao', el);
}
function fotosPesadas(x) {
  const mb = (x.fotos || []).reduce((s, f) => s + (f.tamanho || 0), 0) / 1048576;
  if (mb > 6) { provaD2('lenta'); window.__fdLenta = mb; const fim = performance.now() + mb * 420; while (performance.now() < fim) { /* desenhando a foto inteira */ } }
}

// ---------- link da aula (aula.html?ep=16) ----------
// Um link por aula prática: já leva pra tela certa. Se o aluno ainda não chegou nessa aula, oferece pular pra ela (com backup do progresso).
// saves na ordem do curso (Desafio 1 entre EP14 e EP15, Desafio 2 entre EP66 e EP67), com o selo certo
const aulaDoSave = (x) => (/Desafio 2/.test(x.nome) ? 66.5 : /Desafio 1/.test(x.nome) ? 14.5 : x.id === 'inicio' ? 0 : +((/EP(\d+)/.exec(x.nome) || [0, 0])[1]));
const SAVES_ORDEM = () => SAVES.map((x, i) => [x, i]).sort((a, b) => aulaDoSave(a[0]) - aulaDoSave(b[0]) || a[1] - b[1]).map(([x]) => x);
const seloSave = (x) => (/Desafio 2/.test(x.nome) ? 'D2' : /Desafio 1/.test(x.nome) ? 'D1' : (x.nome.match(/EP\d+/) || ['EP00'])[0]);
const AULA_SAVE = { 0: 'inicio', 1: 'inicio', 2: 'inicio', 3: 'inicio', 4: 'ep04p', 5: 'ep04', 6: 'ep06', 7: 'ep07', 8: 'ep08', 9: 'ep10', 10: 'ep10', 11: 'ep12', 12: 'ep12', 13: 'ep14', 14: 'ep14', 14.5: 'd1', 15: 'ep16', 16: 'ep16', 17: 'ep18', 18: 'ep18', 19: 'ep20', 20: 'ep20', 21: 'm4', 22: 'm4', 23: 'm4ep23', 24: 'm4ep24', 25: 'm4ep25', 26: 'm4ep26', 27: 'm4ep27', 28: 'm4ep28', 29: 'm4ep29', 30: 'm5ep31', 31: 'm5ep31', 32: 'm5ep32', 33: 'm5ep33', 34: 'm5ep34', 35: 'm5ep35', 36: 'm5ep36', 37: 'm5ep37', 38: 'm6ep39', 39: 'm6ep39', 40: 'm6ep40', 41: 'm6ep41', 42: 'm6ep42', 43: 'm6ep43', 44: 'm6ep44', 45: 'm6ep45', 46: 'm7ep46', 47: 'm7ep47', 48: 'm7ep48', 49: 'm7ep49', 50: 'm7ep50', 51: 'm7ep51', 52: 'm7ep52', 53: 'm8ep53', 54: 'm8ep54', 55: 'm8ep55', 56: 'm8ep56', 57: 'm8ep57', 58: 'm8ep58', 59: 'm8ep59', 60: 'm8ep60', 61: 'm9ep61', 62: 'm9ep62', 63: 'm9ep63', 64: 'm9ep64', 65: 'm9ep65', 66: 'm9ep66', 66.5: 'd2', 67: 'm9ep67' };
PAGINAS.aula = () => {
  const n = numAula(qs.get('ep') || ''); if (Number.isNaN(n)) return location.replace('dashboard.html');
  if (!sessao() || !contas()[sessao()]) return location.replace('index.html?volta=' + encodeURIComponent('aula.html?ep=' + qs.get('ep')));
  if (!dados()) { D = semente(); salvar(); }
  const d = dados(), m = n === 14.5 ? D1_MISSAO : n === 66.5 ? D2_MISSAO : MISSOES.find((x) => numAula(x.aula) === n), destino = m ? m.link : 'dashboard.html';
  const onde = numAula(proximaAula(d)), feita = m && (d.conquistas || []).includes(m.id);
  const marca = () => { const dd = dados(); dd.ultimaAula = { n, quando: agora() }; salvar(); };
  if (!m) { marca(); return location.replace('dashboard.html'); }  // aula teórica: só registra onde o aluno está
  // entre onde o aluno está e essa aula só tem teoria (ex.: EP21 → EP22)? então essa já é a aula dele
  const cq = d.conquistas || [], faltaAntes = MISSOES.some((x) => { const k = numAula(x.aula); return k >= onde && k < n && !cq.includes(x.id); }) || (onde <= 14.5 && n > 14.5 && !cq.includes('d1'));
  if (n <= onde || feita || !faltaAntes) { marca(); return location.replace(destino); }  // aula atual ou que já passou: vai direto
  const sv = SAVES.find((x) => x.id === (AULA_SAVE[n] || 'm4'));
  casca('aula', topo(`Prática do ${nomeAula(n)}`, m ? m.titulo : 'Aula do curso') + `<div class="aula-pula" data-test="aula-pular">
    <p>Pelo seu FlowDesk, você está no <b>${nomeAula(onde)}</b>. Essa prática é do <b>${nomeAula(n)}</b>, mais pra frente.</p>
    <p class="dica">Dá pra pular direto pra cá: o FlowDesk monta tudo como você estaria no começo do ${nomeAula(n)}. O seu progresso de agora fica guardado e dá pra voltar nele em Configurações.</p>
    <div class="aula-b"><button class="btn" id="aulaPula" data-test="aula-confirmar">Pular pro ${nomeAula(n)}</button><a class="btn sec" href="dashboard.html">Continuar de onde parei</a></div></div>`);
  $('#aulaPula').onclick = () => { LS.set('fd:backup:' + sessao(), { quando: agora(), aula: nomeAula(onde), dados: LS.get(chaveDados(), null) }); D = null; const nv = sv.monta(); nv.ultimaAula = { n, quando: agora() }; LS.set(chaveDados(), nv); recado(`Pronto: você está no começo do ${nomeAula(n)}.`); location.href = destino; };
};

// ---------- início ----------
// ?save=<id> (pros testes automatizados): sem ninguém logado, entra com a conta de teste; troca os dados e recarrega sem o parâmetro
function saveDaUrl() {
  const sv = SAVES.find((x) => x.id === qs.get('save')); if (!sv) return false;
  if (!sessao() || !contas()[sessao()]) { const cs = contas(), e = 'aluno@teste.com'; if (!cs[e]) { cs[e] = { nome: 'Aluno Teste', senha: '123456', criadaEm: agora() }; LS.set('fd:contas', cs); } LS.set('fd:sessao', e); }
  D = null; LS.set(chaveDados(), { ...sv.monta(), saveDe: sv.id });
  const u = new URL(location.href); u.searchParams.delete('save'); if (document.body.dataset.page === 'login') u.pathname = u.pathname.replace(/[^/]*$/, 'dashboard.html');
  location.replace(u.toString()); return true;
}
(function () {
  const p = document.body.dataset.page;
  if (qs.get('save') && saveDaUrl()) return;
  if (REGR.size) document.body.classList.add(...[...REGR].map((x) => 'regr-' + x));
  if (p !== 'login') {
    if (p !== 'aula' && (!sessao() || !contas()[sessao()])) return location.replace('index.html');
    if (p === 'aula') return PAGINAS.aula();
    if (!dados()) { D = semente(); salvar(); }
  }
  PAGINAS[p]();
  if (REGR.size || API_REDE || LENTO) { const b = document.createElement('div'); b.className = 'regr-selo'; b.dataset.test = 'modo-regressao'; b.textContent = [REGR.size ? 'Modo regressão: ' + [...REGR].join(', ') : '', API_REDE ? 'API pela rede' : '', LENTO ? 'Rede lenta' : ''].filter(Boolean).join(' · '); document.body.appendChild(b); }
})();

// o balão da missão na barra lateral: a barra rola (overflow), então o balão usa position:fixed pra não ser cortado
(() => {
  const poe = (m) => { const p = m.querySelector('.pop'); if (!p) return;
    if (innerWidth <= 900) { p.style.position = p.style.left = p.style.bottom = p.style.top = ''; return; }
    const r = m.getBoundingClientRect(); p.style.position = 'fixed'; p.style.left = (r.right + 16) + 'px'; p.style.top = 'auto'; p.style.bottom = Math.max(8, innerHeight - r.bottom) + 'px'; };
  const alvo = (e) => { const m = e.target && e.target.closest && e.target.closest('.missao-side'); if (m) poe(m); };
  document.addEventListener('mouseover', alvo); document.addEventListener('focusin', alvo);
})();
