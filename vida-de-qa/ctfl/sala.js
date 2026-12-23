/* Sala de Prova do CTFL: a prova (ou o estudo), o cronômetro, o resultado por capítulo e as explicações do Vini.
   As questões e o gabarito ficam no servidor: a página só recebe a prova sorteada e, no fim, a correção. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var qs = new URLSearchParams(location.search);
  var API = qs.get('api') === 'local' ? 'http://localhost:8787' : 'https://flowdesk-progresso.tsvini111.workers.dev';
  var mk = function (st) { return { get: function (k) { try { return JSON.parse(st.getItem(k)); } catch (e) { return null; } }, set: function (k, v) { try { st.setItem(k, JSON.stringify(v)); } catch (e) { } }, del: function (k) { try { st.removeItem(k); } catch (e) { } } }; };
  var LS = mk(window.localStorage), SS = mk(window.sessionStorage);
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var L = 'ABCDE';
  // a resposta é um número ou, nas questões de duas respostas, uma lista
  function tem(r, j) { return Array.isArray(r) ? r.indexOf(j) >= 0 : r === j; }
  function feita(q, r) { return q.sel ? Array.isArray(r) && r.length === q.sel : r != null; }
  function letras(r) { return r == null ? '' : (Array.isArray(r) ? r.map(function (j) { return L[j]; }).join(' e ') : L[r]); }
  function respondidas() { return P.qs.filter(function (q, i) { return feita(q, P.resp[i]); }).length; }
  // ---------- o quadro da questão: lista, pares pra associar, tabela, história, código e diagrama de estados ----------
  function figHTML(f) {
    if (!f) return '';
    var li = function (r, t) { return '<li><b>' + r + '.</b><span>' + esc(t) + '</span></li>'; };
    if (f.tipo === 'lista') return '<ul class="fg fg-lista">' + f.itens.map(function (t, i) { return li(f.num ? i + 1 : ['i', 'ii', 'iii', 'iv', 'v'][i], t); }).join('') + '</ul>';
    if (f.tipo === 'pares') return '<div class="fg fg-pares"><ul>' + f.a.map(function (t, i) { return li(i + 1, t); }).join('') + '</ul><ul>' + f.b.map(function (t, i) { return li(L[i], t); }).join('') + '</ul></div>';
    if (f.tipo === 'tabela') return '<div class="fg fg-rola" tabindex="0" role="group" aria-label="Tabela da questão"><table class="fg-tab"><thead><tr>' + f.cab.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + f.lin.map(function (l) { return '<tr>' + l.map(function (c, i) { return i ? '<td>' + esc(c) + '</td>' : '<th scope="row">' + esc(c) + '</th>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' + (f.nota ? '<p class="fg-nota">' + esc(f.nota) + '</p>' : '');
    if (f.tipo === 'texto') return '<div class="fg fg-tx"><b>' + esc(f.tit) + '</b>' + f.lin.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>';
    if (f.tipo === 'codigo') return '<pre class="fg fg-cod" tabindex="0">' + f.lin.map(esc).join('\n') + '</pre>';
    if (f.tipo === 'estados') return '<div class="fg fg-rola" tabindex="0" role="group" aria-label="Diagrama de estados">' + estadosSVG(f) + '</div>';
    return '';
  }
  function estadosSVG(f) {
    var N = {}, W = 760, r1 = function (v) { return Math.round(v * 10) / 10; };
    f.nos.forEach(function (n) { N[n[0]] = { x: n[1], y: n[2], w: Math.max(74, n[0].length * 9.4 + 30) / 2, h: 23 }; });
    var borda = function (n, px, py, folga) { var dx = px - n.x, dy = py - n.y, t = Math.min(dx ? (n.w + folga) / Math.abs(dx) : 1e9, dy ? (n.h + folga) / Math.abs(dy) : 1e9); return [n.x + dx * t, n.y + dy * t]; };
    var setas = f.setas.map(function (s) {
      var a = N[s[0]], b = N[s[1]], c = s[3] || 0, dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy), cx = (a.x + b.x) / 2 - dy / d * c, cy = (a.y + b.y) / 2 + dx / d * c;
      var p = borda(a, cx, cy, 1), q = borda(b, cx, cy, 4), mx = (p[0] + 2 * cx + q[0]) / 4, my = (p[1] + 2 * cy + q[1]) / 4, reta = Math.abs(dy) < 5;
      return '<path d="M' + r1(p[0]) + ' ' + r1(p[1]) + 'Q' + r1(cx) + ' ' + r1(cy) + ' ' + r1(q[0]) + ' ' + r1(q[1]) + '" marker-end="url(#fgSeta)"/><text x="' + r1(mx) + '" y="' + r1(reta ? (c && dx < 0 ? my + 19 : my - 9) : my + 5) + '">' + esc(s[2]) + '</text>';
    }).join('');
    return '<svg class="fg-est" viewBox="0 0 ' + W + ' ' + f.h + '" width="' + W + '" height="' + f.h + '" role="img" aria-label="' + esc(f.setas.map(function (s) { return s[0] + ' vai pra ' + s[1] + ' com ' + s[2]; }).join('; ')) + '"><defs><marker id="fgSeta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs>' + setas +
      f.nos.map(function (n) { var o = N[n[0]]; return '<g><rect x="' + r1(o.x - o.w) + '" y="' + (o.y - o.h) + '" width="' + r1(o.w * 2) + '" height="' + o.h * 2 + '" rx="12"/><text x="' + o.x + '" y="' + (o.y + 5) + '">' + esc(n[0]) + '</text></g>'; }).join('') + '</svg>';
  }
  function enunHTML(q) { return '<p class="enun">' + esc(q.q) + '</p>' + figHTML(q.fig) + (q.q2 ? '<p class="enun">' + esc(q.q2) + '</p>' : ''); }
  var CAPS = { 1: 'Fundamentos de teste', 2: 'Teste ao longo do ciclo de vida', 3: 'Teste estático', 4: 'Análise e modelagem de teste', 5: 'Gerenciamento das atividades de teste', 6: 'Ferramentas de teste' };
  var sess = LS.get('fd:ctfl:sessao'), eu = null, P = null, tic = null;
  // a prova em andamento fica no navegador: fechar a aba sem querer não perde a prova (nem a grátis do dia)
  var KP = 'fd:ctfl:prova';
  (function () { var velha = SS.get(KP); if (velha && !LS.get(KP)) LS.set(KP, velha); SS.del(KP); })();
  var HIST = 'fd:ctfl:historico';

  // quem chega pela aula de Setup do curso (Udemy) não vê prêmio de curso, cupom nem pedido de e-mail. Vale daí em diante, neste navegador
  // (o número é o momento em que virou aluno: uma lendária achada antes disso continua valendo o prêmio)
  var ALUNO = +LS.get('fd:ctfl:aluno') || 0;
  function viraAluno() { if (!ALUNO) { ALUNO = Date.now(); LS.set('fd:ctfl:aluno', ALUNO); } }
  if (qs.get('origem') === 'udemy') viraAluno();
  var semCurso = function (le) { return !!ALUNO && !(le && (le.pedido || le.quando < ALUNO)); };
  function telaDoAluno() { if (ALUNO) document.documentElement.classList.add('aluno'); }
  telaDoAluno();

  function aviso(t) { var e = $('#sToast'); e.textContent = t; e.classList.add('on'); clearTimeout(aviso.t); aviso.t = setTimeout(function () { e.classList.remove('on'); }, 3500); }
  // um número sorteado que diz pro servidor que é o mesmo navegador (a prova grátis é por pessoa, não por internet)
  var NAV = LS.get('fd:ctfl:nav');
  if (!/^[0-9a-f]{32}$/.test(NAV || '')) { NAV = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function (x) { return x.toString(16).padStart(2, '0'); }).join(''); LS.set('fd:ctfl:nav', NAV); }
  function pede(rota, corpo) {
    var b = Object.assign({ nav: NAV }, sess ? { t: sess.t } : {}, corpo || {});
    return fetch(API + rota, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 401 && sess && rota.indexOf('/conta/') < 0) { sess = null; LS.del('fd:ctfl:sessao'); } return { s: r.status, j: j }; }); })
      .catch(function () { return { s: 0, j: { erro: 'Sem conexão com o servidor. Tente de novo.' } }; });
  }
  // ---------- a inscrição: um número no lugar de e-mail e senha (sai sozinho na primeira vez que a pessoa precisa dele) ----------
  function entrou(j) { sess = { t: j.token, num: j.numero }; LS.set('fd:ctfl:sessao', sess); }
  // as provas feitas neste navegador antes da inscrição passam pra ela, com os giros
  function adota() {
    var ids = (LS.get(GIROS) || []).map(function (x) { return x.id; }).concat(P ? [P.id] : [], ULTIMA ? [ULTIMA] : [], (LS.get(KP) || {}).id || []);
    return ids.length ? pede('/ctfl/adota', { ids: ids }) : Promise.resolve();
  }
  var criando = null, ULTIMA = null;
  function comInscricao() {
    if (sess) return Promise.resolve(true);
    if (!criando) criando = pede('/ctfl/inscricao').then(function (r) {
      if (r.s !== 201) { criando = null; aviso((r.j && r.j.erro) || 'Não consegui criar a sua inscrição. Tente de novo.'); return false; }
      entrou(r.j); return adota().then(carregaEu).then(function () { criando = null; aoEntrar(); return true; });
    });
    return criando;
  }
  // a senha nunca sai do navegador: vai só a chave derivada (a mesma conta do FlowDesk)
  function chaveDe(email, senha) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']).then(function (k) {
      return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('flowdesk|' + email.trim().toLowerCase()), iterations: 100000 }, k, 256);
    }).then(function (b) { return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join(''); });
  }
  var dmy = function (s) { return s ? s.slice(8, 10) + '/' + s.slice(5, 7) : ''; };
  var mmss = function (s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // ---------- início ----------
  function tela(id) { ['#sInicio', '#sProva', '#sRes'].forEach(function (x) { $(x).hidden = x !== id; }); window.scrollTo(0, 0); }
  // o cartão de acesso ainda não saiu: ele vem com o curso de CTFL. No lançamento, virar pra true e trocar os "em breve" do index.html
  var CARTAO = false;
  function carregaEu() { return pede('/ctfl/eu').then(function (r) { eu = r.s === 200 ? r.j : { conta: false, acesso: false, gratis: false, erro: r.j.erro }; if (eu.acesso && !ALUNO) { viraAluno(); telaDoAluno(); poeAviso(); } desenhaInicio(); }); }
  function desenhaConta() {
    var c = $('#sConta');
    if (sess) c.innerHTML = (sess.num ? '<button type="button" class="insc" id="cCartao" title="Ver o meu cartão de inscrição"><span>Inscrição</span> <b>' + esc(sess.num) + '</b></button>' : '<b class="insc-email">' + esc(sess.email) + '</b>') +
      (eu && eu.acesso ? '<span class="tag ok">cartão ativo</span>' : '') + '<button type="button" class="link" id="cSair">Sair</button>';
    else c.innerHTML = '<button type="button" class="btn sec peq" id="cEntrar">Já tenho inscrição</button>';
    var liga = function (id, f) { var e = $(id); if (e) e.onclick = f; };
    liga('#cCartao', abreCarteira);
    liga('#cEntrar', function () { abre('#mInsc'); });
    liga('#cSair', function () { if (sess.num) { $('#xNum').textContent = sess.num; abre('#mSair'); } else sai(); });
  }
  function sai() { sess = null; IMGS = {}; LS.del('fd:ctfl:sessao'); LS.del('fd:ctfl:nome'); $('#mSair').hidden = true; carregaEu(); }
  function desenhaInicio() {
    desenhaConta();
    var a = $('#sAcoes'), av = $('#sAviso'), h = []; av.hidden = true;
    var salva = LS.get(KP);
    if (salva && !salva.fim) h.push('<button type="button" class="btn" data-acao="continuar">Continuar a prova</button>');
    if (eu && eu.acesso) { h.push('<button type="button" class="btn" data-acao="prova">Começar uma prova</button>', '<button type="button" class="btn sec" data-acao="estudo">Modo estudo</button>'); }
    else {
      if (eu && eu.gratis) h.push('<button type="button" class="btn" data-acao="prova">Fazer a prova grátis de hoje</button>');
      else if (eu && !eu.erro && eu.rede) { av.textContent = 'Esta internet já usou todas as provas grátis de hoje. Tente por outra rede, como a do celular, ou volte amanhã.'; av.hidden = false; }
      else if (eu && !eu.erro) { av.textContent = 'Sua prova grátis de hoje já foi feita. Amanhã libera outra.' + (CARTAO ? ' Com o cartão de acesso, as provas não têm limite.' : ''); av.hidden = false; }
      if (CARTAO) h.push('<button type="button" class="btn sec" data-acao="cartao">Ativar o cartão de acesso</button>');
    }
    if (sess && eu && eu.conta) h.push('<button type="button" class="btn sec premio-bt" data-acao="colecao">Minha coleção' + (eu.colecao && eu.colecao.total ? ' <small>' + eu.colecao.tem + '/' + eu.colecao.total + '</small>' : '') + '</button>');
    if (eu && eu.erro) { av.textContent = eu.erro; av.hidden = false; }
    a.innerHTML = h.join('');
    // o fecho da página repete só o botão principal
    $('#sAcoes2').innerHTML = eu && !eu.erro && !eu.acesso && !eu.gratis && !(salva && !salva.fim) && !CARTAO ? '<p class="aviso">A próxima prova grátis libera amanhã.</p>' : h[0] || '';
    desenhaColecaoInicio(); pintaHall();
    // os giros de uma prova aprovada que a pessoa ainda não usou (valem 14 dias)
    girosGuardados().then(function (l) {
      var n = l.reduce(function (s, x) { return s + x.restantes; }, 0); if (!n || $('#sAcoes [data-acao="giros"], #sAcoes .giros-esp')) return;
      if (sess && eu && eu.proxima && !naSemana()) { a.insertAdjacentHTML('beforeend', '<p class="giros-esp">Você tem ' + (n > 1 ? n + ' giros guardados' : '1 giro guardado') + '. O próximo giro libera na segunda, ' + dmy(eu.proxima) + '.</p>'); return; }
      a.insertAdjacentHTML('afterbegin', '<button type="button" class="btn ouro" data-acao="giros">Girar a roleta <small>' + n + (n > 1 ? ' giros guardados' : ' giro guardado') + '</small></button>');
      a.querySelector('[data-acao="giros"]').onclick = function () { abreGiros(l); };
    });
    document.querySelectorAll('#sAcoes [data-acao], #sAcoes2 [data-acao]').forEach(function (b) {
      b.onclick = function () {
        var x = b.dataset.acao;
        if (x === 'continuar') { P = salva; abreProva(); }
        if (x === 'prova') regras(b);
        if (x === 'estudo') comeca(x, b);
        if (x === 'colecao') abreColecao();
        if (x === 'cartao') { $('#kTem').hidden = !!sess; $('#kErro').hidden = true; abre('#mCartao'); }
      };
    });
    pintaSala();
  }
  // a cena do topo: a carteira vazia faz o mesmo que o botão principal, e o quadro mostra a que horas a prova acabaria
  function pintaSala() {
    var bt = $('#sAcoes [data-acao="continuar"]') || $('#sAcoes [data-acao="prova"]'), m = $('#s3Mesa'), hr = $('#s3Hora'), volta = bt && bt.dataset.acao === 'continuar', d = new Date(Date.now() + 36e5);
    m.disabled = !bt; m.onclick = function () { if (bt) bt.click(); };
    m.querySelector('span').textContent = bt ? volta ? 'Voltar pra prova' : 'Começar a prova' : eu && !eu.erro ? 'Volte amanhã' : '';
    hr.innerHTML = bt && !volta ? 'Se você sentar agora, termina até as <b>' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + '</b>' : '';
  }
  setInterval(function () { if (!$('#sInicio').hidden) pintaSala(); }, 30000);

  // as regras da sala, antes do relógio começar (o relógio só começa no "Começar a prova")
  function regras(bt) {
    $('#rgGratis').hidden = !!(eu && eu.acesso);
    abre('#mRegras');
    $('#rgComeca').onclick = function () { $('#mRegras').hidden = true; comeca('prova', bt); };
    setTimeout(function () { $('#rgComeca').focus(); }, 40);
  }

  // ---------- a cartela: as 40 questões na divisão oficial (capítulo e nível K) ----------
  (function () {
    var PLANO = [[1, 2, 6, 0], [2, 2, 4, 0], [3, 2, 2, 0], [4, 0, 6, 5], [5, 1, 5, 3], [6, 1, 1, 0]], n = 0;
    $('#sCartela').innerHTML = PLANO.map(function (c) {
      var b = '';
      [1, 2, 3].forEach(function (k) { for (var i = 0; i < c[k]; i++) { n++; b += '<i class="k' + k + '" title="Questão ' + n + ', nível K' + k + '">' + n + '</i>'; } });
      return '<div class="cl"><span class="cl-cap"><b>' + c[0] + '</b>' + esc(CAPS[c[0]]) + '</span><span class="cl-bb">' + b + '</span><span class="cl-n" aria-label="' + (c[1] + c[2] + c[3]) + ' questões">' + (c[1] + c[2] + c[3]) + '</span></div>';
    }).join('');
  })();

  // ---------- a questão de exemplo (a mesma técnica que a prova sorteia, com números novos a cada clique) ----------
  (function () {
    var rnd = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
    var lista = function (l) { return l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]; };
    function gera() {
      var campo = ['quantidade de usuários do plano', 'número de anexos por card', 'prazo do card, em dias'][rnd(0, 2)];
      var mn = rnd(1, 20), mx = mn + rnd(20, 80), meio = rnd(mn + 2, mx - 2);
      var alt = [
        { t: lista([mn - 1, meio, mx + 1]) + '.', ok: true, pq: 'São três partições: abaixo de ' + mn + ' (inválida), de ' + mn + ' a ' + mx + ' (válida) e acima de ' + mx + ' (inválida). Um valor de cada partição basta.' },
        { t: lista([mn, mx]) + '.', pq: 'Os dois valores estão na mesma partição válida. Faltam as duas partições inválidas.' },
        { t: lista([mn - 1, mn, mx, mx + 1]) + '.', pq: 'Cobre as três partições, mas com quatro testes. O mínimo é três.' },
        { t: lista([mn - 6, mn - 1, mx + 1]) + '.', pq: 'Falta a partição válida, de ' + mn + ' a ' + mx + '. O ' + (mn - 6) + ' e o ' + (mn - 1) + ' estão na mesma partição.' }];
      for (var i = alt.length - 1; i > 0; i--) { var j = rnd(0, i), x = alt[i]; alt[i] = alt[j]; alt[j] = x; }
      return { q: 'No FlowDesk, o campo "' + campo + '" aceita números inteiros de ' + mn + ' a ' + mx + '. Valores fora disso são rejeitados. Usando particionamento de equivalência, só com números inteiros, qual conjunto de valores cobre todas as partições com o MENOR número de testes?', alt: alt };
    }
    var D = null, r = null;
    function desenha() {
      var h = '<p class="enun">' + esc(D.q) + '</p><div class="alts">' + D.alt.map(function (a, j) {
        var cl = 'alt' + (r == null ? '' : (a.ok ? ' certa' : (j === r ? ' errada' : '')));
        return '<button type="button" class="' + cl + '" data-j="' + j + '"' + (r == null ? '' : ' disabled') + '><span class="l">' + L[j] + '</span><span>' + esc(a.t) + '</span>' + (r == null ? '' : '<span class="pq">' + esc(a.pq) + '</span>') + '</button>';
      }).join('') + '</div>';
      if (r != null) h += viniHTML({ vini: (D.alt[r].ok ? 'Isso! ' : 'Quase. ') + 'Primeiro desenhe as partições, válidas e inválidas. Depois escolha um valor de cada.', sec: '4.2.1', lo: 'FL-4.2.1' });
      else h += '<p class="mini">Responda pra ver a correção do Vini.</p>';
      $('#dQ').innerHTML = h;
      $('#dQ').querySelectorAll('button.alt').forEach(function (b) { b.onclick = function () { r = +b.dataset.j; desenha(); }; });
    }
    function nova() { D = gera(); r = null; desenha(); }
    $('#dSorteia').onclick = nova;
    nova();
  })();

  // ---------- janelas ----------
  // a janela que abre por último fica por cima (ex.: o login aberto de dentro da roleta)
  var zModal = 60;
  function abre(id) { $(id).hidden = false; $(id).style.zIndex = ++zModal; var i = $(id).querySelector('input'); if (i) setTimeout(function () { if (!$(id).contains(document.activeElement)) i.focus(); }, 30); }
  document.querySelectorAll('.modal').forEach(function (m) {
    m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('[data-fecha]')) m.hidden = true; });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.querySelectorAll('.modal').forEach(function (m) { m.hidden = true; }); });
  $('#iEmail').onclick = function () { $('#mInsc').hidden = true; $('#cErro').hidden = true; abre('#mConta'); };
  $('#cTroca').onclick = function () { $('#mConta').hidden = true; $('#iErro').hidden = true; abre('#mInsc'); };
  $('#kTem button').onclick = function () { $('#mCartao').hidden = true; $('#iErro').hidden = true; abre('#mInsc'); };
  $('#xSim').onclick = sai;
  $('#xCartao').onclick = function () { $('#mSair').hidden = true; abreCarteira(); };
  // os dois campos aceitam os dois códigos: o número de inscrição (VINI-XXXX-XXXX) e o código do cartão de acesso (CTFL-XXXXXX)
  // (não tem como um parecer o outro: o número de inscrição nunca tem a letra L)
  function leCodigo(v) {
    var x = String(v || '').toUpperCase().replace(/[^0-9A-Z]/g, ''), c = x.replace(/^VINI/, '');
    if (c.indexOf('CTFL') === 0) return { tipo: 'ctfl', r: c.slice(4, 10), falta: c.length - 4 !== 6 };
    return { tipo: 'vini', r: c.slice(0, 8), falta: c.length !== 8, cru: x };
  }
  function escreveCodigo(inp, padrao) {
    if (inp.selectionStart !== inp.value.length) return;
    var d = leCodigo(inp.value), x = inp.value.toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (!x || 'VINI'.indexOf(x) === 0 || 'CTFL'.indexOf(x) === 0) { inp.value = x; return; }
    if (d.tipo === 'ctfl') inp.value = 'CTFL-' + d.r;
    else if (padrao === 'vini' || x.indexOf('VINI') === 0) inp.value = 'VINI-' + d.r.slice(0, 4) + (d.r.length > 4 ? '-' + d.r.slice(4) : '');
  }
  function dicas() {
    var a = leCodigo($('#iNum').value).tipo === 'ctfl', b = /^VINI./.test($('#kCod').value.toUpperCase());
    $('#iDica').hidden = !a; $('#iBtn').textContent = a ? 'Ativar o cartão de acesso' : 'Entrar';
    $('#kDica').hidden = !b; $('#kBtn').textContent = b ? 'Entrar com a inscrição' : 'Ativar';
  }
  $('#iNum').addEventListener('input', function () { escreveCodigo(this, 'vini'); $('#iErro').hidden = true; dicas(); });
  $('#kCod').addEventListener('input', function () { escreveCodigo(this, 'ctfl'); $('#kErro').hidden = true; dicas(); });
  var diz = function (er, t) { er.textContent = t; er.hidden = false; };
  function limpaCodigos() { $('#mInsc').hidden = $('#mCartao').hidden = true; $('#iNum').value = $('#kCod').value = ''; dicas(); }
  function entraCom(num, er, bt) {
    bt.disabled = true;
    return pede('/ctfl/entrar', { numero: num, t: undefined }).then(function (r) {
      bt.disabled = false;
      if (r.s !== 200) return diz(er, (r.j && r.j.erro) || 'Não deu certo. Tente de novo.');
      IMGS = {}; entrou(r.j); limpaCodigos();
      adota().then(carregaEu).then(function () { aviso('Pronto, a sua coleção está aqui.'); aoEntrar(); });
    });
  }
  function ativaCom(cod, er, bt) {
    bt.disabled = true; var nova = !sess;
    return comInscricao().then(function (ok) { return ok ? pede('/ctfl/ativar', { codigo: cod }) : { s: 0, j: { erro: 'Não consegui criar a sua inscrição. Tente de novo.' } }; }).then(function (r) {
      bt.disabled = false;
      if (!(r.j && r.j.ok)) return diz(er, (r.j && r.j.erro) || 'Não deu certo. Tente de novo.');
      limpaCodigos(); carregaEu().then(function () { if (nova) abreCarteira('Cartão ativado: a sala está liberada pra você. Este é o seu número de inscrição.'); else aviso('Cartão ativado. A sala está liberada pra você.'); });
    });
  }
  function usaCodigo(valor, er, bt, padrao) {
    er.hidden = true; var d = leCodigo(valor);
    if (d.tipo === 'ctfl') return d.falta ? diz(er, 'O código do cartão tem 6 letras e números depois do CTFL.') : ativaCom('CTFL-' + d.r, er, bt);
    if (padrao === 'ctfl' && d.cru.indexOf('VINI') !== 0) return d.cru.length === 6 ? ativaCom('CTFL-' + d.cru, er, bt) : diz(er, 'O código do cartão tem 6 letras e números depois do CTFL.');
    if (d.falta) return diz(er, 'O número tem 8 letras e números depois do VINI.');
    return entraCom('VINI-' + d.r.slice(0, 4) + '-' + d.r.slice(4), er, bt);
  }
  $('#fInsc').addEventListener('submit', function (e) { e.preventDefault(); usaCodigo($('#iNum').value, $('#iErro'), $('#iBtn'), 'vini'); });
  $('#fConta').addEventListener('submit', function (e) {
    e.preventDefault();
    var em = $('#cEmail').value.trim(), se = $('#cSenha').value, er = $('#cErro'), bt = $('#cBtn');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { er.textContent = 'Confira o e-mail.'; er.hidden = false; return; }
    if (se.length < 6) { er.textContent = 'A senha tem no mínimo 6 caracteres.'; er.hidden = false; return; }
    bt.disabled = true;
    chaveDe(em, se).then(function (k) { return pede('/conta/entrar', { email: em, chave: k }); }).then(function (r) {
      bt.disabled = false;
      if (r.j && r.j.token) { IMGS = {}; sess = { t: r.j.token, email: em.toLowerCase() }; LS.set('fd:ctfl:sessao', sess); $('#mConta').hidden = true; $('#cSenha').value = ''; adota().then(carregaEu).then(function () { aviso('Pronto, você entrou.'); aoEntrar(); }); }
      else { er.textContent = (r.j && r.j.erro) || 'Não deu certo. Tente de novo.'; er.hidden = false; }
    });
  });
  $('#fCartao').addEventListener('submit', function (e) { e.preventDefault(); usaCodigo($('#kCod').value, $('#kErro'), $('#kBtn'), 'ctfl'); });
  // copia um texto e diz se deu certo. O jeito antigo vem primeiro: ele não depende de permissão do navegador
  function copia(txt, dentro) {
    var foi = false, t = document.createElement('textarea'), foco = document.activeElement;
    try { t.value = txt; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;font-size:16px'; (dentro || document.body).appendChild(t); t.select(); t.setSelectionRange(0, txt.length); foi = document.execCommand('copy'); } catch (e) { }
    t.remove(); if (foco && foco.focus) foco.focus({ preventScroll: true });
    if (foi) return Promise.resolve(true);
    if (!navigator.clipboard || !navigator.clipboard.writeText) return Promise.resolve(false);
    return navigator.clipboard.writeText(txt).then(function () { return true; }, function () { return false; });
  }
  // o cartão de inscrição: o número, o nome (se a pessoa quiser) e o Vini
  function abreCarteira(msg) {
    msg = typeof msg === 'string' ? msg : ''; $('#iMsg').textContent = msg; $('#iMsg').hidden = !msg;
    if (!sess || !sess.num) return;
    var cv = $('#iCanvas'), nm = $('#iNome'); nm.value = LS.get('fd:ctfl:nome') || '';
    var redesenha = function () { return desenhaCarteira(cv, sess.num, nm.value.replace(/\s+/g, ' ').trim()); };
    nm.oninput = function () { LS.set('fd:ctfl:nome', nm.value); redesenha(); };
    $('#iBaixar').onclick = function () { redesenha().then(function () { baixaCanvas(cv, 'inscricao-' + sess.num.toLowerCase() + '.png'); }); };
    $('#iNumTx').textContent = sess.num;
    var bc = $('#iCopiar'); bc.textContent = 'Copiar o número';
    bc.onclick = function () {
      copia(sess.num, $('#mCarteira .caixa')).then(function (ok) {
        if (!ok) { var r = document.createRange(), sl = getSelection(); r.selectNodeContents($('#iNumTx')); sl.removeAllRanges(); sl.addRange(r); }  // não deu: deixa o número selecionado
        bc.textContent = ok ? 'Copiado!' : 'Aperte Ctrl+C pra copiar'; clearTimeout(bc.t); bc.t = setTimeout(function () { bc.textContent = 'Copiar o número'; }, ok ? 2500 : 8000);
      });
    };
    redesenha(); abre('#mCarteira');
  }

  // quantas provas foram começadas, entregues e aprovadas: só a ação e de onde a pessoa veio (o mesmo contador das visitas)
  function conta(a) {
    if (qs.get('api') === 'local') return;
    var r = ''; try { r = sessionStorage.getItem('fd_origem') || ''; } catch (e) { }
    try { fetch('https://flowdesk-visitas.tsvini111.workers.dev/s', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ a: a, r: r || qs.get('origem') || '', w: navigator.webdriver ? 1 : 0 }) }).catch(function () { }); } catch (e) { }
  }
  // ---------- a prova ----------
  function comeca(modo, bt) {
    bt.disabled = true;
    pede('/ctfl/prova', { modo: modo }).then(function (r) {
      bt.disabled = false;
      if (r.s !== 200) { aviso((r.j && r.j.erro) || 'Não consegui montar a prova.'); return carregaEu(); }
      P = { id: r.j.id, modo: r.j.modo, acesso: r.j.acesso, qs: r.j.questoes, tempo: r.j.tempo, corte: r.j.corte, resp: r.j.questoes.map(function () { return null; }), rev: r.j.questoes.map(function () { return false; }), est: {}, i: 0, inicio: Date.now(), fim: false };
      if (modo === 'prova') conta('comecou');
      salva(); abreProva();
    });
  }
  function salva() { LS.set(KP, P); }
  function abreProva() {
    tela('#sProva'); fechaFinal();
    $('#pEntregar').innerHTML = P.modo === 'estudo' ? 'Terminar<span class="lg">o estudo</span>' : 'Entregar<span class="lg">prova</span>';
    clearInterval(tic);
    $('#pFolha').open = window.innerWidth > 1000;
    P.falou = P.falou || {}; $('.fiscal').classList.remove('alerta');
    if (P.modo === 'estudo') fala('Modo estudo: você responde e eu corrijo na hora.');
    else if (!P.falou.ini) { P.falou.ini = 1; salva(); fala('Pode começar. São 60 minutos, e eu fico de olho no relógio.'); }
    else fala('Boa prova. Eu aviso quando o tempo estiver acabando.');
    if (P.modo === 'prova') { tic = setInterval(relogio, 500); relogio(); } else { $('#pRelogio').textContent = 'modo estudo'; $('#pRelogio').classList.remove('pouco'); }
    $('#pRelogio').classList.toggle('estudo', P.modo === 'estudo');
    mostra(P.i || 0);
  }
  // o Vini, fiscal da prova: fala no começo, na metade do tempo e perto do fim
  function fala(t) {
    var f = $('#pFala'); f.innerHTML = '<b>Vini:</b> ' + esc(t);
    f.style.animation = 'none'; void f.offsetWidth; f.style.animation = ''; // refaz a animação de entrada
  }
  var MARCOS = [[60, 'um'], [300, 'cinco'], [600, 'dez'], [1800, 'meia']];
  function falaDoTempo(resta) {
    for (var i = 0; i < MARCOS.length; i++) {
      var m = MARCOS[i];
      if (resta <= m[0] && !P.falou[m[1]]) {
        for (var k = i; k < MARCOS.length; k++) P.falou[MARCOS[k][1]] = 1;
        salva();
        var feitas = respondidas(), rv = P.rev.filter(Boolean).length;
        if (m[1] === 'meia') fala('Metade do tempo. Você já respondeu ' + feitas + ' de ' + P.qs.length + '.');
        if (m[1] === 'dez') fala('Faltam 10 minutos. Em branco conta como erro: não deixe nenhuma vazia.');
        if (m[1] === 'cinco') fala('Faltam 5 minutos.' + (rv ? (rv === 1 ? ' Dá uma olhada na questão que você marcou pra revisar.' : ' Dá uma olhada nas ' + rv + ' que você marcou pra revisar.') : ''));
        if (m[1] === 'um') fala('Último minuto!');
        return;
      }
    }
  }
  function relogio() {
    var resta = P.tempo - (Date.now() - P.inicio) / 1000, r = $('#pRelogio');
    r.textContent = mmss(resta); r.classList.toggle('pouco', resta < 300);
    $('.fiscal').classList.toggle('alerta', resta < 300);
    falaDoTempo(resta);
    if (resta <= 0) { clearInterval(tic); aviso('O tempo acabou. A prova foi entregue.'); entrega(); }
  }
  function mostra(i) {
    P.i = i; salva();
    var q = P.qs[i], est = P.est[q.n];
    $('#pCont').innerHTML = '<span class="lg">Questão </span>' + (i + 1) + '<span class="lg"> de </span><span class="sm"> / </span>' + P.qs.length;
    var feitas = respondidas();
    $('#pProg').style.width = (100 * feitas / P.qs.length) + '%';
    $('#pResp').textContent = feitas + ' de ' + P.qs.length;
    var r = P.resp[i], n = q.sel ? (r || []).length : 0;
    var h = '<p class="q-n">Questão ' + (i + 1) + '</p>' + enunHTML(q) + '<p class="sel">' + (q.sel ? 'Selecione DUAS opções.' + (est ? '' : '<span>' + (n === 0 ? '' : n === 1 ? 'Falta marcar 1' : 'As duas marcadas') + '</span>') : 'Selecione UMA opção.') + '</p><div class="alts">' + q.alt.map(function (t, j) {
      var m = tem(r, j), cl = 'alt' + (q.sel ? ' multi' : '') + (m ? ' marcada' : '') + (est ? (tem(est.certa, j) ? ' certa' : (m ? ' errada' : '')) : '');
      return '<button type="button" class="' + cl + '" data-j="' + j + '" aria-pressed="' + (m ? 'true' : 'false') + '"' + (est ? ' disabled' : '') + '><span class="l">' + L[j] + '</span><span>' + esc(t) + (est && tem(est.certa, j) && !m ? ' <em class="faltou">era certa</em>' : '') + '</span>' + (est ? '<span class="pq">' + esc(est.pq[j]) + '</span>' : '') + '</button>';
    }).join('') + '</div>' + (P.modo === 'estudo' && q.sel && !est ? '<p class="acoes"><button type="button" class="btn" id="pCorrige"' + (n === q.sel ? '' : ' disabled') + '>Corrigir</button></p>' : '') + (est ? viniHTML(est, true) : '');
    $('#pQuestao').innerHTML = h;
    $('#pQuestao').querySelectorAll('.alt').forEach(function (b) { b.onclick = function () { responde(i, +b.dataset.j); }; });
    if ($('#pCorrige')) $('#pCorrige').onclick = function () { corrige(i); };
    $('#pRev').checked = !!P.rev[i];
    // na última questão, o "Próxima" vira o caminho pra entregar
    var ult = i === P.qs.length - 1, px = $('#pProx');
    $('#pAnt').disabled = i === 0; px.disabled = false;
    px.textContent = ult ? (P.modo === 'prova' ? 'Revisar e entregar' : 'Terminar o estudo') : 'Próxima';
    px.classList.toggle('sec', !ult);
    grade();
    // a questão nova aparece inteira, logo abaixo da barra do cronômetro
    var topo = $('.topo').offsetHeight + $('.barra').offsetHeight + 24, y = $('#pQuestao').getBoundingClientRect().top + window.scrollY - topo;
    if (window.scrollY > y) window.scrollTo(0, Math.max(0, y));
  }
  function corrige(i) {
    var q = P.qs[i];
    pede('/ctfl/resp', { id: P.id, n: q.n, r: P.resp[i] }).then(function (r) { if (r.s === 200) { P.est[q.n] = r.j; salva(); mostra(i); } else aviso((r.j && r.j.erro) || 'Não consegui corrigir agora.'); });
  }
  function responde(i, j) {
    var q = P.qs[i];
    if (q.sel) {
      // duas respostas: clicar marca e desmarca. Com as duas marcadas, precisa desmarcar uma pra trocar
      var l = Array.isArray(P.resp[i]) ? P.resp[i].slice() : [], k = l.indexOf(j);
      if (k >= 0) l.splice(k, 1); else if (l.length < q.sel) l.push(j); else return aviso('Você já marcou duas. Desmarque uma pra trocar.');
      P.resp[i] = l.length ? l.sort(function (a, b) { return a - b; }) : null;
    } else P.resp[i] = j;
    salva();
    if (P.modo === 'estudo') { if (q.sel) mostra(i); else corrige(i); }
    else {
      mostra(i);
      if (!P.falou.todas && respondidas() === P.qs.length) { P.falou.todas = 1; salva(); fala('Respondeu todas. Quando quiser, é só entregar.'); }
    }
  }
  function grade() {
    // a folha de respostas: uma linha por questão, com as bolinhas A, B, C e D
    $('#pGrade').innerHTML = P.qs.map(function (q, i) {
      var r = P.resp[i], st = feita(q, r) ? 'respondida, letra ' + letras(r) : (r != null ? 'falta marcar uma' : 'em branco');
      return '<button type="button" data-i="' + i + '" class="' + (P.rev[i] ? 'rev' : '') + (i === P.i ? ' atual' : '') + '" aria-label="Questão ' + (i + 1) + ', ' + st + (P.rev[i] ? ', marcada pra revisar' : '') + '"' + (i === P.i ? ' aria-current="true"' : '') + '><span class="n">' + String(i + 1).padStart(2, '0') + '</span>' +
        q.alt.map(function (t, j) { return '<span class="b' + (tem(r, j) ? ' on' : '') + '">' + L[j] + '</span>'; }).join('') + '</button>';
    }).join('');
    $('#pGrade').querySelectorAll('button').forEach(function (b) { b.onclick = function () { mostra(+b.dataset.i); }; });
  }
  document.addEventListener('keydown', function (e) {
    if ($('#sProva').hidden || !P || P.fim || !$('#pFinal').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('.modal:not([hidden])') || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    var k = e.key.toLowerCase(), j = 'abcde'.indexOf(k);
    if (j < 0 && /^[1-5]$/.test(k)) j = +k - 1;
    if (j >= 0) { var b = $('#pQuestao .alt[data-j="' + j + '"]'); if (b && !b.disabled) { e.preventDefault(); responde(P.i, j); } }
    else if (k === 'arrowright' && P.i < P.qs.length - 1) { e.preventDefault(); mostra(P.i + 1); }
    else if (k === 'arrowleft' && P.i > 0) { e.preventDefault(); mostra(P.i - 1); }
    else if (k === 'r') { e.preventDefault(); P.rev[P.i] = !P.rev[P.i]; $('#pRev').checked = P.rev[P.i]; salva(); grade(); }
  });
  addEventListener('beforeunload', function (e) { if (P && !P.fim && P.modo === 'prova' && !$('#sProva').hidden) { e.preventDefault(); e.returnValue = ''; } });
  $('#pAnt').onclick = function () { if (P.i > 0) mostra(P.i - 1); };
  $('#pProx').onclick = function () { if (P.i < P.qs.length - 1) mostra(P.i + 1); else $('#pEntregar').onclick(); };
  $('#pRev').onchange = function () { P.rev[P.i] = this.checked; salva(); grade(); };
  $('#pEntregar').onclick = function () {
    if (P.modo === 'prova') return abreFinal();
    var resp = respondidas();
    $('#eTxt').textContent = 'Você respondeu ' + resp + ' de ' + P.qs.length + ' no modo estudo.';
    abre('#mEntrega');
  };
  // a revisão final: o resumo, a folha inteira e as listas do que está em branco e do que foi marcado
  function abreFinal() {
    $('.prova-g').hidden = true; $('#pFinal').hidden = false; $('#pEntregar').hidden = true;
    var resp = respondidas(), br = P.qs.length - resp, rv = P.rev.filter(Boolean).length;
    $('#fnResumo').innerHTML = '<span class="fn-c ok"><b>' + resp + '</b> respondidas</span><span class="fn-c' + (br ? ' br' : '') + '"><b>' + br + '</b> em branco</span><span class="fn-c' + (rv ? ' rv' : '') + '"><b>' + rv + '</b> marcadas pra revisar</span>';
    $('#fnGrade').innerHTML = P.qs.map(function (q, i) {
      var r = P.resp[i], ok = feita(q, r);
      return '<button type="button" data-i="' + i + '" class="' + (ok ? 'ok' : 'br') + (P.rev[i] ? ' rv' : '') + '" aria-label="Questão ' + (i + 1) + ', ' + (ok ? 'letra ' + letras(r) : r == null ? 'em branco' : 'falta marcar uma') + (P.rev[i] ? ', marcada pra revisar' : '') + '"><span>' + (i + 1) + '</span><b>' + (r == null ? '–' : Array.isArray(r) ? r.map(function (j) { return L[j]; }).join('') + (ok ? '' : '?') : L[r]) + '</b></button>';
    }).join('');
    var lista = function (tit, cl, idx) {
      if (!idx.length) return '';
      return '<h3 class="fn-t ' + cl + '">' + tit + '</h3><div class="fn-lista">' + idx.map(function (i) { var t = P.qs[i].q + (P.qs[i].q2 ? ' ' + P.qs[i].q2 : ''); return '<button type="button" data-i="' + i + '"><b>' + (i + 1) + '</b><span>' + esc(t.length > 120 ? t.slice(0, 118) + '…' : t) + '</span>' + (P.resp[i] != null ? (Array.isArray(P.resp[i]) ? P.resp[i] : [P.resp[i]]).map(function (j) { return '<i>' + L[j] + '</i>'; }).join('') : '') + '</button>'; }).join('') + '</div>';
    };
    var idx = P.qs.map(function (q, i) { return i; });
    $('#fnListas').innerHTML = lista('Em branco: conta como erro', 'br', idx.filter(function (i) { return !feita(P.qs[i], P.resp[i]); })) + lista('Marcadas pra revisar', 'rv', idx.filter(function (i) { return P.rev[i]; }));
    $('#pFinal').querySelectorAll('[data-i]').forEach(function (b) { b.onclick = function () { fechaFinal(); mostra(+b.dataset.i); }; });
    fala(br ? 'Ainda tem ' + br + (br === 1 ? ' questão em branco.' : ' questões em branco.') + (br === 1 ? ' Dá tempo de voltar nela.' : ' Dá tempo de voltar nelas.') : (rv ? 'Tudo respondido. Confere as marcadas e entrega.' : 'Tudo respondido. Quando quiser, é só entregar.'));
    window.scrollTo(0, 0);
  }
  function fechaFinal() { $('#pFinal').hidden = true; $('.prova-g').hidden = false; $('#pEntregar').hidden = false; }
  $('#fnVolta').onclick = function () { fechaFinal(); mostra(P.i); };
  $('#fnEntrega').onclick = function () { entrega(); };
  $('#eSim').onclick = function () { $('#mEntrega').hidden = true; entrega(); };
  function entrega() {
    if (P.fim) return; P.fim = true; clearInterval(tic); salva();
    var usado = Math.min(P.tempo, (Date.now() - P.inicio) / 1000);
    $('#fnEntrega').disabled = true;
    pede('/ctfl/fim', { id: P.id, respostas: P.resp }).then(function (r) {
      $('#fnEntrega').disabled = false;
      if (r.s !== 200) { P.fim = false; salva(); aviso((r.j && r.j.erro) || 'Não consegui corrigir. Tente entregar de novo.'); return; }
      if (P.modo === 'prova') { conta('entregou'); if (r.j.aprovado) conta('passou'); if (r.j.gabaritou) conta('gabaritou'); }
      LS.del(KP); resultado(r.j, usado);
    });
  }

  // ---------- lista de aviso do curso de CTFL: um e-mail só, no dia em que ele sair ----------
  var LISTA = 'https://flowdesk-caca-bugs.tsvini111.workers.dev/aviso-ctfl';
  function avisoHTML(onde) {
    if (CARTAO || ALUNO) return '';
    if (LS.get('fd:ctfl:aviso')) return '<div class="avc feito"><img src="../img/vini_envelope2.webp" alt="" width="92" height="92"><p><b>Você está na lista.</b><span>O Vini te avisa no dia em que o curso sair.</span></p></div>';
    return '<form class="avc" data-onde="' + onde + '" novalidate><label for="av-' + onde + '">Quer saber quando o curso sair?</label><div class="avc-l"><input id="av-' + onde + '" type="email" name="email" autocomplete="email" inputmode="email" placeholder="seu@email.com" maxlength="190"><button type="submit" class="btn">Me avisa</button></div><input class="avc-hp" type="text" name="site" tabindex="-1" autocomplete="off" aria-hidden="true"><p class="mini">É um e-mail só, no dia do lançamento. Nada de spam.</p><p class="erro" role="alert" hidden></p></form>';
  }
  function ligaAviso(box) {
    var f = box && box.querySelector('form.avc'); if (!f) return;
    var em = f.querySelector('[type=email]'), bt = f.querySelector('button'), er = f.querySelector('.erro'), diz = function (t) { er.textContent = t; er.hidden = !t; em.setAttribute('aria-invalid', t ? 'true' : 'false'); if (t) em.focus(); };
    em.oninput = function () { if (!er.hidden) diz(''); };
    f.onsubmit = function (e) {
      e.preventDefault(); var v = em.value.trim();
      if (!/^[^\s@<>"']{1,64}@[a-z0-9.-]{1,120}\.[a-z]{2,24}$/i.test(v)) return diz('Esse e-mail parece incompleto. Confira e tente de novo.');
      var o = ''; try { o = sessionStorage.getItem('fd_origem') || ''; } catch (x) { }
      bt.disabled = true; bt.textContent = 'Salvando…'; diz('');
      fetch(qs.get('api') === 'local' ? API + '/_aviso' : LISTA, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: v, onde: f.dataset.onde, origem: o, site: f.querySelector('.avc-hp').value }) })
        .then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function (j) {
          if (j.ok) { LS.set('fd:ctfl:aviso', 1); poeAviso(); aviso(j.ja ? 'Esse e-mail já estava na lista.' : 'Pronto, você está na lista!'); return; }
          bt.disabled = false; bt.textContent = 'Me avisa';
          diz(j.erro === 'email' ? 'Esse e-mail parece incompleto. Confira e tente de novo.' : j.erro === 'muitos' ? 'Muitas tentativas seguidas. Tente daqui a uma hora.' : 'Não consegui salvar agora. Tente de novo em alguns minutos.');
        });
    };
  }
  function poeAviso() { document.querySelectorAll('[data-aviso]').forEach(function (d) { d.innerHTML = avisoHTML(d.dataset.aviso); ligaAviso(d); }); }
  // ---------- resultado ----------
  function viniHTML(x, curto) {
    var ref = x.sec ? '<span class="ref">Programa CTFL 4.0, seção ' + esc(x.sec) + (x.lo ? ' (' + esc(x.lo) + ')' : '') + '</span>' : '';
    return '<div class="vini"><img src="../img/vini_caderno2.webp" alt="" loading="lazy"><div class="balao"><b>Vini:</b> ' + esc(x.vini || '') + ref + '</div></div>';
  }
  function resultado(R, usado) {
    tela('#sRes');
    var ok = R.aprovado, falta = R.corte - R.acertos, prova = P, emProva = prova.modo === 'prova';
    var vitoria = ok && emProva;
    // o histórico das provas cronometradas fica no navegador, pra mostrar a evolução
    if (emProva) { var hs = LS.get(HIST) || []; hs.push({ q: Date.now(), a: R.acertos }); LS.set(HIST, hs.slice(-12)); }
    // o anel: os acertos sobre as 40, com o risco dourado na nota de corte
    var C = 2 * Math.PI * 88, fr = R.acertos / R.total, corte = R.corte / R.total, cor = R.gabaritou ? '#F5B81C' : (ok ? '#2EE07A' : '#A78BFA');
    var anel = '<div class="anel" role="img" aria-label="' + R.acertos + ' acertos de ' + R.total + '"><svg viewBox="0 0 200 200" aria-hidden="true">' +
      '<circle cx="100" cy="100" r="88" fill="none" stroke="#2E1C4A" stroke-width="14"/>' +
      '<circle class="arco" cx="100" cy="100" r="88" fill="none" stroke="' + cor + '" stroke-width="14" stroke-linecap="round" stroke-dasharray="0 ' + C.toFixed(1) + '" data-final="' + (C * fr).toFixed(1) + ' ' + C.toFixed(1) + '" style="filter:drop-shadow(0 0 6px ' + cor + ')"/>' +
      '<line x1="' + (100 + 74 * Math.cos(2 * Math.PI * corte)).toFixed(1) + '" y1="' + (100 + 74 * Math.sin(2 * Math.PI * corte)).toFixed(1) + '" x2="' + (100 + 102 * Math.cos(2 * Math.PI * corte)).toFixed(1) + '" y2="' + (100 + 102 * Math.sin(2 * Math.PI * corte)).toFixed(1) + '" stroke="#F5B81C" stroke-width="4" stroke-linecap="round"/>' +
      '</svg><div class="n"><b>' + R.acertos + '</b><span>de ' + R.total + '</span></div></div>';
    // os números que contam como foi a prova: ritmo, as marcadas e as em branco
    var marc = R.itens.filter(function (it, i) { return prova.rev[i]; }), marcOk = marc.filter(function (it) { return it.certo; }).length;
    var branco = R.itens.filter(function (it) { return it.resposta == null; }).length, ritmo = usado / R.total;
    var dados = [];
    if (emProva) dados.push('<span><b>' + mmss(ritmo) + '</b> por questão<small>a prova dá 1:30</small></span>');
    if (marc.length) dados.push('<span><b>' + marcOk + ' de ' + marc.length + '</b> marcadas certas<small>as que você marcou pra revisar</small></span>');
    if (branco) dados.push('<span class="ruim"><b>' + branco + '</b> em branco<small>contam como erro</small></span>');
    var carimbo = R.gabaritou ? '<span class="carimbo ouro">Gabaritou!</span>' : '<span class="carimbo ' + (ok ? 'ok' : 'nao') + '">' + (ok ? 'Aprovado' : 'Ainda não') + '</span>';
    var h = '<section class="boletim' + (R.gabaritou ? ' ouro' : (ok ? ' ok' : '')) + (vitoria ? ' sem-arte' : '') + '">' + anel + '<div>' +
      '<p class="tipo">' + (emProva ? 'Resultado da prova' : 'Modo estudo') + '</p>' + carimbo +
      '<h1>' + (R.gabaritou ? 'Acertou as 40, dentro do tempo' : ok ? 'Passou da nota de corte de ' + R.corte + ' acertos' : 'Faltaram ' + falta + (falta === 1 ? ' acerto' : ' acertos') + ' pra nota de corte de ' + R.corte) + '</h1>' +
      '<p class="mini">' + (emProva ? 'Tempo usado: ' + mmss(usado) + ' de 60:00. ' : '') + 'O risco dourado no anel marca a nota de corte.</p>' +
      (dados.length ? '<div class="dados">' + dados.join('') + '</div>' : '') + '</div>' +
      // o Vini só aparece aqui quando não tem o cartão de aprovado embaixo (ele já está no cartão)
      (vitoria ? '' : '<img src="../img/' + (ok ? 'vini_envelope2.webp' : 'vini_pensando.webp') + '" alt="">') + '</section>';
    if (R.giros) h += '<section class="roleta-res"><div class="ro-tx"><h2>' + (R.gabaritou ? 'Gabaritou: você ganhou 2 giros' : 'Passou: você ganhou 1 giro') + '</h2>' +
      '<p>Cada giro sorteia uma das ' + TOTAL + ' artes do Vini, e as repetidas podem sair.' + (ALUNO ? '' : ' Achou uma lendária? Você escolhe um curso de graça.') + '</p>' +
      (R.restantes < R.giros ? '' : '<p class="mini">Os giros ficam guardados por 14 dias, no botão "Girar a roleta" do início da Sala.</p>') + '</div><div class="roleta" id="rRoleta"></div></section>';
    if (R.gabaritou) h += '<section class="premio p-dourado res-ouro"><div><h2>E o cartão dourado</h2><p>Quem gabarita leva o cartão dourado pra postar e um lugar no Hall dos gabaritos, aqui na Sala.</p></div>' +
      '<canvas class="pm-cartao" id="rOuro" width="1200" height="627" role="img" aria-label="Cartão dourado: gabaritei o simulado do CTFL 4.0"></canvas>' +
      '<div class="acoes"><button type="button" class="btn ouro" id="rOuroBaixar">Baixar o cartão dourado</button><a class="btn sec" id="rOuroLinkedin" target="_blank" rel="noopener">Postar no LinkedIn</a></div><div class="pm-hall" id="rHall"></div></section>';
    else if (vitoria) h += vitoriaHTML(R);
    // os capítulos abaixo de 65%, do mais fraco pro menos fraco (até 3, pra dar um foco)
    var taxa = function (c) { return R.caps[c].certas / R.caps[c].total; };
    var fracos = Object.keys(R.caps).filter(function (c) { return taxa(c) < 0.65; }).sort(function (a, b) { return taxa(a) - taxa(b) || a - b; }).slice(0, 3);
    h += '<h2>Resultado por capítulo</h2><div class="caps">' + Object.keys(R.caps).sort().map(function (c) {
      var x = R.caps[c], p = Math.round(100 * x.certas / x.total);
      return '<div class="cap"><span>' + c + '. ' + esc(CAPS[c]) + '</span><span class="trilho"><i class="' + (p >= 65 ? 'ok' : '') + '" style="width:' + p + '%"></i></span><b>' + x.certas + '/' + x.total + '</b></div>';
    }).join('') + '</div><p class="mini">O risco dourado marca 65% de acerto, a mesma régua da prova. A barra fica verde quando o capítulo passa dele.</p>';
    if (fracos.length) h += '<div class="estudar"><b>Pra estudar primeiro:</b> ' + fracos.map(function (c) { return '<span>Capítulo ' + c + ', ' + esc(CAPS[c]) + '</span>'; }).join('') + '</div>';
    // a evolução: as últimas provas cronometradas feitas neste navegador
    var hist = emProva ? (LS.get(HIST) || []) : [];
    if (hist.length >= 2) {
      var ult = hist.slice(-8);
      h += '<h2>Sua evolução</h2><div class="evolucao"><div class="ev-g">' + ult.map(function (x, i) {
        // barras de até 140px; a data embaixo ocupa 24px
        return '<div class="ev-b' + (x.a >= R.corte ? ' ok' : '') + (i === ult.length - 1 ? ' agora' : '') + '"><b>' + x.a + '</b><i style="height:' + Math.max(4, Math.round(140 * x.a / R.total)) + 'px"></i><span>' + (i === ult.length - 1 ? 'agora' : new Date(x.q).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })) + '</span></div>';
      }).join('') + '<span class="ev-corte" style="bottom:' + (24 + Math.round(140 * R.corte / R.total)) + 'px"><em>' + R.corte + '</em></span></div><p class="mini">As suas últimas provas cronometradas neste navegador. A linha dourada é a nota de corte.</p></div>';
    }
    if (!R.acesso) h += '<div class="cta"><div><h2>Quer saber por que errou?</h2>' + (CARTAO ? '<p>Com o cartão de acesso, o Vini explica cada questão: por que a certa é a certa, por que cada errada está errada e qual seção do programa reler. E as provas não têm limite.</p><p class="mini">O código do cartão está nos recursos da aula de Setup do curso.</p>' : '<p>Na revisão aqui embaixo, cada questão mostra a resposta certa e a seção do programa pra você reler.</p><p>Em breve, com o cartão de acesso, o Vini explica cada alternativa e as provas ficam sem limite. O cartão vem com o curso de CTFL do Vini na Udemy.</p>') + '<div data-aviso="resultado"></div></div>' +
      '<div class="cartao-ac" aria-hidden="true"><span class="ca-holo"></span><span class="ca-topo"><img src="../img/icon.png" alt=""><b>FlowDesk</b></span><span class="ca-chip"></span><span class="ca-nome">Cartão de acesso</span><span class="ca-sub">Sala de Prova · CTFL 4.0</span></div></div>';
    // o gabarito: as 40 de uma vez (clicar leva à questão) e, embaixo, a revisão de cada uma
    var erradas = R.itens.filter(function (it) { return !it.certo; }).length;
    h += '<h2>Revisão das questões</h2><div class="gabarito">' + R.itens.map(function (it, i) {
      return '<a href="#rq' + it.n + '" class="' + (it.certo ? 'ok' : (it.resposta == null ? 'br' : 'nao')) + '" aria-label="Questão ' + it.n + ': ' + (it.certo ? 'acertou' : (it.resposta == null ? 'em branco' : 'errou')) + '">' + it.n + '</a>';
    }).join('') + '</div><div class="filtro"><button type="button" data-f="nao"' + (erradas ? ' class="on"' : '') + '>Só as erradas (' + erradas + ')</button><button type="button" data-f="ok">Só as certas (' + (R.total - erradas) + ')</button><button type="button" data-f="todas"' + (erradas ? '' : ' class="on"') + '>Todas</button></div><div class="revisao">' + R.itens.map(function (it, i) {
      var q = prova.qs[i];
      return '<div class="item ' + (it.certo ? 'ok' : 'nao') + '" id="rq' + it.n + '" data-ok="' + (it.certo ? 1 : 0) + '"' + (erradas && it.certo ? ' hidden' : '') + '><h3>Questão ' + it.n + ' · ' + esc(CAPS[it.cap]) + ' · ' + (it.certo ? 'acertou' : (it.resposta == null ? 'em branco' : 'errou')) + (prova.rev[i] ? ' · marcada pra revisar' : '') + '</h3>' + enunHTML(q) + (q.sel ? '<p class="sel">Selecione DUAS opções.</p>' : '') + '<div class="alts">' +
        q.alt.map(function (t, j) { var c = tem(it.certa, j), m = tem(it.resposta, j), cl = 'alt' + (q.sel ? ' multi' : '') + (c ? ' certa' : (m ? ' errada' : '')); return '<div class="' + cl + '"><span class="l">' + L[j] + '</span><span>' + esc(t) + (q.sel && m ? ' <em class="faltou">você marcou</em>' : '') + '</span>' + (it.pq ? '<span class="pq">' + esc(it.pq[j]) + '</span>' : '') + '</div>'; }).join('') +
        '</div>' + (it.vini ? viniHTML(it) : (it.sec ? '<span class="ref">Programa CTFL 4.0, seção ' + esc(it.sec) + '</span>' : '')) + '</div>';
    }).join('') + '</div>';
    h += '<p class="acoes" style="margin-top:24px">' + (R.acesso ? '<button type="button" class="btn" id="rDe">Fazer outra prova</button> ' : '') + '<button type="button" class="btn sec" id="rVolta">Voltar ao início</button></p>';
    $('#sRes').innerHTML = h; poeAviso();
    setTimeout(function () { var a = $('#sRes .arco'); if (a) a.setAttribute('stroke-dasharray', a.dataset.final); }, 80);
    if (vitoria && !R.gabaritou) ligaVitoria(R, usado);
    if (R.giros) { if (R.restantes) guardaGiro(prova.id); Roleta($('#rRoleta'), prova.id, R.restantes, null); }
    if (R.gabaritou) {
      var oo = { acertos: R.acertos, total: R.total, corte: R.corte, usado: usado, ouro: true };
      desenhaCartao($('#rOuro'), oo).then(function () { ligaCartao($('#rOuro'), $('#rOuroBaixar'), $('#rOuroLinkedin'), oo); });
      if (sess) pede('/ctfl/colecao').then(function (r) { desenhaHall($('#rHall'), r.s === 200 ? r.j.hall : null, prova.id); }); else desenhaHall($('#rHall'), null, prova.id);
    }
    $('#sRes').querySelectorAll('[data-f]').forEach(function (b) {
      b.onclick = function () {
        $('#sRes').querySelectorAll('[data-f]').forEach(function (x) { x.classList.toggle('on', x === b); });
        $('#sRes').querySelectorAll('.item').forEach(function (it) { it.hidden = b.dataset.f !== 'todas' && (b.dataset.f === 'ok') !== (it.dataset.ok === '1'); });
      };
    });
    // clicar numa questão do gabarito mostra ela, mesmo que o filtro esteja escondendo
    $('#sRes').querySelectorAll('.gabarito a').forEach(function (a) { a.onclick = function () { var it = $(a.getAttribute('href')); if (it && it.hidden) { $('#sRes').querySelectorAll('[data-f]').forEach(function (x) { x.classList.toggle('on', x.dataset.f === 'todas'); }); $('#sRes').querySelectorAll('.item').forEach(function (x) { x.hidden = false; }); } }; });
    $('#rVolta').onclick = function () { carregaEu(); tela('#sInicio'); };
    var de = $('#rDe'); if (de) de.onclick = function () { regras(de); };
    ULTIMA = prova.id; P = null;
  }

  function vitoriaHTML(R) {
    return '<section class="vitoria"><canvas id="rCartao" width="1200" height="627" role="img" aria-label="Cartão: passei no simulado do CTFL 4.0 com ' + R.acertos + ' de ' + R.total + '"></canvas>' +
      '<div><h2>Passou? Mostra pra galera</h2><p>Baixe o seu cartão de aprovado e poste no LinkedIn. O texto do post já vai pronto, é só anexar o cartão.</p>' +
      '<div class="acoes"><button type="button" class="btn" id="rBaixar">Baixar o cartão</button><a class="btn sec" id="rLinkedin" target="_blank" rel="noopener">Postar no LinkedIn</a></div>' +
      '<p class="mini">É um simulado: no post, o texto já deixa claro que não é a prova oficial.</p></div></section>';
  }
  function ligaVitoria(R, usado) {
    var o = { acertos: R.acertos, total: R.total, corte: R.corte, usado: usado };
    desenhaCartao($('#rCartao'), o).then(function () { ligaCartao($('#rCartao'), $('#rBaixar'), $('#rLinkedin'), o); });
  }

  // ---------- a roleta das artes do Vini (a arte é sorteada no servidor; aqui a roda só mostra) ----------
  // a raridade de cada número é pública; o nome e a imagem só chegam pra quem já tem a arte
  var RAR = { 1: 'comum', 2: 'comum', 3: 'comum', 4: 'comum', 5: 'comum', 6: 'comum', 7: 'rara', 8: 'rara', 9: 'rara', 10: 'lendaria', 11: 'lendaria' };
  var CHANCE = { comum: 65, rara: 30, lendaria: 5 }, RNOME = { comum: 'Comum', rara: 'Rara', lendaria: 'Lendária', secreta: 'Secreta' }, TOTAL = 11;
  var GIROS = 'fd:ctfl:giros';
  // as fatias seguem as chances do servidor: as raras e as lendárias ficam espalhadas pela roda
  var FATIAS = (function () {
    var quantas = {}, a = 0; Object.keys(RAR).forEach(function (n) { quantas[RAR[n]] = (quantas[RAR[n]] || 0) + 1; });
    return [1, 7, 2, 10, 3, 8, 4, 5, 9, 11, 6].map(function (n) { var g = 3.6 * CHANCE[RAR[n]] / quantas[RAR[n]], f = { n: n, r: RAR[n], de: a, ate: a + g }; a += g; return f; });
  })();
  var nr = function (n) { return '#' + (n < 10 ? '0' : '') + n; };
  var pt = function (ang, rr) { var t = (ang - 90) * Math.PI / 180; return (150 + rr * Math.cos(t)).toFixed(1) + ' ' + (150 + rr * Math.sin(t)).toFixed(1); };
  var fatiaD = function (f, r) { return 'M150 150 L' + pt(f.de, r) + ' A' + r + ' ' + r + ' 0 0 1 ' + pt(f.ate, r) + ' Z'; };
  function rodaSVG(pre) {
    var s = '', giro = function (ang) { return ' transform="rotate(' + ang.toFixed(1) + ' 150 150)"'; };
    var estrela = function (x, y, R) { var p = []; for (var i = 0; i < 10; i++) { var t = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R; p.push((x + rr * Math.cos(t)).toFixed(1) + ',' + (y + rr * Math.sin(t)).toFixed(1)); } return p.join(' '); };
    var rad = function (id, a, b) { return '<radialGradient id="' + pre + id + '" gradientUnits="userSpaceOnUse" cx="150" cy="150" r="132"><stop offset=".2" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></radialGradient>'; };
    var defs = '<defs>' + rad('C0', '#2B1259', '#7C3AED') + rad('C1', '#1D0B42', '#5421B5') + rad('Ra', '#0B2A6B', '#38BDF8') +
      '<linearGradient id="' + pre + 'Au" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF3C4"/><stop offset=".3" stop-color="#F5B81C"/><stop offset=".55" stop-color="#9A6206"/><stop offset=".8" stop-color="#FFD866"/><stop offset="1" stop-color="#B9780A"/></linearGradient>' +
      '<linearGradient id="' + pre + 'Lend" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="300" y2="300"><stop offset="0" stop-color="#F472F6"/><stop offset=".25" stop-color="#22D3EE"/><stop offset=".5" stop-color="#FFE066"/><stop offset=".75" stop-color="#2EE07A"/><stop offset="1" stop-color="#F472F6"/><animateTransform attributeName="gradientTransform" type="rotate" from="0 150 150" to="360 150 150" dur="2.4s" repeatCount="indefinite"/></linearGradient></defs>';
    FATIAS.forEach(function (f, i) {
      var m = (f.de + f.ate) / 2, cor = f.r === 'lendaria' ? 'Lend' : f.r === 'rara' ? 'Ra' : 'C' + i % 2;
      s += '<path d="' + fatiaD(f, 130) + '" fill="url(#' + pre + cor + ')" stroke="#F5C542" stroke-width="1.4"/>';
      if (f.r === 'comum') s += '<g' + giro(m) + '><rect x="140" y="33" width="20" height="27" rx="4" fill="#F3ECFF"/><path d="M150 39.5l6.5 4-6.5 4-6.5-4zM143.500 48.500l6.500 4 6.500-4v3l-6.500 4-6.500-4z" fill="#6D28D9"/></g>';
      if (f.r === 'rara') s += '<polygon' + giro(m) + ' points="' + estrela(150, 47, 14) + '" fill="#fff"/>';
      if (f.r === 'lendaria') s += '<polygon' + giro(m) + ' points="' + estrela(150, 29, 7) + '" fill="#1A0B2C"/>';
    });
    var luzes = ''; for (var k = 0; k < 24; k++) { var xy = pt(k * 15, 140).split(' '); luzes += '<circle class="l' + (k % 2) + '" cx="' + xy[0] + '" cy="' + xy[1] + '" r="3.8"/>'; }
    return '<div class="roda"><span class="ponteiro"><svg viewBox="0 0 40 52"><path d="M20 51 4 20a17 17 0 1 1 32 0z" fill="url(#' + pre + 'Au)" stroke="#3A2600" stroke-width="2"/><circle cx="20" cy="17" r="7" fill="#7C3AED" stroke="#3A2600" stroke-width="2"/></svg></span>' +
      '<div class="giro"><svg viewBox="0 0 300 300">' + defs + '<circle cx="150" cy="150" r="149" fill="url(#' + pre + 'Au)"/><circle cx="150" cy="150" r="146" fill="#241046"/>' + s + '<g class="alvo"></g><circle cx="150" cy="150" r="131" fill="none" stroke="url(#' + pre + 'Au)" stroke-width="4"/><g class="luzes">' + luzes + '</g></svg></div>' +
      '<span class="vidro"></span><img class="miolo" src="../img/vini_fiscal_rosto.webp" alt=""></div>';
  }
  // as imagens vêm do servidor só pra quem tem a arte (ficam guardadas enquanto a página está aberta)
  var IMGS = {};
  function imgArte(n, tam) {
    var k = n + tam; if (IMGS[k]) return IMGS[k];
    IMGS[k] = fetch(API + '/ctfl/arte', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t: sess && sess.t, n: n, tam: tam }) })
      .then(function (r) { if (!r.ok) throw new Error(); return r.blob(); }).then(function (b) { return URL.createObjectURL(b); })
      .catch(function () { delete IMGS[k]; return null; });
    return IMGS[k];
  }
  function poeImgs(el) {
    el.querySelectorAll('img[data-n]').forEach(function (im) {
      imgArte(+im.dataset.n, im.dataset.tam || 'p').then(function (u) { if (u) { im.src = u; (im.closest('.cr-img') || im).classList.add('ok'); } });
    });
  }
  function baixaArte(n, nome) {
    imgArte(n, 'g').then(function (u) {
      if (!u) { aviso('Não consegui baixar a arte. Tente de novo.'); return; }
      var x = document.createElement('a'); x.href = u; x.download = 'vini-' + nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.webp';
      document.body.appendChild(x); x.click(); x.remove();
    });
  }
  var CADEADO = '<svg class="cadeado" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2h1a1.500 1.500 0 0 1 1.500 1.500v8A1.500 1.500 0 0 1 18 21H6a1.500 1.500 0 0 1-1.500-1.500v-8A1.500 1.500 0 0 1 6 10zm2 0h6V8a3 3 0 0 0-6 0zm3 3.500a1.600 1.600 0 0 0-.8 3V18.500h1.600v-2a1.600 1.600 0 0 0-.8-3z"/></svg>';
  // uma carta da coleção: a que a pessoa tem mostra a arte; a que falta fica fechada, só com a raridade
  function cartaHTML(c) {
    var rot = RNOME[c.r] + ' · ' + nr(c.n);
    if (c.nome && c.r === 'secreta' && !viuSecreta(c.quando)) return '<button type="button" class="carta fechada r-secreta abre-sec"><span class="cr-img"><span class="cr-q" aria-hidden="true">!</span></span><span class="cr-tx"><b>Abrir a arte secreta</b><small>Você juntou as ' + TOTAL + '</small></span></button>';
    if (!c.nome && c.r === 'secreta') return '<div class="carta fechada r-secreta"><span class="cr-img">' + CADEADO + '</span><span class="cr-tx"><b>Complete as ' + TOTAL + ' pra abrir</b><small>Arte secreta</small></span></div>';
    if (!c.nome) return '<div class="carta fechada r-' + c.r + '"><span class="cr-img"><span class="cr-q" aria-hidden="true">?</span></span><span class="cr-tx"><b>Ainda não achou</b><small>' + rot + '</small></span></div>';
    return '<button type="button" class="carta r-' + c.r + '" data-n="' + c.n + '" data-nome="' + esc(c.nome) + '"><span class="cr-img"><img data-n="' + c.n + '" data-tam="p" alt="' + esc(c.nome) + '"></span>' +
      '<span class="cr-tx"><b>' + esc(c.nome) + '</b><small>' + rot + '</small></span>' + (c.qtd > 1 ? '<span class="cr-qtd" title="Repetidas">x' + c.qtd + '</span>' : '') + '</button>';
  }
  // o curso de graça de quem achou a lendária: a pessoa escolhe, o pedido chega no Vinícius e o cupom aparece só aqui
  function cursoHTML(le) {
    if (!le || semCurso(le)) return '';
    var pe = le.pedido, h = '<div class="curso-gratis"><p class="cg-tit">Você achou uma lendária e ganhou um curso de graça</p>';
    var escolha = function (tx, bt) {
      return '<form class="cg-form"><p>' + tx + '</p><div class="cg-op">' + (le.opcoes || []).map(function (o, i) { return '<label><input type="radio" name="cg" value="' + esc(o.curso) + '"' + ((pe ? pe.curso === o.curso : !i) ? ' checked' : '') + '><span>' + esc(o.nome) + '</span></label>'; }).join('') + '</div><button type="submit" class="btn">' + bt + '</button><p class="erro cg-erro" hidden></p></form>';
    };
    if (!pe) h += escolha('Escolha qual você quer. É um por pessoa.', 'Quero este curso');
    else if (!pe.codigo) h += '<p>Pedido feito: <b>' + esc(pe.nome) + '</b>. O pedido vai pro Vinícius, e ele cria o cupom. Quando ficar pronto, ele aparece aqui, na sua coleção.</p>' +
      (sess && sess.num ? '<p class="mini">Guarde a sua inscrição, <b>' + esc(sess.num) + '</b>: é com ela que você volta pra pegar o cupom.</p>' : '') + '<details class="cg-troca"><summary>Trocar de curso</summary>' + escolha('Dá pra trocar enquanto o cupom não sai.', 'Trocar') + '</details>';
    else if (pe.vencido) h += escolha('O cupom de ' + esc(pe.nome) + ' venceu em ' + dmy(pe.ate) + '. Peça outro:', 'Pedir outro cupom');
    else h += '<p>O seu cupom chegou. Com ele, o curso sai de graça na Udemy:</p><div class="cupom"><b>' + esc(pe.nome) + '</b><code>' + esc(pe.codigo) + '</code><span>vale até ' + dmy(pe.ate) + '/' + pe.ate.slice(0, 4) + '</span><a class="btn" href="' + esc(pe.link) + '" target="_blank" rel="noopener">Pegar o curso</a></div>';
    return h + '</div>';
  }
  function ligaCurso(box, le) {
    // quem já foi pegar o curso não precisa mais do botão no começo da página (o cupom continua na coleção)
    var pg = box.querySelector('.cupom a'); if (pg) pg.onclick = function () { LS.set('fd:ctfl:cupom', box.querySelector('.cupom code').textContent); noTopo('curso', ''); };
    box.querySelectorAll('.cg-form').forEach(function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var m = f.querySelector('input:checked'), b = f.querySelector('button'), er = f.querySelector('.cg-erro'); if (!m) return;
        b.disabled = true; er.hidden = true;
        pede('/ctfl/curso', { curso: m.value }).then(function (r) {
          if (r.s === 200) return pede('/ctfl/colecao').then(function (x) { if (x.s === 200) { box.innerHTML = cursoHTML(x.j.lendaria); ligaCurso(box); noTopo('curso', ''); aviso('Pedido feito.'); } });
          b.disabled = false; er.textContent = (r.j && r.j.erro) || 'Não deu certo. Tente de novo.'; er.hidden = false;
        });
      });
    });
  }
  // os giros guardados no navegador (o servidor confere quantos ainda valem)
  function guardaGiro(id) { var l = (LS.get(GIROS) || []).filter(function (x) { return x.ate > Date.now() && x.id !== id; }); l.push({ id: id, ate: Date.now() + 14 * 864e5 }); LS.set(GIROS, l.slice(-10)); }
  function tiraGiro(id) { LS.set(GIROS, (LS.get(GIROS) || []).filter(function (x) { return x.id !== id; })); }
  function girosGuardados() {
    var l = (LS.get(GIROS) || []).filter(function (x) { return x.ate > Date.now(); });
    if (!l.length && !sess) return Promise.resolve([]);
    return pede('/ctfl/giros', { ids: l.map(function (x) { return x.id; }) }).then(function (r) {
      if (r.s !== 200) return [];
      var vivos = r.j.provas.map(function (x) { return x.id; });
      LS.set(GIROS, l.filter(function (x) { return vivos.indexOf(x.id) >= 0; }));
      return r.j.provas;
    });
  }
  // quantos giros a pessoa ainda pode usar nesta semana (o servidor confere de novo na hora de girar)
  var naSemana = function () { return eu && eu.giros ? Math.max(0, eu.giros.limite - eu.giros.usados) : 1; };

  // ---------- o show da roleta: som (sintetizado, sem arquivo), confete e o brilho da lendária ----------
  var reduz = function () { return matchMedia('(prefers-reduced-motion: reduce)').matches; };
  var SOM = { ctx: null, on: LS.get('fd:ctfl:som') !== false };
  var CORES = { comum: ['#DFE6EF', '#A78BFA', '#FFFFFF'], rara: ['#3B9EFF', '#7CC0FF', '#FFFFFF', '#A78BFA'], lendaria: ['#E879F9', '#22D3EE', '#F5B81C', '#2EE07A', '#FFFFFF'], secreta: ['#2EE07A', '#F5B81C', '#A7FFC9', '#FFE38A', '#FFFFFF'] };
  function som(tipo) {
    if (!SOM.on) return;
    try {
      var A = SOM.ctx = SOM.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (A.state === 'suspended') A.resume();
      var nota = function (f, t0, dur, vol, forma) {
        var o = A.createOscillator(), g = A.createGain(), t = A.currentTime + t0;
        o.type = forma || 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(A.destination); o.start(t); o.stop(t + dur + 0.03);
      };
      var ruido = function (t0, dur, vol, f0, f1) {
        var n = Math.floor(A.sampleRate * dur), bf = A.createBuffer(1, n, A.sampleRate), x = bf.getChannelData(0), b = A.createBufferSource(), fl = A.createBiquadFilter(), g = A.createGain(), t = A.currentTime + t0;
        for (var i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
        b.buffer = bf; fl.type = 'lowpass'; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        b.connect(fl); fl.connect(g); g.connect(A.destination); b.start(t);
      };
      var sobe = function (f0, f1, dur, vol) {
        var o = A.createOscillator(), g = A.createGain(), t = A.currentTime; o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05); o.connect(g); g.connect(A.destination); o.start(t); o.stop(t + dur + 0.08);
      };
      if (tipo === 'carga-rara') sobe(110, 660, 1.9, 0.03);
      if (tipo === 'carga-lendaria') { sobe(55, 880, 3.2, 0.04); sobe(82, 1320, 3.2, 0.025); }
      if (tipo === 'zap') ruido(0, 0.12, 0.035, 7000, 1200);
      if (tipo === 'boom') { ruido(0, 1.3, 0.3, 900, 40); nota(55, 0, 1, 0.22, 'sine'); }
      if (tipo === 'pof') ruido(0, 0.35, 0.1, 1800, 150);
      if (tipo === 'tic') nota(1700, 0, 0.035, 0.03, 'square');
      if (tipo === 'treme') [196, 233, 262, 294].forEach(function (f, i) { nota(f, i * 0.2, 0.22, 0.035, 'sawtooth'); });
      if (tipo === 'comum') [523, 659, 784].forEach(function (f, i) { nota(f, i * 0.09, 0.3, 0.07); });
      if (tipo === 'rara') [523, 659, 784, 1047, 1319].forEach(function (f, i) { nota(f, i * 0.08, 0.38, 0.08); });
      if (tipo === 'lendaria') { [392, 523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) { nota(f, i * 0.075, 0.6, 0.085); }); [2093, 2637, 3136, 4186].forEach(function (f, i) { nota(f, 0.55 + i * 0.06, 0.9, 0.03, 'sine'); }); }
    } catch (e) { }
  }
  // o motor dos efeitos: um canvas atrás da carta com faíscas, estrelas, ondas de choque, relâmpagos e fogos
  function Efeitos(dono) {
    var cv = document.createElement('canvas'), c = cv.getContext('2d'), W, H, ps = [], aneis = [], raios = [], fontes = [], antes = performance.now(), me = {};
    cv.className = 'pc-fx'; dono.appendChild(cv);
    var ajusta = function () { var k = Math.min(1.5, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * k; cv.height = H * k; c.setTransform(k, 0, 0, k, 0, 0); };
    ajusta(); addEventListener('resize', ajusta);
    var R = Math.random, um = function (l) { return l[Math.floor(R() * l.length)]; };
    var poe = function (o) { if (ps.length < 900) ps.push(Object.assign({ vx: 0, vy: 0, g: 0, d: 1, t: 0, vida: 1, s: 3, rot: R() * 6, vr: (R() - 0.5) * 0.2, tipo: 'faisca' }, o)); };
    me.explode = function (x, y, n, cores, v, o) { for (var i = 0; i < n; i++) { var a = R() * Math.PI * 2, k = v * (0.25 + R()); poe(Object.assign({ x: x, y: y, vx: Math.cos(a) * k, vy: Math.sin(a) * k, d: 0.965, g: 0.05, vida: 0.7 + R() * 1.1, s: 1.5 + R() * 2.5, cor: um(cores) }, o || {})); } };
    me.anel = function (x, y, cor, v, larg, espera) { aneis.push({ x: x, y: y, r: 10, v: v, cor: cor, l: larg, t: -(espera || 0) }); };
    // o relâmpago sai da borda da carta pra fora
    me.raio = function (x, y, w, h, alc, cor) {
      var a = R() * Math.PI * 2, px = x + Math.cos(a) * w / 2, py = y + Math.sin(a) * h / 2, l = [[px, py]], n = 9;
      for (var i = 0; i < n; i++) { px += Math.cos(a) * alc / n + (R() - 0.5) * alc * 0.16; py += Math.sin(a) * alc / n + (R() - 0.5) * alc * 0.16; l.push([px, py]); }
      raios.push({ l: l, cor: cor, t: 0 });
    };
    // energia: as partículas nascem longe e são sugadas pra carta, cada vez mais rápido
    me.suga = function (x, y, ms, cores, porSeg) {
      me.fonte(ms, porSeg, function (k) { var a = R() * Math.PI * 2, dist = Math.max(W, H) * (0.35 + R() * 0.25); poe({ tipo: 'suga', x: x + Math.cos(a) * dist, y: y + Math.sin(a) * dist, cx: x, cy: y, a: a, dist: dist, d0: dist, vida: 1.1 - k * 0.55, s: 1.5 + R() * 2.5, cor: um(cores) }); });
    };
    me.fonte = function (ms, porSeg, fn) { fontes.push({ t: 0, ms: ms, p: porSeg, resto: 0, fn: fn }); };
    me.chuva = function (ms, porSeg, cores) { me.fonte(ms, porSeg, function () { poe({ tipo: 'estrela', x: R() * W, y: -20, vx: (R() - 0.5) * 0.8, vy: 1.5 + R() * 2.5, vida: 5, s: 4 + R() * 7, cor: um(cores) }); }); };
    me.poeira = function (ms, porSeg, cores) { me.fonte(ms, porSeg, function () { poe({ tipo: 'brilho', x: R() * W, y: H + 10, vx: (R() - 0.5) * 0.6, vy: -0.8 - R() * 1.8, vida: 5, s: 2 + R() * 4, cor: um(cores) }); }); };
    me.fogos = function (ms, cores) { me.fonte(ms, 2.6, function () { var x = W * (0.08 + R() * 0.84), y = H * (0.08 + R() * 0.5), cor = um(cores); me.explode(x, y, 46, [cor, cor, '#FFFFFF'], 7, { g: 0.07, d: 0.955 }); me.anel(x, y, cor, 5, 2); som('pof'); }); };
    var estrela = function (s) { c.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, r = i % 2 ? s * 0.32 : s; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); };
    (function passo(agora) {
      if (!cv.isConnected) { removeEventListener('resize', ajusta); return; }
      var dt = Math.min(0.3, Math.max(0, (agora - antes) / 1000)), q = dt * 60; antes = agora;
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H); c.globalCompositeOperation = 'lighter';
      fontes = fontes.filter(function (f) { f.t += dt * 1000; var k = Math.min(1, f.t / f.ms); f.resto += f.p * dt; while (f.resto >= 1) { f.resto--; f.fn(k); } return f.t < f.ms; });
      ps = ps.filter(function (p) {
        p.t += dt; var k = p.t / p.vida; if (k >= 1 || p.y > H + 40) return false;
        c.fillStyle = c.strokeStyle = p.cor;
        if (p.tipo === 'suga') {
          var dd = p.d0 * (1 - k * k * k), aa = p.a + k * 1.7, x = p.cx + Math.cos(aa) * dd, y = p.cy + Math.sin(aa) * dd;
          c.globalAlpha = Math.min(1, k * 3); c.lineWidth = p.s; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(x, y); c.stroke(); p.x += (x - p.x) * 0.45; p.y += (y - p.y) * 0.45; return true;
        }
        var fr = Math.pow(p.d, q); p.vx *= fr; p.vy = p.vy * fr + p.g * q; p.x += p.vx * q; p.y += p.vy * q; p.rot += p.vr * q;
        c.globalAlpha = p.tipo === 'faisca' ? 1 - k : Math.min(1, (1 - k) * 3) * (0.55 + 0.45 * Math.sin(p.t * 7 + p.s));
        if (p.tipo === 'faisca') { c.lineWidth = p.s; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 3, p.y - p.vy * 3); c.stroke(); }
        else if (p.tipo === 'estrela') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); estrela(p.s); c.restore(); }
        else if (p.tipo === 'carta') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = 1 - k; c.fillRect(-p.s, -p.s * 1.3, p.s * 2, p.s * 2.6); c.restore(); }
        else { c.beginPath(); c.arc(p.x, p.y, p.s, 0, 7); c.fill(); }
        return true;
      });
      aneis = aneis.filter(function (a) { a.t += dt; if (a.t < 0) return true; a.r += a.v * q; a.v *= Math.pow(0.985, q); var k = a.t / 1.1; if (k >= 1) return false; c.globalAlpha = 1 - k; c.strokeStyle = a.cor; c.lineWidth = a.l * (1 - k) + 1; c.beginPath(); c.arc(a.x, a.y, a.r, 0, 7); c.stroke(); return true; });
      raios = raios.filter(function (r) { r.t += dt; if (r.t > 0.2) return false; c.globalAlpha = 1 - r.t / 0.2; c.lineJoin = 'round'; [[9, r.cor, 0.35], [2.5, '#FFFFFF', 1]].forEach(function (z) { c.globalAlpha = (1 - r.t / 0.2) * z[2]; c.lineWidth = z[0]; c.strokeStyle = z[1]; c.beginPath(); r.l.forEach(function (pt2) { c.lineTo(pt2[0], pt2[1]); }); c.stroke(); }); return true; });
      requestAnimationFrame(passo);
    })(antes);
    return me;
  }
  // a tela treme: força em pixels, caindo até parar
  function tremor(els, forca, ms) {
    var ks = [], n = Math.round(ms / 45); for (var i = 0; i <= n; i++) { var f = forca * (1 - i / n); ks.push({ translate: ((Math.random() - 0.5) * 2 * f).toFixed(1) + 'px ' + ((Math.random() - 0.5) * 2 * f).toFixed(1) + 'px' }); }
    els.forEach(function (e) { if (e) e.animate(ks, { duration: ms }); });
  }

  // a roleta montada num lugar da página: el recebe a roda, o botão e a carta revelada
  function Roleta(el, id, restantes, aoMudar) {
    var me = { id: id, restantes: restantes, girando: false, usou: false };
    el.innerHTML = '<div class="ro-roda">' + rodaSVG('r' + id.slice(0, 6)) + '</div><div class="ro-lado"><div class="acoes ro-acoes"></div><p class="ro-ultima" aria-live="polite"></p><button type="button" class="link ro-som"></button></div>';
    var acoes = el.querySelector('.ro-acoes'), ultimaTx = el.querySelector('.ro-ultima'), bs = el.querySelector('.ro-som');
    var somTx = function () { bs.textContent = SOM.on ? 'Som da roleta: ligado' : 'Som da roleta: desligado'; bs.setAttribute('aria-pressed', SOM.on ? 'true' : 'false'); };
    bs.onclick = function () { SOM.on = !SOM.on; LS.set('fd:ctfl:som', SOM.on); somTx(); }; somTx();
    me.atualiza = function () {
      if (me.girando) return;
      if (!me.restantes) { acoes.innerHTML = '<p class="mini">' + (me.usou ? 'Os giros desta prova acabaram.' : 'Os giros desta prova já foram usados.') + '</p>'; return; }
      var sobra = naSemana();
      if (sess && !sobra) { acoes.innerHTML = '<p class="ro-limite">Você já usou o seu giro desta semana. Na segunda, ' + dmy(eu.proxima) + ', libera outro, e ' + (me.restantes > 1 ? 'estes giros ficam guardados' : 'este giro fica guardado') + ' na sua inscrição.</p>'; return; }
      acoes.innerHTML = '<button type="button" class="btn ouro">Girar a roleta' + (me.restantes > 1 ? ' (' + me.restantes + ' giros)' : '') + '</button>' +
        (sess ? '<p class="mini">Nesta semana, você ainda pode girar ' + sobra + (sobra > 1 ? ' vezes' : ' vez') + '.</p>' :
          '<p class="mini">Ao girar, sai o seu número de inscrição. É nele que as suas artes ficam guardadas, sem e-mail nem senha. <button type="button" class="link ro-tem">Já tenho uma inscrição</button></p>');
      acoes.querySelector('.btn').onclick = function () {
        var b = this; b.disabled = true;
        comInscricao().then(function (ok) { if (ok) gira(); else b.disabled = false; });
      };
      var t = acoes.querySelector('.ro-tem'); if (t) t.onclick = function () { $('#iErro').hidden = true; abre('#mInsc'); };
    };
    function gira() {
      if (me.girando) return; me.girando = true;
      var b = acoes.querySelector('button'); if (b) b.disabled = true;
      som('');  // destrava o áudio no clique
      pede('/ctfl/girar', { id: me.id }).then(function (r) {
        if (r.s !== 200 || !r.j.arte) {
          me.girando = false; if (r.j && r.j.restantes === 0) me.restantes = 0;
          if (r.j && r.j.limite) { fechaPalco(); aviso(r.j.erro); carregaEu().then(me.atualiza); return; }
          fechaPalco(); aviso((r.j && r.j.erro) || 'Não consegui girar agora. Tente de novo.'); me.atualiza(); return;
        }
        conta('girou');
        var d = r.j; me.restantes = d.restantes; me.usou = true; if (!d.restantes) tiraGiro(me.id);
        if (eu) { eu.colecao = { tem: d.tem, total: d.total }; if (d.curso) eu.lendaria = true; if (d.album) eu.album = true; if (eu.giros && typeof d.semana === 'number') eu.giros.usados = eu.giros.limite - d.semana; }
        palco(d, imgArte(d.arte.n, 'g'), function () {
          me.girando = false; me.atualiza(); if (aoMudar) aoMudar();
          ultimaTx.innerHTML = 'Última arte: <b>' + esc(d.arte.nome) + '</b> (' + RNOME[d.arte.r].toLowerCase() + ')' + (sess && sess.num ? '<br>Ela está guardada na inscrição <b>' + esc(sess.num) + '</b>. <button type="button" class="link ro-cart">Baixar o meu cartão</button>' : '');
          var bc = ultimaTx.querySelector('.ro-cart'); if (bc) bc.onclick = abreCarteira;
        }, gira);
      });
    }
    me.atualiza(); RODAS.push(me);
    return me;
  }
  // ---------- o palco: a roleta vem pra frente da tela, gira, some, e a carta aparece no centro ----------
  var PALCO = null;
  function fechaPalco() {
    if (!PALCO) return; var p = PALCO; PALCO = null;
    document.documentElement.classList.remove('com-palco'); p.classList.add('saindo'); setTimeout(function () { p.remove(); }, 260);
    if (p.volta && document.contains(p.volta)) p.volta.focus();
  }
  document.addEventListener('keydown', function (e) {
    if (!PALCO) return;
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); if (PALCO.classList.contains('fim')) fechaPalco(); }
    if (e.key === 'Tab') {
      var l = Array.prototype.slice.call(PALCO.querySelectorAll('button,a[href]')).filter(function (x) { return x.offsetParent; });
      if (!l.length) { e.preventDefault(); return; }
      var i = l.indexOf(document.activeElement); e.preventDefault(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length].focus();
    }
  }, true);
  function palco(d, imgPronta, acabou, deNovo) {
    var a = d.arte, sec = a.r === 'secreta', rapido = reduz(), f = FATIAS.filter(function (x) { return x.n === a.n; })[0], volta = PALCO ? PALCO.volta : document.activeElement;
    if (PALCO) { PALCO.remove(); PALCO = null; }
    var p = PALCO = document.createElement('div'); p.volta = volta; p.className = 'palco'; p.tabIndex = -1;
    p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', 'Roleta das artes do Vini');
    p.innerHTML = '<div class="pc-fundo" aria-hidden="true"><i class="pc-raios"></i><i class="pc-aurora"></i><i class="pc-luz"></i><i class="pc-feixe"></i></div><div class="pc-roda">' + rodaSVG('p') + '</div><div class="pc-carta" aria-live="polite" hidden></div>';
    document.body.appendChild(p); document.documentElement.classList.add('com-palco'); p.focus();
    var fx = rapido ? null : Efeitos(p), fundo = p.querySelector('.pc-fundo'), cores = CORES[a.r], lend = a.r === 'lendaria' || sec, rara = a.r === 'rara';
    var meio = function (e) { var r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; };
    if (sec) { p.classList.add('r-secreta'); if (!rapido) p.classList.add('escuro'); p.querySelector('.pc-roda').hidden = true; setTimeout(carta, rapido ? 0 : 500); return; }  // a secreta não sai na roda: vai direto pra carta
    var roda = p.querySelector('.roda'), g = roda.querySelector('.giro'), pont = roda.querySelector('.ponteiro');
    var alvo = 360 - (f.de + f.ate) / 2 + (Math.random() - 0.5) * (f.ate - f.de) * 0.6, fim = 360 * 7 + ((alvo % 360) + 360) % 360, ultima = null;
    setTimeout(function () {
      roda.classList.add('girando');
      var anim = g.animate([{ transform: 'rotate(0deg)', easing: 'ease-in-out' }, { transform: 'rotate(-26deg)', offset: 0.08, easing: 'cubic-bezier(.12,.62,.1,1)' }, { transform: 'rotate(' + fim + 'deg)' }], { duration: rapido ? 10 : 6800, fill: 'forwards' });
      if (!rapido) setTimeout(function () { p.classList.add('tensao'); }, 3600);
      (function olha() {
        if (!roda.classList.contains('girando')) return;
        var m = getComputedStyle(g).transform;
        if (m && m !== 'none') {
          var v = m.slice(m.indexOf('(') + 1, -1).split(','), sob = ((-Math.atan2(+v[1], +v[0]) * 180 / Math.PI) % 360 + 360) % 360, idx = -1;
          for (var i = 0; i < FATIAS.length; i++) if (sob >= FATIAS[i].de && sob < FATIAS[i].ate) idx = i;
          if (ultima !== null && idx !== ultima) { som('tic'); pont.classList.remove('bate'); void pont.offsetWidth; pont.classList.add('bate'); }
          ultima = idx;
        }
        requestAnimationFrame(olha);
      })();
      anim.finished.then(function () {
        g.style.transform = 'rotate(' + fim + 'deg)'; anim.cancel();
        roda.classList.remove('girando'); roda.classList.add('ganhou'); p.classList.add('r-' + a.r);
        roda.querySelector('.alvo').innerHTML = '<path d="' + fatiaD(f, 130) + '"/>';
        som(a.r);
        if (fx) {
          var m = meio(roda), rr = m.w / 2;
          fx.anel(m.x, m.y, cores[0], rr / 14, 10); fx.explode(m.x, m.y, lend ? 220 : rara ? 130 : 60, cores, lend ? 26 : 20);
          if (rara || lend) { fx.anel(m.x, m.y, cores[1], rr / 11, 14, 0.18); for (var z = 0; z < (lend ? 9 : 5); z++) setTimeout(function () { fx.raio(m.x, m.y, m.w, m.h, rr, cores[Math.floor(Math.random() * 3)]); som('zap'); }, z * 110); }
          if (lend) { fx.anel(m.x, m.y, cores[2], rr / 9, 18, 0.36); tremor([p.querySelector('.pc-roda'), fundo], 16, 900); som('boom'); }
        }
        setTimeout(function () { p.classList.add('troca'); if (lend) p.classList.add('escuro'); setTimeout(carta, rapido ? 0 : lend ? 900 : 420); }, rapido ? 0 : lend ? 1500 : 1150);
      });
    }, rapido ? 0 : 650);
    function carta() {
      p.querySelector('.pc-roda').hidden = true;
      var c = p.querySelector('.pc-carta'); c.hidden = false;
      c.innerHTML = '<div class="pc-pal"><i class="pc-halo" aria-hidden="true"></i><div class="carta pc-c r-' + a.r + (rapido ? '' : ' virada') + '"><span class="cr-img"><img alt="' + esc(a.nome) + '"></span><span class="cr-verso" aria-hidden="true"><img src="../img/icon.png" alt=""></span></div></div>' +
        '<div class="pc-tx"><p class="pc-r r-' + a.r + '">' + RNOME[a.r] + '</p><h2>' + esc(a.nome) + '</h2><p>' + (sec ? 'Você completou o álbum: as ' + d.total + ' artes do Vini' : d.qtd === 1 ? 'Nova na sua coleção: ' + d.tem + ' de ' + d.total : 'Repetida: você tem ' + d.qtd + ' desta') + '</p>' +
        (d.curso && !ALUNO ? '<div class="pc-curso"><p class="mini">Carregando o seu curso grátis…</p></div>' : '') +
        '<div class="acoes">' + (d.album ? '<button type="button" class="btn ouro pc-sec">Abrir a arte secreta</button>' : '') + (sec ? '<button type="button" class="btn ouro pc-hall">Colocar meu nome no Hall</button>' : '') + (d.restantes && d.semana !== 0 && !d.album && !sec ? '<button type="button" class="btn ouro pc-mais">Girar de novo</button>' : '') + '<button type="button" class="btn' + (d.restantes || d.album || sec ? ' sec' : '') + ' pc-baixa">Baixar a arte</button><button type="button" class="btn sec pc-col">Minha coleção</button></div><button type="button" class="link pc-fecha">Fechar</button></div>';
      var q = function (x) { return c.querySelector(x); }, ct = q('.pc-c'), pal = q('.pc-pal'), im = q('.cr-img img');
      var carregou = imgPronta.then(function (u) { if (u) { im.src = u; q('.cr-img').classList.add('ok'); } });
      q('.pc-baixa').onclick = function () { baixaArte(a.n, a.nome); };
      q('.pc-col').onclick = function () { fechaPalco(); abreColecao(); };
      q('.pc-fecha').onclick = fechaPalco;
      if (q('.pc-mais')) q('.pc-mais').onclick = function () { this.disabled = true; deNovo(); };
      if (q('.pc-hall')) q('.pc-hall').onclick = function () { fechaPalco(); abreMeuHall(); };
      if (q('.pc-sec')) q('.pc-sec').onclick = function () { this.disabled = true; abreSecreta(d); };
      if (d.curso && !ALUNO) pede('/ctfl/colecao').then(function (r) { var x = q('.pc-curso'); if (x) { x.innerHTML = r.s === 200 ? cursoHTML(r.j.lendaria) : ''; ligaCurso(x); } });
      var abriu = function () { p.classList.add('fim'); c.style.transform = ''; acabou(); var b = q('.acoes button'); if (b) b.focus({ preventScroll: true }); };
      if (rapido) { abriu(); return; }
      // a carta fechada treme no meio da tela; quando abre, sobe e dá lugar ao texto
      c.style.transform = 'translateY(' + Math.max(0, innerHeight / 2 - (c.offsetTop + pal.offsetHeight / 2)) + 'px)';
      // a carga: comum treme rápido; a rara puxa energia e solta relâmpagos; a lendária escurece tudo e carrega até explodir
      var carga = lend ? 3200 : rara ? 1900 : 900, halo = q('.pc-halo'), rs = p.querySelector('.pc-raios').getAnimations()[0];
      setTimeout(function () {
        if (!p.isConnected) return;
        var m = meio(ct), ks = [], n = Math.round(carga / 50), forca = lend ? 13 : rara ? 8 : 5;
        for (var i = 0; i <= n; i++) { var f = forca * Math.pow(i / n, 1.4); ks.push({ transform: 'translate(' + ((i % 2 ? 1 : -1) * f).toFixed(1) + 'px,' + ((Math.random() - 0.5) * f).toFixed(1) + 'px) rotate(' + ((i % 2 ? 1 : -1) * f * 0.32).toFixed(2) + 'deg) scale(' + (1 + (lend ? 0.16 : 0.08) * i / n).toFixed(3) + ')' }); }
        pal.animate(ks, { duration: carga, fill: 'forwards' }); pal.classList.add('treme');
        halo.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(' + (lend ? 1.7 : 1.35) + ')' }], { duration: carga, fill: 'forwards', easing: 'ease-in' });
        if (rs) rs.playbackRate = lend ? 14 : rara ? 6 : 2;
        som(lend ? 'carga-lendaria' : rara ? 'carga-rara' : 'treme');
        if (rara || lend) {
          fx.suga(m.x, m.y, carga - 500, cores, lend ? 170 : 80);
          (function zap() { if (!pal.classList.contains('treme')) return; fx.raio(m.x, m.y, m.w, m.h, m.w * (lend ? 1.1 : 0.7), cores[Math.floor(Math.random() * cores.length)]); som('zap'); setTimeout(zap, lend ? 130 + Math.random() * 130 : 200 + Math.random() * 180); })();
        }
      }, 500);
      Promise.all([carregou, new Promise(function (ok) { setTimeout(ok, 500 + carga); })]).then(function () {
        if (!p.isConnected) return;
        var vira = function (espera) {
          setTimeout(function () {
            var m = meio(pal); pal.classList.remove('treme'); pal.getAnimations().forEach(function (x) { if (!x.animationName) x.cancel(); });
            ct.classList.add('volta'); ct.classList.remove('virada', 'meia'); p.classList.add('explodiu'); p.classList.remove('escuro');
            if (rs) rs.playbackRate = lend ? 3 : 1;
            som(a.r); fx.anel(m.x, m.y, cores[0], m.w / 13, 12);
            if (a.r === 'comum') { som('pof'); fx.explode(m.x, m.y, 90, cores, 17); fx.explode(m.x, m.y, 26, ['#7C3AED', '#A78BFA', '#DFE6EF'], 15, { tipo: 'carta', s: 7, g: 0.16, vida: 1.8 }); }
            if (rara) { som('boom'); tremor([c, fundo], 9, 500); fx.anel(m.x, m.y, cores[1], m.w / 9, 18, 0.12); fx.explode(m.x, m.y, 170, cores, 24); fx.explode(m.x, m.y, 60, cores, 17, { tipo: 'estrela', s: 9, vida: 2.2 }); fx.chuva(6000, 12, cores); }
            if (lend) {
              som('boom'); tremor([c, fundo], 26, 1100);
              [0, 0.12, 0.26, 0.42].forEach(function (t, k) { fx.anel(m.x, m.y, cores[k], m.w / (12 - k * 2), 24, t); });
              fx.explode(m.x, m.y, 330, cores, 36); fx.explode(m.x, m.y, 90, cores, 24, { tipo: 'estrela', s: 12, vida: 2.6 });
              setTimeout(function () { if (p.isConnected) { fx.fogos(7000, cores); fx.chuva(9000, 14, cores); fx.poeira(9000, 16, cores); } }, 700);
            }
          }, espera);
        };
        if (lend) {
          // clarão, a carta abre dentro dele, e o LENDÁRIA bate na tela antes do resto
          var cl = document.createElement('i'); cl.className = 'pc-clarao'; p.appendChild(cl); vira(380);
          setTimeout(function () { if (!p.isConnected) return; var t = document.createElement('b'); t.className = 'pc-slam'; t.setAttribute('aria-hidden', 'true'); t.textContent = sec ? 'SECRETA' : 'LENDÁRIA'; p.appendChild(t); setTimeout(function () { if (!p.isConnected) return; som('boom'); tremor([t, c, fundo], 14, 450); }, 260); }, 800);
          setTimeout(function () { if (p.isConnected) { cl.remove(); abriu(); } }, 2700);
        } else { ct.classList.add('meia'); vira(260); setTimeout(function () { if (p.isConnected) abriu(); }, rara ? 1000 : 560); }
      });
    }
  }
  // a arte secreta só aparece aberta depois que a pessoa viu ela abrir (guardado neste navegador)
  var marcaSec = function (quando) { return (sess ? sess.num || sess.email : '') + '|' + quando; };
  var viuSecreta = function (quando) { return LS.get('fd:ctfl:secreta') === marcaSec(quando); };
  function abreDaColecao() {
    pede('/ctfl/colecao').then(function (r) {
      var c = r.s === 200 && r.j.cartas.filter(function (x) { return x.r === 'secreta' && x.nome; })[0]; if (!c) return aviso('Não consegui abrir agora. Tente de novo.');
      abreSecreta({ album: { n: c.n, r: c.r, nome: c.nome }, tem: r.j.total, total: r.j.total, quando: c.quando });
    });
  }
  // a arte secreta de quem juntou as 11 (se a imagem ainda não chegou no servidor, ela aparece na coleção depois)
  function abreSecreta(d) {
    imgArte(d.album.n, 'g').then(function (u) {
      if (!u) { fechaPalco(); aviso('Álbum completo! A arte secreta vai aparecer na sua coleção.'); abreColecao(); return; }
      $('#mPremio').hidden = true;
      palco({ arte: d.album, qtd: 1, tem: d.tem, total: d.total, restantes: 0 }, Promise.resolve(u), function () {
        var fim = function (q) { LS.set('fd:ctfl:secreta', marcaSec(q)); carregaEu(); };
        if (d.quando) return fim(d.quando);
        pede('/ctfl/colecao').then(function (r) { var c = r.s === 200 && r.j.cartas.filter(function (x) { return x.r === 'secreta'; })[0]; fim(c ? c.quando : 0); });
      });
    });
  }
  var RODAS = [];
  function aoEntrar() { RODAS.forEach(function (r) { r.atualiza(); }); }

  // a coleção (no botão "Minha coleção" do início e no fim de um giro)
  function mostraColecao(el) {
    el.innerHTML = '<p class="mini">Carregando a sua coleção…</p>';
    pede('/ctfl/colecao').then(function (r) {
      if (r.s !== 200) { el.innerHTML = '<p class="erro">' + esc((r.j && r.j.erro) || 'Não consegui carregar a coleção.') + '</p>'; return; }
      var d = r.j, tem = contaArtes(d);
      var h = '<h2 id="mpTit">Minha coleção</h2><p class="col-conta"><b>' + tem + '</b> de ' + d.total + ' artes do Vini' + (d.album ? ' <span class="tag ok">álbum completo</span>' : '') + '</p><div class="cg-box">' + cursoHTML(d.lendaria) + '</div>' +
        '<div class="colecao">' + d.cartas.map(cartaHTML).join('') + '</div>' +
        '<p class="mini">Cada prova cronometrada aprovada vale 1 giro, e o gabarito vale 2. Dá pra girar 1 vez por semana. As lendárias saem em 5% dos giros' + (ALUNO ? '' : ' e dão um curso de graça') + '. Quem junta as ' + d.total + ' abre a arte secreta.</p>';
      if (d.album && !d.dourado) h += '<div class="premio p-album"><h3>O seu lugar no Hall dos colecionadores</h3><div class="pm-hall"></div></div>';
      if (d.dourado) h += '<div class="premio p-dourado"><h3>Cartão dourado de quem gabaritou</h3><canvas class="pm-cartao" width="1200" height="627" role="img" aria-label="Cartão dourado: gabaritei o simulado do CTFL 4.0"></canvas>' +
        '<div class="acoes"><button type="button" class="btn ouro pm-baixar">Baixar o cartão dourado</button><a class="btn sec pm-linkedin" target="_blank" rel="noopener">Postar no LinkedIn</a></div><div class="pm-hall"></div></div>';
      el.innerHTML = h; poeImgs(el); ligaCurso(el.querySelector('.cg-box'));
      if (d.album && !d.dourado) desenhaHall(el.querySelector('.p-album .pm-hall'), d.hall);
      var bs = el.querySelector('.abre-sec'); if (bs) bs.onclick = abreDaColecao;
      el.querySelectorAll('.carta[data-n]').forEach(function (b) { b.onclick = function () { verArte(el, +b.dataset.n, b.dataset.nome, d); }; });
      if (d.dourado) {
        var q = function (s) { return el.querySelector(s); }, o = { acertos: 40, total: 40, corte: 26, usado: null, ouro: true };
        desenhaCartao(q('.pm-cartao'), o).then(function () { ligaCartao(q('.pm-cartao'), q('.pm-baixar'), q('.pm-linkedin'), o); });
        desenhaHall(q('.pm-hall'), d.hall);
      }
    });
  }
  function verArte(el, n, nome, d) {
    var c = d.cartas.filter(function (x) { return x.n === n; })[0];
    el.innerHTML = '<button type="button" class="link ver-volta">‹ Voltar pra coleção</button><div class="ver-arte"><div class="carta grande r-' + c.r + '"><span class="cr-img"><img data-n="' + n + '" data-tam="g" alt="' + esc(nome) + '"></span></div>' +
      '<div><p class="rv-r r-' + c.r + '">' + RNOME[c.r] + (c.r === 'secreta' ? '' : ' · ' + nr(n) + ' de ' + d.total) + '</p><h3>' + esc(nome) + '</h3>' + (c.qtd > 1 ? '<p>Você tem ' + c.qtd + ' desta.</p>' : '') +
      '<div class="acoes"><button type="button" class="btn ver-baixar">Baixar a arte</button></div></div></div>';
    poeImgs(el);
    el.querySelector('.ver-volta').onclick = function () { mostraColecao(el); };
    el.querySelector('.ver-baixar').onclick = function () { baixaArte(n, nome); };
    el.closest('.modal').scrollTop = 0;
  }
  var contaArtes = function (d) { return d.cartas.filter(function (c) { return c.nome && c.r !== 'secreta'; }).length; };
  function abreColecao() { abre('#mPremio'); mostraColecao($('#mpCorpo')); }
  // os giros guardados: abre a roleta da prova que ainda tem giro
  function abreGiros(lista) {
    abre('#mPremio');
    var p = lista[0], el = $('#mpCorpo');
    el.innerHTML = '<h2 id="mpTit">Seus giros guardados</h2><p class="mini">Da sua prova ' + (p.gabarito ? 'gabaritada' : 'aprovada') + '. Valem até ' + new Date(p.ate).toLocaleDateString('pt-BR') + '.</p><section class="roleta no-modal"></section>';
    Roleta(el.querySelector('.roleta'), p.id, p.restantes, function () { carregaEu(); });
  }
  function desenhaHall(el, nome, prova) {
    if (!el) return;
    var q = function (s) { return el.querySelector(s); };
    if (prova) el.dataset.prova = prova;
    if (nome) {
      el.innerHTML = '<p>O seu nome no Hall: <b>' + esc(nome) + '</b></p><button type="button" class="link h-sair">Tirar o meu nome</button>';
      q('.h-sair').onclick = function () { pede('/ctfl/hall/sair').then(function (r) { if (r.s === 200) { desenhaHall(el, null, prova); carregaHall(); if (eu) { eu.hall = null; pintaHall(); } } }); };
      return;
    }
    el.innerHTML = '<form class="hall-form" novalidate><label>Como o seu nome aparece no Hall<input class="h-nome" maxlength="24" autocomplete="name" placeholder="Ex.: Ana Souza"></label>' +
      '<label class="aceite"><input type="checkbox" class="h-aceite"> Aceito que este nome apareça no Hall, nesta página. Dá pra tirar quando quiser.</label>' +
      '<p class="erro h-erro" hidden></p><button class="btn" type="submit">Entrar no Hall</button></form>';
    q('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var erro = function (t) { q('.h-erro').textContent = t; q('.h-erro').hidden = false; }, nm = q('.h-nome').value, ac = q('.h-aceite').checked;
      if (!nm.trim()) return erro('Escreva o nome que vai aparecer no Hall.');
      if (!ac) return erro('Marque que aceita mostrar o seu nome no Hall.');
      comInscricao().then(function (ok) {
        if (!ok) return;
        pede('/ctfl/hall/entrar', { nome: nm, aceite: ac, id: prova }).then(function (r) {
          // quem gabaritou sem inscrição acabou de ganhar uma, e a tela pode ter sido redesenhada: pega o formulário de novo
          if (r.s === 200) { desenhaHall(el, r.j.hall, prova); carregaHall(); if (eu) { eu.hall = r.j.hall; pintaHall(); } aviso('Pronto, você está no Hall.'); }
          else erro((r.j && r.j.erro) || 'Não deu certo. Tente de novo.');
        });
      });
    });
  }
  function abreMeuHall() {
    abre('#mPremio'); var el = $('#mpCorpo');
    el.innerHTML = '<h2 id="mpTit">O seu lugar no Hall</h2><div class="pm-hall solto"></div>'; desenhaHall(el.querySelector('.pm-hall'), eu && eu.hall);
  }

  // link de suporte: ?giro=ID guarda os giros dessa prova (o servidor confere se a prova é da pessoa e se ainda vale)
  if (qs.get('giro')) guardaGiro(String(qs.get('giro')).replace(/[^0-9a-f]/g, '').slice(0, 40));

  // ---------- a roleta, a coleção e o Hall no início da página ----------
  $('#sRoda').innerHTML = rodaSVG('s');
  var fechadas = function () { return FATIAS.slice().sort(function (a, b) { return a.n - b.n; }).map(function (f) { return '<span class="mini-carta r-' + f.r + '" title="' + RNOME[f.r] + '">?</span>'; }).join(''); };
  // a coleção no meio da página: fechada pra quem não entrou, com as artes achadas pra quem entrou
  function desenhaColecaoInicio() {
    var box = $('#sColecao'); if (!box) return;
    if (!sess || !eu || !eu.conta) {
      box.innerHTML = '<div class="mini-cartas" role="img" aria-label="As 11 artes da coleção, ainda fechadas: 6 comuns, 3 raras e 2 lendárias. E a arte secreta, trancada.">' + fechadas() + '<span class="mini-carta r-secreta" title="Secreta">' + CADEADO + '</span></div>' +
        (sess ? '' : '<p class="mini col-entrar">Já girou em outro navegador? <button type="button" class="link">Entre com a sua inscrição</button>.</p>');
      var b = box.querySelector('.col-entrar button'); if (b) b.onclick = function () { $('#iErro').hidden = true; abre('#mInsc'); };
      return;
    }
    pede('/ctfl/colecao').then(function (r) {
      if (r.s !== 200) return;
      var d = r.j, tem = contaArtes(d);
      box.innerHTML = '<div class="col-in"><div class="col-in-top"><b>Sua coleção</b><span>' + tem + ' de ' + d.total + ' artes</span></div><div class="mini-cartas grandes">' + d.cartas.map(function (c) {
        if (c.nome && c.r === 'secreta' && !viuSecreta(c.quando)) return '<button type="button" class="mini-carta r-secreta abre-sec" title="Abrir a arte secreta">!</button>';
        return c.nome ? '<button type="button" class="mini-carta tem r-' + c.r + '" title="' + esc(c.nome) + '"><img data-n="' + c.n + '" data-tam="p" alt="' + esc(c.nome) + '">' + (c.qtd > 1 ? '<i>x' + c.qtd + '</i>' : '') + '</button>' : '<span class="mini-carta r-' + c.r + '" title="' + (c.r === 'secreta' ? 'Secreta: junte as 11 pra abrir' : RNOME[c.r] + ', ainda não achou') + '">' + (c.r === 'secreta' ? CADEADO : '?') + '</span>';
      }).join('') + '</div><button type="button" class="btn sec col-abre">Abrir minha coleção</button></div>';
      poeImgs(box);
      box.querySelectorAll('.mini-carta.tem, .col-abre').forEach(function (b) { b.onclick = abreColecao; });
      // álbum completo e a secreta ainda fechada: o convite vai pro começo da página
      var bs = box.querySelector('.abre-sec');
      if (bs) { bs.onclick = abreDaColecao; noTopo('secreta', 'Abrir a arte secreta', abreDaColecao); }
      // o curso de graça da lendária também: escolher, pegar o cupom que chegou ou pedir outro
      var le = d.lendaria, pe = le && le.pedido, tx = !le || semCurso(le) ? '' : !pe ? 'Escolher o meu curso grátis' : !pe.codigo ? '' : pe.vencido ? 'Pedir outro cupom do curso' : LS.get('fd:ctfl:cupom') === pe.codigo ? '' : 'Pegar o meu curso grátis';
      noTopo('curso', tx, abreColecao);
    });
  }
  // um botão dourado no começo da página (sem texto, ele sai)
  function noTopo(acao, tx, f) {
    var a = $('#sAcoes'), b = a.querySelector('[data-acao="' + acao + '"]'); if (b) b.remove(); if (!tx) return;
    a.insertAdjacentHTML('afterbegin', '<button type="button" class="btn ouro" data-acao="' + acao + '">' + tx + '</button>'); a.querySelector('[data-acao="' + acao + '"]').onclick = f;
  }
  // ---------- o Hall: uma tela de jogo de luta. O Vini é o chefão da Sala, e quem gabarita derruba ele ----------
  var HALL = null, LUTA = null;
  function pintaHall() {
    if (!HALL) return;
    var g = HALL.g, li = function (l) { return l.map(function (x) { return '<li>' + esc(x.nome) + ', ' + new Date(x.quando).toLocaleDateString('pt-BR') + '</li>'; }).join('') || '<li>Ninguém ainda.</li>'; };
    $('#sHallG').innerHTML = li(g); $('#sHallC').innerHTML = li(HALL.c);
    $('#sHallTopo').textContent = eu && eu.conta && eu.dourado && !eu.hall ? 'Você derrubou o Vini! Falta colocar o seu nome.' : g.length ? 'O Vini já perdeu ' + (g.length === 1 ? '1 vez' : g.length + ' vezes') + '. A última foi pra ' + g[g.length - 1].nome + '.' : 'O Vini está invicto. Ninguém gabaritou a prova dele ainda.';
    if (LUTA) LUTA.dados();
  }
  function carregaHall() {
    pede('/ctfl/hall').then(function (r) { var j = r.s === 200 ? r.j : {}; HALL = { g: j.gabaritos || j.itens || [], c: j.colecionadores || [] }; pintaHall(); });
  }
  LUTA = (function () {
    var sec = $('#hall'), me = {}, qual = 'g', k = 0, pausado = false, usou = false, visivel = false, vez = 0, proxima = 0, assina = '';
    var T = {
      g: { quem: 'Vini, o fiscal', conta: function (n) { return n === 1 ? '1 derrota' : n + ' derrotas'; }, hex: ['40', 'de 40'], ko: 'K.O.!', arte: 'vini_erro.webp', alt: 'O Vini derrotado, com a mão na cabeça e chorando', pb: '40 de 40 acertos', sub: 'gabaritou e derrubou o Vini', det: 'a vencer', ganhou: 'Você venceu!', tit: 'Quem já venceu o Vini', vc: 'desafiar',
        vazio: { arte: 'vini_lupa.webp', alt: 'O Vini debochado, olhando pela lupa', fala: 'Ninguém gabaritou a minha prova ainda.', nome: 'Invicto', sub: 'Acerte as 40 e o seu nome entra pra história', bt: 'Desafiar o Vini', pb: 'quem vai ser o primeiro?' } },
      c: { quem: 'Vini, o colecionador', conta: function (n) { return n === 1 ? '1 álbum completo' : n + ' álbuns completos'; }, hex: ['11', 'de 11'], ko: 'Completo!', arte: 'vini_envelope2.webp', alt: 'O Vini comemorando', pb: '11 de 11 artes', sub: 'completou o álbum do Vini', det: 'a completar', ganhou: 'Você conseguiu!', tit: 'Quem já completou o álbum', vc: 'girar',
        vazio: { arte: 'vini_pensando.webp', alt: 'O Vini pensando', fala: 'Será que alguém junta as 11 artes?', nome: 'Falta você', sub: 'Junte as 11 da roleta e abra a arte secreta', bt: 'Ver a roleta', pb: 'quem vai ser o primeiro?' } }
    };
    // cada Hall tem o seu direito: gabaritar abre o dos gabaritos, e juntar as 11 artes abre o dos colecionadores
    var direito = function (q) { return !!(eu && eu.conta && (q === 'g' ? eu.dourado : eu.album)); };
    var meu = function (q) { return direito(q) && !!eu.hall; }, falta = function (q) { return direito(q) && !eu.hall; };
    // quem já ganhou e ainda não colocou o nome aparece primeiro, com o convite
    var lista = function () { var l = (HALL ? HALL[qual] : []).map(function (x, i) { return { n: i + 1, nome: x.nome, quando: x.quando }; }).reverse(); if (falta(qual)) l.unshift({ n: l.length + 1, nome: T[qual].ganhou, falta: true }); return l; };
    // o nome ocupa o espaço: uma linha pros curtos, até duas pros compridos
    function cabe() {
      var e = $('#ltNome'), W = e.clientWidth, L = innerWidth, um = L > 1100 ? 168 : L > 820 ? 124 : 104, dois = L > 1100 ? 116 : L > 820 ? 92 : 80, t = um + 4, h; if (!W) return;
      do { t -= 4; e.style.fontSize = t + 'px'; h = e.scrollHeight / t; } while (t > 32 && (e.scrollWidth > W + 1 || h > 2.9 || (h > 1.7 && t > dois)));
    }
    function arte(src, alt, cls) { var im = $('#ltArte'), u = '../img/' + src; if (im.getAttribute('src') !== u) im.src = u; im.alt = alt; sec.dataset.arte = cls; }
    function acha(id, ks, o) { var e = $(id); if (e.animate && !reduz()) e.animate(ks, o); }
    // a cena de uma vitória: a vida do Vini zera, a tela treme, o K.O. bate e o nome entra
    function cena(golpe) {
      var t = ++vez, b = $('#ltBA');
      if (reduz() || !visivel || !golpe) { b.style.transition = 'none'; b.style.width = qual === 'g' ? '4%' : '100%'; return; }
      var forte = qual === 'g', D = 620;
      if (forte) { b.style.transition = 'none'; b.style.width = '100%'; void b.offsetWidth; b.style.transition = 'width .5s cubic-bezier(.6,0,.9,.4) .12s'; b.style.width = '4%'; } else { b.style.transition = 'none'; b.style.width = '100%'; }
      var fica = { fill: 'backwards', easing: 'cubic-bezier(.2,1.4,.4,1)' };
      acha('#ltBB', [{ width: '0%' }, { width: '100%' }], { duration: 560, easing: 'ease-out' });
      acha('#ltArte', forte ? [{ transform: 'translateX(-46px) rotate(-5deg)', opacity: 0 }, { transform: 'none', opacity: 1 }] : [{ transform: 'translateY(50px) scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, fill: 'backwards', easing: 'cubic-bezier(.2,1.3,.4,1)' });
      acha('#ltKo', [{ transform: 'rotate(-9deg) scale(4)', opacity: 0 }, { transform: 'rotate(-9deg) scale(.9)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-9deg) scale(1)', opacity: 1 }], { duration: 360, delay: D, fill: 'backwards', easing: 'cubic-bezier(.6,0,.8,1)' });
      acha('#ltNome', [{ translate: '110px 0', opacity: 0 }, { translate: '0 0', opacity: 1 }], Object.assign({ duration: 420, delay: D + 260 }, fica));
      acha('#ltSub', [{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], Object.assign({ duration: 320, delay: D + 440 }, fica));
      acha('#ltDet', [{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: D + 620, fill: 'backwards' });
      setTimeout(function () { if (t !== vez || !visivel) return; tremor([$('.lt-meio'), $('.lt-topo')], forte ? 11 : 5, 420); if (usou === 'som') { som('boom'); usou = true; } }, D + 230);
    }
    function mostra(golpe) {
      if (!HALL) return;
      var t = T[qual], l = lista(), v = !l.length, eA = t.vazio, tot = HALL[qual].length; k = l.length ? (k % l.length + l.length) % l.length : 0; var x = l[k], f = !v && !!x.falta;
      sec.dataset.hall = qual; sec.classList.toggle('vazio', v);
      document.querySelectorAll('.lt-abas button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.hall === qual ? 'true' : 'false'); });
      $('#ltNA').textContent = t.quem; $('#ltPA').textContent = t.conta(tot + (falta(qual) ? 1 : 0)); $('#ltNB').textContent = v || f ? 'Você' : x.nome; $('#ltPB').textContent = v ? eA.pb : t.pb;
      $('#ltHex').textContent = v ? 'VS' : t.hex[0]; $('#ltHex2').textContent = v ? '' : t.hex[1];
      arte(v ? eA.arte : t.arte, v ? eA.alt : t.alt, v ? 'v' + qual : qual);
      $('#ltBalao').hidden = !v; $('#ltBalao').textContent = v ? eA.fala : ''; $('#ltKo').hidden = v; $('#ltKo').textContent = t.ko; $('#ltKo').dataset.t = t.ko;
      $('#ltNome').textContent = v ? eA.nome : x.nome.normalize('NFC'); $('#ltSub').textContent = v ? eA.sub : f ? 'Coloque o seu nome e entre pra história' : t.sub; $('#ltDet').textContent = v || f ? '' : 'nº ' + x.n + ' ' + t.det + ' · ' + new Date(x.quando).toLocaleDateString('pt-BR');
      $('#ltBt').hidden = !v && !f; $('#ltBt').textContent = f ? 'Colocar o meu nome' : eA.bt; desenhaHallMeu(); $('#ltBB').style.width = v ? '0' : '100%';
      cabe();
      // a fila de quem já venceu, do mais novo pro mais antigo
      $('#ltPe').hidden = v; $('#ltTit').textContent = t.tit; $('#ltVc').hidden = direito(qual); $('#ltVc small').textContent = t.vc; $('#ltPausa').hidden = l.length < 2 || reduz();
      var as = qual + l.length + (l[0] ? l[0].nome : '') + meu(qual) + falta(qual);
      if (as !== assina) {
        assina = as; $('#ltLi').innerHTML = l.map(function (y, i) { return '<button type="button" class="lt-t' + (y.falta || (meu(qual) && y.nome === eu.hall) ? ' eu' : '') + '" data-i="' + i + '"><span><b>' + (y.falta ? 'Você' : esc(y.nome)) + '</b><small>' + (y.falta ? 'falta o nome' : 'nº ' + y.n) + '</small></span></button>'; }).join('');
        $('#ltLi').querySelectorAll('button').forEach(function (b) { b.onclick = function () { k = +b.dataset.i; clicou(); mostra(true); }; });
      }
      $('#ltLi').querySelectorAll('button').forEach(function (b, i) { var on = i === k; b.classList.toggle('on', on); if (on) { b.setAttribute('aria-current', 'true'); var c = $('#ltLi'); if (b.offsetLeft < c.scrollLeft || b.offsetLeft + b.offsetWidth > c.scrollLeft + c.clientWidth) c.scrollTo({ left: b.offsetLeft - 20, behavior: reduz() ? 'auto' : 'smooth' }); } else b.removeAttribute('aria-current'); });
      setas();
      if (v) { vez++; $('#ltBA').style.transition = 'none'; $('#ltBA').style.width = '100%'; if (golpe && visivel) { acha('#ltBalao', [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 200, fill: 'backwards', easing: 'cubic-bezier(.3,1.6,.5,1)' }); acha('#ltNome', [{ scale: '2.2', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 340, delay: 420, fill: 'backwards', easing: 'cubic-bezier(.6,0,.8,1)' }); acha('#ltArte', [{ transform: 'translateX(-40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, fill: 'backwards', easing: 'cubic-bezier(.2,1.3,.4,1)' }); } }
      else cena(golpe);
      proxima = performance.now() + 7000;
    }
    function setas() { var c = $('#ltLi'), sobra = c.scrollWidth > c.clientWidth + 4; $('#ltAnt').hidden = $('#ltProx').hidden = !sobra; if (sobra) { $('#ltAnt').disabled = c.scrollLeft < 4; $('#ltProx').disabled = c.scrollLeft + c.clientWidth > c.scrollWidth - 4; } }
    function clicou() { usou = SOM.on ? 'som' : true; if (SOM.on) som(''); pausa(true); }
    function pausa(p) { pausado = p; $('#ltPausa').textContent = p ? 'Passar sozinho' : 'Pausar'; $('#ltPausa').setAttribute('aria-pressed', p ? 'true' : 'false'); proxima = performance.now() + 1500; }
    $('#ltPausa').onclick = function () { usou = true; pausa(!pausado); };
    document.querySelectorAll('.lt-abas button').forEach(function (b) { b.onclick = function () { if (qual === b.dataset.hall) return; qual = b.dataset.hall; k = 0; clicou(); mostra(true); }; });
    $('#ltAnt').onclick = function () { var c = $('#ltLi'); c.scrollBy({ left: -c.clientWidth * 0.8, behavior: reduz() ? 'auto' : 'smooth' }); }; $('#ltProx').onclick = function () { var c = $('#ltLi'); c.scrollBy({ left: c.clientWidth * 0.8, behavior: reduz() ? 'auto' : 'smooth' }); };
    $('#ltLi').addEventListener('scroll', setas, { passive: true });
    // o desafio: abre as regras da prova se der pra fazer agora. Se não der, leva pros botões do começo da página
    function desafia(bt) {
      if (qual === 'c') { $('.roleta-sec').scrollIntoView({ behavior: reduz() ? 'auto' : 'smooth', block: 'start' }); return; }
      var pv = LS.get(KP);
      if (eu && !eu.erro && (eu.acesso || eu.gratis) && !(pv && !pv.fim)) { regras(bt); return; }
      $('#sAcoes').scrollIntoView({ behavior: reduz() ? 'auto' : 'smooth', block: 'center' }); var b = $('#sAcoes .btn'); if (b) b.focus({ preventScroll: true });
    }
    $('#ltBt').onclick = function () { var x = lista()[k]; if (x && x.falta) abreMeuHall(); else desafia(this); }; $('#ltVc').onclick = function () { desafia(this); };
    setInterval(function () { if (!visivel || pausado || reduz() || document.hidden || $('#sInicio').hidden || PALCO || document.querySelector('.modal:not([hidden])') || performance.now() < proxima || lista().length < 2) return; k++; mostra(true); }, 500);
    new IntersectionObserver(function (e) { var a = visivel; visivel = e[0].isIntersecting; sec.classList.toggle('vivo', visivel); if (visivel && !a && HALL && !me.abriu) { me.abriu = true; mostra(true); } }, { threshold: 0.25 }).observe($('#ltPalco'));
    var lg = 0; new ResizeObserver(function () { var w = $('#ltPalco').clientWidth; if (w && w !== lg) { lg = w; cabe(); setas(); } }).observe($('#ltPalco'));
    if (document.fonts) document.fonts.load('400 80px Anton', 'INVICTO').then(function () { cabe(); }, function () { });
    me.qual = function () { return qual; }; me.meu = meu;
    me.dados = function () {
      // quem está no Hall abre na própria vitória
      if (!usou && !me.achou && eu && eu.conta) { ['g', 'c'].some(function (q) { var i = meu(q) ? HALL[q].map(function (x) { return x.nome; }).lastIndexOf(eu.hall) : -1; if (i < 0 && !falta(q)) return false; me.achou = true; qual = q; k = i < 0 ? 0 : HALL[q].length - 1 - i; return true; }); }
      mostra(false);
    };
    return me;
  })();
  // quem já está no Hall aberto vê o nome que usou e pode trocar
  function desenhaHallMeu() {
    var el = $('#sHallMeu'); el.innerHTML = '';
    if (!LUTA || !LUTA.meu(LUTA.qual())) return;
    el.innerHTML = '<p class="mini">Você está no Hall como <b>' + esc(eu.hall) + '</b>. <button type="button" class="link">Mudar</button></p>';
    el.querySelector('button').onclick = abreMeuHall;
  }
  carregaHall();

  // ---------- os cartões pra postar (desenhados no canvas: saem iguais em qualquer navegador) ----------
  function carrega(src) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; }); }
  function pill(c, x, y, w, h, r, fill, stroke, lw) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = lw || 2; c.strokeStyle = stroke; c.stroke(); }
  }
  // o: { acertos, total, corte, usado (segundos ou null), ouro (o cartão dourado de quem gabaritou) }
  var ARTE_OURO = '';  // vazio: usa a arte de sempre do Vini com o envelope (vini_envelope2)
  // o cartão dourado de quem gabaritou: moldura, raios e confete dourados, o 40 em dourado metálico e a medalha de 100%
  function desenhaOuro(cv, o) {
    var c = cv.getContext('2d'), W = 1200, H = 627;
    var fontes = document.fonts ? Promise.all(['700 60px SG', '700 140px SG', '700 30px SG', '700 26px Inter', '600 44px Inter', '400 24px Inter'].map(function (x) { return document.fonts.load(x, 'Gabaritei 0123456789%'); })).catch(function () { }) : Promise.resolve();
    // a arte própria do cartão dourado entra aqui quando ficar pronta; até lá, vai a do envelope
    return Promise.all([fontes, carrega('../img/icon.png'), carrega(ARTE_OURO || '../img/vini_envelope2.webp')]).then(function (rs) {
      var icon = rs[1], vini = rs[2];
      var foil = function (x0, y0, x1, y1) { var g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#FFF6C9'); g.addColorStop(0.35, '#FFD452'); g.addColorStop(0.6, '#E0A10E'); g.addColorStop(0.8, '#FFE38A'); g.addColorStop(1, '#B9780A'); return g; };
      c.fillStyle = '#0E0614'; c.fillRect(0, 0, W, H);
      var g1 = c.createRadialGradient(180, 120, 0, 180, 120, 620); g1.addColorStop(0, 'rgba(124,58,237,.38)'); g1.addColorStop(1, 'rgba(124,58,237,0)'); c.fillStyle = g1; c.fillRect(0, 0, W, H);
      var cx = 935, cy = 300;
      var g2 = c.createRadialGradient(cx, cy, 0, cx, cy, 460); g2.addColorStop(0, 'rgba(245,184,28,.42)'); g2.addColorStop(1, 'rgba(245,184,28,0)'); c.fillStyle = g2; c.fillRect(0, 0, W, H);
      // os raios atrás do Vini
      c.save(); c.translate(cx, cy);
      for (var i = 0; i < 24; i++) { c.rotate(Math.PI / 12); c.beginPath(); c.moveTo(0, 0); c.lineTo(700, -26); c.lineTo(700, 26); c.closePath(); c.fillStyle = i % 2 ? 'rgba(255,214,82,.05)' : 'rgba(255,214,82,.10)'; c.fill(); }
      c.restore();
      if (vini) {
        // a arte do Vini se mistura com os raios: as bordas da esquerda e de cima somem aos poucos (sem quadrado)
        var t = document.createElement('canvas'); t.width = 520; t.height = 520; var tc = t.getContext('2d');
        tc.drawImage(vini, 0, 0, 520, 520); tc.globalCompositeOperation = 'destination-in';
        var gl = tc.createLinearGradient(0, 0, 180, 0); gl.addColorStop(0, 'rgba(0,0,0,0)'); gl.addColorStop(1, 'rgba(0,0,0,1)'); tc.fillStyle = gl; tc.fillRect(0, 0, 520, 520);
        var gt = tc.createLinearGradient(0, 0, 0, 140); gt.addColorStop(0, 'rgba(0,0,0,0)'); gt.addColorStop(1, 'rgba(0,0,0,1)'); tc.fillStyle = gt; tc.fillRect(0, 0, 520, 520);
        c.drawImage(t, 670, 107);
      }
      // confete (sempre o mesmo desenho: a semente é fixa)
      var sem = 7, rnd = function () { sem = (sem * 9301 + 49297) % 233280; return sem / 233280; }, cores = ['#FFD452', '#FFF1B8', '#F5B81C', '#A78BFA', '#2EE07A'];
      for (var k = 0; k < 70; k++) {
        var x = 520 + rnd() * 660, y = 30 + rnd() * 560, w = 6 + rnd() * 9, h = 3 + rnd() * 5;
        if (x > 760 && x < 1110 && y > 170) continue;  // não cobre o rosto e o corpo do Vini
        c.save(); c.translate(x, y); c.rotate(rnd() * Math.PI); c.globalAlpha = 0.55 + rnd() * 0.4; c.fillStyle = cores[Math.floor(rnd() * cores.length)]; c.fillRect(-w / 2, -h / 2, w, h); c.restore();
      }
      c.globalAlpha = 1;
      // a moldura dupla, com losangos nos cantos
      c.lineWidth = 4; c.strokeStyle = foil(0, 0, W, H); pill(c, 16, 16, W - 32, H - 32, 18, null, foil(0, 0, W, H), 4);
      pill(c, 30, 30, W - 60, H - 60, 12, null, 'rgba(255,214,82,.35)', 1.5);
      [[30, 30], [W - 30, 30], [30, H - 30], [W - 30, H - 30]].forEach(function (p) { c.save(); c.translate(p[0], p[1]); c.rotate(Math.PI / 4); c.fillStyle = '#FFD452'; c.fillRect(-7, -7, 14, 14); c.restore(); });
      if (icon) c.drawImage(icon, 64, 56, 44, 44);
      c.textBaseline = 'middle'; c.fillStyle = '#FFF3D1'; c.font = '700 27px Inter, sans-serif'; c.fillText('FlowDesk · Sala de Prova', 122, 79);
      c.font = '600 21px Inter, sans-serif'; var chip = 'Simulado CTFL 4.0', cw = c.measureText(chip).width + 34;
      pill(c, 64, 122, cw, 42, 21, 'rgba(245,184,28,.12)', 'rgba(255,214,82,.7)'); c.fillStyle = '#FFE38A'; c.fillText(chip, 81, 144);
      c.textBaseline = 'alphabetic'; c.fillStyle = '#FFFFFF'; c.font = '700 58px SG, Inter, sans-serif';
      c.fillText('Gabaritei o simulado', 62, 236); c.fillText('do CTFL 4.0', 62, 298);
      // o 40 em dourado metálico
      c.font = '700 140px SG, Inter, sans-serif'; c.fillStyle = foil(60, 330, 260, 470);
      c.shadowColor = 'rgba(245,184,28,.45)'; c.shadowBlur = 24; c.fillText(String(o.acertos), 58, 452); c.shadowBlur = 0;
      var nw = c.measureText(String(o.acertos)).width; c.fillStyle = '#FFE38A'; c.font = '600 44px Inter, sans-serif'; c.fillText('de ' + o.total, 58 + nw + 16, 452);
      var fimx = 58 + nw + 16 + c.measureText('de ' + o.total).width;
      // a medalha de 100%, com as fitas
      var mx = Math.max(fimx + 90, 440), my = 396;
      c.fillStyle = '#6D28D9'; c.beginPath(); c.moveTo(mx - 34, my + 30); c.lineTo(mx - 52, my + 96); c.lineTo(mx - 30, my + 84); c.lineTo(mx - 14, my + 104); c.lineTo(mx - 4, my + 40); c.closePath(); c.fill();
      c.fillStyle = '#8B5CF6'; c.beginPath(); c.moveTo(mx + 34, my + 30); c.lineTo(mx + 52, my + 96); c.lineTo(mx + 30, my + 84); c.lineTo(mx + 14, my + 104); c.lineTo(mx + 4, my + 40); c.closePath(); c.fill();
      c.beginPath(); c.arc(mx, my, 58, 0, Math.PI * 2); c.fillStyle = foil(mx - 58, my - 58, mx + 58, my + 58); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 18; c.fill(); c.shadowBlur = 0;
      c.beginPath(); c.arc(mx, my, 47, 0, Math.PI * 2); c.lineWidth = 3; c.strokeStyle = 'rgba(90,55,0,.55)'; c.stroke();
      c.textAlign = 'center'; c.fillStyle = '#3A2600'; c.font = '700 30px SG, Inter, sans-serif'; c.fillText('100%', mx, my + 6);
      c.font = '700 13px Inter, sans-serif'; c.fillText('ACERTOS', mx, my + 26); c.textAlign = 'left';
      c.fillStyle = '#CDBFE6'; c.font = '400 24px Inter, sans-serif'; c.fillText((o.usado != null ? 'em ' + mmss(o.usado) + ' · ' : '') + 'nota de corte ' + o.corte, 64, 498);
      c.fillStyle = '#FFFFFF'; c.font = '700 25px Inter, sans-serif'; c.fillText('Tem prova grátis todo dia:', 64, 546);
      c.fillStyle = '#FFE38A'; c.font = '400 23px Inter, sans-serif'; c.fillText('tsvini.github.io/flowdesk/vida-de-qa/ctfl', 64, 578);
    });
  }
  function desenhaCartao(cv, o) {
    if (o.ouro) return desenhaOuro(cv, o);
    var c = cv.getContext('2d'), W = 1200, H = 627, ouro = !!o.ouro, destaque = ouro ? '#F5B81C' : '#2EE07A';
    var fontes = document.fonts ? Promise.all(['700 64px SG', '700 110px SG', '700 28px Inter', '600 44px Inter', '400 26px Inter'].map(function (x) { return document.fonts.load(x, 'Passei 0123456789'); })).catch(function () { }) : Promise.resolve();
    return Promise.all([fontes, carrega('../img/icon.png'), carrega('../img/vini_envelope2.webp')]).then(function (rs) {
      var icon = rs[1], vini = rs[2];
      c.fillStyle = ouro ? '#170C14' : '#12061F'; c.fillRect(0, 0, W, H);
      var g = c.createRadialGradient(260, 170, 0, 260, 170, 660); g.addColorStop(0, ouro ? 'rgba(245,184,28,.34)' : 'rgba(139,92,246,.5)'); g.addColorStop(1, 'rgba(139,92,246,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      var g2 = c.createRadialGradient(1000, 600, 0, 1000, 600, 560); g2.addColorStop(0, ouro ? 'rgba(139,92,246,.35)' : 'rgba(46,224,122,.22)'); g2.addColorStop(1, 'rgba(46,224,122,0)'); c.fillStyle = g2; c.fillRect(0, 0, W, H);
      c.fillStyle = ouro ? 'rgba(255,224,138,.08)' : 'rgba(212,196,255,.07)'; for (var x = 20; x < W; x += 28) for (var y = 20; y < H; y += 28) c.fillRect(x, y, 2, 2);
      if (ouro) { c.lineWidth = 6; c.strokeStyle = 'rgba(245,184,28,.75)'; c.strokeRect(14, 14, W - 28, H - 28); c.lineWidth = 1.5; c.strokeStyle = 'rgba(245,184,28,.4)'; c.strokeRect(26, 26, W - 52, H - 52); }
      if (vini) {
        // a arte do Vini tem fundo próprio: num canvas à parte, as bordas de cima e da esquerda ficam transparentes
        var t = document.createElement('canvas'); t.width = 510; t.height = 510; var tc = t.getContext('2d');
        tc.drawImage(vini, 0, 0, 510, 510); tc.globalCompositeOperation = 'destination-in';
        var gl = tc.createLinearGradient(0, 0, 170, 0); gl.addColorStop(0, 'rgba(0,0,0,0)'); gl.addColorStop(1, 'rgba(0,0,0,1)'); tc.fillStyle = gl; tc.fillRect(0, 0, 510, 510);
        var gt = tc.createLinearGradient(0, 0, 0, 130); gt.addColorStop(0, 'rgba(0,0,0,0)'); gt.addColorStop(1, 'rgba(0,0,0,1)'); tc.fillStyle = gt; tc.fillRect(0, 0, 510, 510);
        c.drawImage(t, 690, ouro ? 103 : 117);
      }
      if (icon) c.drawImage(icon, 60, 50, 46, 46);
      c.textBaseline = 'middle'; c.fillStyle = '#F5F0FF'; c.font = '700 28px Inter, sans-serif'; c.fillText('FlowDesk · Sala de Prova', 120, 74);
      c.font = '600 22px Inter, sans-serif'; var chip = 'Simulado CTFL 4.0', cw = c.measureText(chip).width + 36;
      pill(c, 60, 120, cw, 44, 22, ouro ? 'rgba(245,184,28,.16)' : 'rgba(139,92,246,.24)', ouro ? 'rgba(245,184,28,.6)' : 'rgba(212,196,255,.5)'); c.fillStyle = ouro ? '#FFE08A' : '#D4C4FF'; c.fillText(chip, 78, 143);
      c.textBaseline = 'alphabetic'; c.fillStyle = '#FFFFFF'; c.font = '700 62px SG, Inter, sans-serif';
      c.fillText(ouro ? 'Gabaritei o simulado' : 'Passei no simulado', 58, 252); c.fillText('do CTFL 4.0', 58, 320);
      c.fillStyle = destaque; c.font = '700 112px SG, Inter, sans-serif'; var n = String(o.acertos); c.fillText(n, 56, 452);
      var nw = c.measureText(n).width; c.fillStyle = ouro ? '#FFE08A' : '#D4C4FF'; c.font = '600 44px Inter, sans-serif'; c.fillText('de ' + o.total, 56 + nw + 16, 452);
      var fimx = 56 + nw + 16 + c.measureText('de ' + o.total).width;
      c.fillStyle = '#AFA2CC'; c.font = '400 26px Inter, sans-serif'; c.fillText((o.usado != null ? 'em ' + mmss(o.usado) + ' · ' : '') + 'nota de corte ' + o.corte, 60, 500);
      // o carimbo
      var selo = ouro ? 'Gabaritou' : 'Aprovado';
      c.save(); c.translate(Math.max(fimx + 40, 400), 392); c.rotate(-0.1);
      c.font = '700 38px SG, Inter, sans-serif'; var sw = c.measureText(selo).width + 44;
      pill(c, 0, 0, sw, 64, 12, ouro ? 'rgba(245,184,28,.12)' : 'rgba(46,224,122,.1)', destaque, 4); c.fillStyle = destaque; c.textBaseline = 'middle'; c.fillText(selo, 22, 34); c.restore();
      c.textBaseline = 'alphabetic'; c.fillStyle = '#FFFFFF'; c.font = '700 26px Inter, sans-serif'; c.fillText('Tem prova grátis todo dia:', 60, 558);
      c.fillStyle = ouro ? '#FFE08A' : '#D4C4FF'; c.font = '400 24px Inter, sans-serif'; c.fillText('tsvini.github.io/flowdesk/vida-de-qa/ctfl', 60, 594);
    });
  }
  // o cartão de inscrição: o número grande, o nome e o Vini fiscal
  function desenhaCarteira(cv, num, nome) {
    var c = cv.getContext('2d'), W = 1200, H = 675;
    var fontes = document.fonts ? Promise.all(['700 88px SG', '700 40px SG', '700 27px Inter', '600 24px Inter', '400 23px Inter'].map(function (x) { return document.fonts.load(x, 'VINI 0123456789ç'); })).catch(function () { }) : Promise.resolve();
    return Promise.all([fontes, carrega('../img/icon.png'), carrega('../img/vini_fiscal.webp')]).then(function (rs) {
      var icon = rs[1], vini = rs[2];
      c.save(); c.clearRect(0, 0, W, H); pill(c, 0, 0, W, H, 36, '#160A29'); c.clip();
      var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#35196A'); g.addColorStop(0.55, '#1C0D36'); g.addColorStop(1, '#12061F'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (vini) {
        // a foto 3x4 some pra dentro do cartão: borda da esquerda e de baixo transparentes
        var t = document.createElement('canvas'); t.width = 540; t.height = H; var tc = t.getContext('2d');
        tc.drawImage(vini, 60, 120, 966, 966 * H / 540, 0, 0, 540, H); tc.globalCompositeOperation = 'destination-in';
        var gl = tc.createLinearGradient(0, 0, 210, 0); gl.addColorStop(0, 'rgba(0,0,0,0)'); gl.addColorStop(1, 'rgba(0,0,0,1)'); tc.fillStyle = gl; tc.fillRect(0, 0, 540, H);
        c.drawImage(t, W - 540, 0);
      }
      // a faixa de cima e o fundo da numeração
      if (icon) c.drawImage(icon, 60, 52, 46, 46);
      c.textBaseline = 'middle'; c.fillStyle = '#F5F0FF'; c.font = '700 27px Inter, sans-serif'; c.fillText('FlowDesk · Sala de Prova', 122, 76);
      c.textBaseline = 'alphabetic'; c.fillStyle = '#D4C4FF'; c.font = '600 24px Inter, sans-serif'; c.fillText('Cartão de inscrição', 60, 186);
      c.fillStyle = '#FFFFFF'; var tam = 46; do { c.font = '700 ' + tam + 'px SG, Inter, sans-serif'; tam -= 2; } while (c.measureText(nome || 'Candidato do CTFL 4.0').width > 560 && tam > 24);
      c.fillText(nome || 'Candidato do CTFL 4.0', 58, 240);
      c.fillStyle = '#D4C4FF'; c.font = '600 24px Inter, sans-serif'; c.fillText('Número', 60, 326);
      pill(c, 58, 346, 592, 116, 20, 'rgba(18,6,31,.72)', 'rgba(255,214,82,.75)', 3);
      var foil = c.createLinearGradient(60, 350, 700, 480); foil.addColorStop(0, '#FFF6C9'); foil.addColorStop(0.4, '#FFD452'); foil.addColorStop(0.7, '#F5B81C'); foil.addColorStop(1, '#FFE38A');
      c.fillStyle = foil; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 60px Inter, sans-serif'; c.fillText(num, 354, 407); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillStyle = '#CDBFE6'; c.font = '400 23px Inter, sans-serif'; c.fillText('Abre a sua coleção em qualquer navegador:', 60, 542);
      c.fillStyle = '#FFFFFF'; c.font = '700 23px Inter, sans-serif'; c.fillText('tsvini.github.io/flowdesk/vida-de-qa/ctfl', 60, 576);
      c.fillStyle = '#AFA2CC'; c.font = '400 20px Inter, sans-serif'; c.fillText('Este número é só seu. Não compartilhe.', 60, 620);
      c.restore(); pill(c, 2, 2, W - 4, H - 4, 35, null, 'rgba(167,139,250,.6)', 4);
    });
  }
  function baixaCanvas(cv, nome) {
    var baixa = function (href) { var x = document.createElement('a'); x.href = href; x.download = nome; document.body.appendChild(x); x.click(); x.remove(); };
    if (cv.toBlob) cv.toBlob(function (b) { var u = URL.createObjectURL(b); baixa(u); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }, 'image/png'); else baixa(cv.toDataURL('image/png'));
  }
  function ligaCartao(cv, bt, a, o) {
    var link = 'https://tsvini.github.io/flowdesk/vida-de-qa/ctfl/', tempo = o.usado != null ? ' em ' + mmss(o.usado) : '';
    var txt = (o.ouro ? 'Gabaritei o simulado do CTFL 4.0 da Sala de Prova do FlowDesk: ' + o.acertos + ' de ' + o.total + tempo + ' 🏆' : 'Passei no simulado do CTFL 4.0 da Sala de Prova do FlowDesk: ' + o.acertos + ' de ' + o.total + tempo + ' (a nota de corte é ' + o.corte + ') ✅') +
      '\n\nÉ um simulado, não a prova oficial: 40 questões na divisão da prova do ISTQB, 60 minutos, e as questões mudam a cada vez.\n\nTem uma prova grátis por dia, se quiser tentar:\n' + link + '?origem=linkedin-ctfl\n\n#CTFL #ISTQB #QA #testedesoftware';
    a.href = 'https://www.linkedin.com/feed/?shareActive=true&text=' + encodeURIComponent(txt);
    bt.onclick = function () {
      baixaCanvas(cv, o.ouro ? 'simulado-ctfl-gabaritou.png' : 'simulado-ctfl-aprovado.png');
    };
  }

  // ---------- contador de visitas (o mesmo do site dos cursos: sem cookie, só o dia, a página e de onde veio) ----------
  (function () {
    var V = 'https://flowdesk-visitas.tsvini111.workers.dev', origem = '', nova = true;
    if (qs.get('api') === 'local') return;
    try { origem = sessionStorage.getItem('fd_origem') || ''; nova = !sessionStorage.getItem('fd_visita_' + location.pathname); } catch (e) { }
    if (!nova) return;
    if (!origem) { try { origem = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { } if (qs.get('origem')) origem = qs.get('origem'); if (origem === location.hostname) origem = 'flowdesk'; }
    var feito = false, ev = ['scroll', 'pointerdown', 'keydown', 'touchstart'];
    function vai() { if (feito) return; feito = true; try { sessionStorage.setItem('fd_visita_' + location.pathname, '1'); if (!sessionStorage.getItem('fd_origem')) sessionStorage.setItem('fd_origem', origem); } catch (e) { } try { fetch(V + '/v', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ p: location.pathname, r: origem, w: navigator.webdriver ? 1 : 0 }) }).catch(function () { }); } catch (e) { } }
    ev.forEach(function (x) { addEventListener(x, vai, { once: true, passive: true }); }); setTimeout(vai, 8000);
  })();

  function ajustaTopo() { document.documentElement.style.setProperty('--topo', $('.topo').offsetHeight + 'px'); }
  poeAviso();
  addEventListener('resize', ajustaTopo); new ResizeObserver(ajustaTopo).observe($('.topo'));
  carregaEu();
})();
