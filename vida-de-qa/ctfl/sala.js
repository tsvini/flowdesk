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
  var L = 'ABCD';
  var CAPS = { 1: 'Fundamentos de teste', 2: 'Teste ao longo do ciclo de vida', 3: 'Teste estático', 4: 'Análise e modelagem de teste', 5: 'Gerenciamento das atividades de teste', 6: 'Ferramentas de teste' };
  var sess = LS.get('fd:ctfl:sessao'), eu = null, P = null, tic = null;

  function aviso(t) { var e = $('#sToast'); e.textContent = t; e.classList.add('on'); clearTimeout(aviso.t); aviso.t = setTimeout(function () { e.classList.remove('on'); }, 3500); }
  function pede(rota, corpo) {
    var b = Object.assign({}, sess ? { t: sess.t } : {}, corpo || {});
    return fetch(API + rota, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 401 && sess && rota.indexOf('/conta/') < 0) { sess = null; LS.del('fd:ctfl:sessao'); } return { s: r.status, j: j }; }); })
      .catch(function () { return { s: 0, j: { erro: 'Sem conexão com o servidor. Tente de novo.' } }; });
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
  function carregaEu() { return pede('/ctfl/eu').then(function (r) { eu = r.s === 200 ? r.j : { conta: false, acesso: false, gratis: false, erro: r.j.erro }; desenhaInicio(); }); }
  function desenhaConta() {
    var c = $('#sConta');
    if (sess) c.innerHTML = '<b>' + esc(sess.email) + '</b>' + (eu && eu.acesso ? '<span class="tag ok">cartão ativo</span>' : '<span class="tag">sem cartão</span>') + '<button type="button" class="link" id="cSair">Sair</button>';
    else c.innerHTML = '<button type="button" class="btn sec peq" id="cEntrar">Entrar</button>';
    var s = $('#cSair'); if (s) s.onclick = function () { sess = null; LS.del('fd:ctfl:sessao'); carregaEu(); };
    var e = $('#cEntrar'); if (e) e.onclick = function () { abreConta('entrar'); };
  }
  function desenhaInicio() {
    desenhaConta();
    var a = $('#sAcoes'), av = $('#sAviso'), h = []; av.hidden = true;
    var salva = SS.get('fd:ctfl:prova');
    if (salva && !salva.fim) h.push('<button type="button" class="btn" data-acao="continuar">Continuar a prova</button>');
    if (eu && eu.acesso) { h.push('<button type="button" class="btn" data-acao="prova">Começar uma prova</button>', '<button type="button" class="btn sec" data-acao="estudo">Modo estudo</button>'); }
    else {
      if (eu && eu.gratis) h.push('<button type="button" class="btn" data-acao="prova">Fazer a prova grátis da semana</button>');
      else if (eu && !eu.erro) { av.textContent = 'Sua prova grátis desta semana já foi feita. A próxima libera na segunda, ' + dmy(eu.proxima) + '. Com o cartão de acesso, as provas não têm limite.'; av.hidden = false; }
      if (sess) h.push('<button type="button" class="btn sec" data-acao="cartao">Ativar o cartão de acesso</button>');
      else h.push('<button type="button" class="btn sec" data-acao="entrar">Tenho o cartão: entrar</button>');
    }
    if (eu && eu.erro) { av.textContent = eu.erro; av.hidden = false; }
    a.innerHTML = h.join('');
    // o fecho da página repete só o botão principal
    $('#sAcoes2').innerHTML = h[0] || '';
    document.querySelectorAll('#sAcoes [data-acao], #sAcoes2 [data-acao]').forEach(function (b) {
      b.onclick = function () {
        var x = b.dataset.acao;
        if (x === 'continuar') { P = salva; abreProva(); }
        if (x === 'prova' || x === 'estudo') comeca(x, b);
        if (x === 'cartao') abre('#mCartao');
        if (x === 'entrar') abreConta('entrar');
      };
    });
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
  function abre(id) { $(id).hidden = false; var i = $(id).querySelector('input'); if (i) setTimeout(function () { i.focus(); }, 30); }
  document.querySelectorAll('.modal').forEach(function (m) {
    m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('[data-fecha]')) m.hidden = true; });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.querySelectorAll('.modal').forEach(function (m) { m.hidden = true; }); });
  var modoConta = 'entrar';
  function abreConta(m) {
    modoConta = m; $('#cTit').textContent = m === 'criar' ? 'Criar conta' : 'Entrar';
    $('#cBtn').textContent = m === 'criar' ? 'Criar conta' : 'Entrar';
    $('#cTroca').textContent = m === 'criar' ? 'Já tenho conta: entrar' : 'Não tenho conta: criar agora';
    $('#cSenha').autocomplete = m === 'criar' ? 'new-password' : 'current-password';
    $('#cErro').hidden = true; abre('#mConta');
  }
  $('#cTroca').onclick = function () { abreConta(modoConta === 'criar' ? 'entrar' : 'criar'); };
  $('#fConta').addEventListener('submit', function (e) {
    e.preventDefault();
    var em = $('#cEmail').value.trim(), se = $('#cSenha').value, er = $('#cErro'), bt = $('#cBtn');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { er.textContent = 'Confira o e-mail.'; er.hidden = false; return; }
    if (se.length < 6) { er.textContent = 'A senha tem no mínimo 6 caracteres.'; er.hidden = false; return; }
    bt.disabled = true;
    chaveDe(em, se).then(function (k) { return pede(modoConta === 'criar' ? '/conta/criar' : '/conta/entrar', { email: em, chave: k }); }).then(function (r) {
      bt.disabled = false;
      if (r.j && r.j.token) { sess = { t: r.j.token, email: em.toLowerCase() }; LS.set('fd:ctfl:sessao', sess); $('#mConta').hidden = true; $('#cSenha').value = ''; carregaEu().then(function () { aviso(eu && eu.acesso ? 'Pronto, seu cartão está ativo.' : 'Pronto, você entrou.'); }); }
      else { er.textContent = (r.j && r.j.erro) || 'Não deu certo. Tente de novo.'; er.hidden = false; }
    });
  });
  $('#fCartao').addEventListener('submit', function (e) {
    e.preventDefault();
    var er = $('#kErro'); er.hidden = true;
    pede('/ctfl/ativar', { codigo: $('#kCod').value }).then(function (r) {
      if (r.j && r.j.ok) { $('#mCartao').hidden = true; carregaEu().then(function () { aviso('Cartão ativado. Sua conta está liberada.'); }); }
      else { er.textContent = (r.j && r.j.erro) || 'Não deu certo. Tente de novo.'; er.hidden = false; }
    });
  });

  // ---------- a prova ----------
  function comeca(modo, bt) {
    bt.disabled = true;
    pede('/ctfl/prova', { modo: modo }).then(function (r) {
      bt.disabled = false;
      if (r.s !== 200) { aviso((r.j && r.j.erro) || 'Não consegui montar a prova.'); return carregaEu(); }
      P = { id: r.j.id, modo: r.j.modo, acesso: r.j.acesso, qs: r.j.questoes, tempo: r.j.tempo, corte: r.j.corte, resp: r.j.questoes.map(function () { return null; }), rev: r.j.questoes.map(function () { return false; }), est: {}, i: 0, inicio: Date.now(), fim: false };
      salva(); abreProva();
    });
  }
  function salva() { SS.set('fd:ctfl:prova', P); }
  function abreProva() {
    tela('#sProva');
    $('#pEntregar').innerHTML = P.modo === 'estudo' ? 'Terminar<span class="lg">o estudo</span>' : 'Entregar<span class="lg">prova</span>';
    clearInterval(tic);
    $('#pFolha').open = window.innerWidth > 1000;
    if (P.modo === 'prova') { tic = setInterval(relogio, 500); relogio(); } else { $('#pRelogio').textContent = 'modo estudo'; $('#pRelogio').classList.remove('pouco'); }
    $('#pRelogio').classList.toggle('estudo', P.modo === 'estudo');
    mostra(P.i || 0);
  }
  function relogio() {
    var resta = P.tempo - (Date.now() - P.inicio) / 1000, r = $('#pRelogio');
    r.textContent = mmss(resta); r.classList.toggle('pouco', resta < 300);
    if (resta <= 0) { clearInterval(tic); aviso('O tempo acabou. A prova foi entregue.'); entrega(); }
  }
  function mostra(i) {
    P.i = i; salva();
    var q = P.qs[i], est = P.est[q.n];
    $('#pCont').innerHTML = '<span class="lg">Questão </span>' + (i + 1) + '<span class="lg"> de </span><span class="sm"> / </span>' + P.qs.length;
    var feitas = P.resp.filter(function (x) { return x != null; }).length;
    $('#pProg').style.width = (100 * feitas / P.qs.length) + '%';
    $('#pResp').textContent = feitas + ' de ' + P.qs.length;
    var h = '<p class="q-n">Questão ' + (i + 1) + '</p><p class="enun">' + esc(q.q) + '</p><div class="alts">' + q.alt.map(function (t, j) {
      var cl = 'alt' + (P.resp[i] === j ? ' marcada' : '') + (est ? (j === est.certa ? ' certa' : (P.resp[i] === j ? ' errada' : '')) : '');
      return '<button type="button" class="' + cl + '" data-j="' + j + '"' + (est ? ' disabled' : '') + '><span class="l">' + L[j] + '</span><span>' + esc(t) + '</span>' + (est ? '<span class="pq">' + esc(est.pq[j]) + '</span>' : '') + '</button>';
    }).join('') + '</div>' + (est ? viniHTML(est, true) : '');
    $('#pQuestao').innerHTML = h;
    $('#pQuestao').querySelectorAll('.alt').forEach(function (b) { b.onclick = function () { responde(i, +b.dataset.j); }; });
    $('#pRev').checked = !!P.rev[i];
    $('#pAnt').disabled = i === 0; $('#pProx').disabled = i === P.qs.length - 1;
    grade();
    // a questão nova aparece inteira, logo abaixo da barra do cronômetro
    var topo = $('.topo').offsetHeight + $('.barra').offsetHeight + 24, y = $('#pQuestao').getBoundingClientRect().top + window.scrollY - topo;
    if (window.scrollY > y) window.scrollTo(0, Math.max(0, y));
  }
  function responde(i, j) {
    P.resp[i] = j; salva();
    if (P.modo === 'estudo') {
      var q = P.qs[i];
      pede('/ctfl/resp', { id: P.id, n: q.n, r: j }).then(function (r) { if (r.s === 200) { P.est[q.n] = r.j; salva(); mostra(i); } else aviso((r.j && r.j.erro) || 'Não consegui corrigir agora.'); });
    } else mostra(i);
  }
  function grade() {
    // a folha de respostas: uma linha por questão, com as bolinhas A, B, C e D
    $('#pGrade').innerHTML = P.qs.map(function (q, i) {
      var r = P.resp[i], st = r != null ? 'respondida, letra ' + L[r] : 'em branco';
      return '<button type="button" data-i="' + i + '" class="' + (P.rev[i] ? 'rev' : '') + (i === P.i ? ' atual' : '') + '" aria-label="Questão ' + (i + 1) + ', ' + st + (P.rev[i] ? ', marcada pra revisar' : '') + '"' + (i === P.i ? ' aria-current="true"' : '') + '><span class="n">' + String(i + 1).padStart(2, '0') + '</span>' +
        [0, 1, 2, 3].map(function (j) { return '<span class="b' + (r === j ? ' on' : '') + '">' + L[j] + '</span>'; }).join('') + '</button>';
    }).join('');
    $('#pGrade').querySelectorAll('button').forEach(function (b) { b.onclick = function () { mostra(+b.dataset.i); }; });
  }
  $('#pAnt').onclick = function () { if (P.i > 0) mostra(P.i - 1); };
  $('#pProx').onclick = function () { if (P.i < P.qs.length - 1) mostra(P.i + 1); };
  $('#pRev').onchange = function () { P.rev[P.i] = this.checked; salva(); grade(); };
  $('#pEntregar').onclick = function () {
    var resp = P.resp.filter(function (x) { return x != null; }).length, br = P.qs.length - resp, rv = P.rev.filter(Boolean).length;
    $('#eTxt').textContent = 'Você respondeu ' + resp + ' de ' + P.qs.length + '.' + (br ? ' ' + br + (br === 1 ? ' está em branco' : ' estão em branco') + ' e conta' + (br === 1 ? '' : 'm') + ' como erro.' : '') + (rv ? ' ' + rv + ' marcada' + (rv === 1 ? '' : 's') + ' pra revisar.' : '');
    abre('#mEntrega');
  };
  $('#eSim').onclick = function () { $('#mEntrega').hidden = true; entrega(); };
  function entrega() {
    if (P.fim) return; P.fim = true; clearInterval(tic); salva();
    var usado = Math.min(P.tempo, (Date.now() - P.inicio) / 1000);
    pede('/ctfl/fim', { id: P.id, respostas: P.resp }).then(function (r) {
      if (r.s !== 200) { P.fim = false; salva(); aviso((r.j && r.j.erro) || 'Não consegui corrigir. Tente entregar de novo.'); return; }
      SS.del('fd:ctfl:prova'); resultado(r.j, usado);
    });
  }

  // ---------- resultado ----------
  function viniHTML(x, curto) {
    var ref = x.sec ? '<span class="ref">Programa CTFL 4.0, seção ' + esc(x.sec) + (x.lo ? ' (' + esc(x.lo) + ')' : '') + '</span>' : '';
    return '<div class="vini"><img src="../img/vini_caderno2.webp" alt="" loading="lazy"><div class="balao"><b>Vini:</b> ' + esc(x.vini || '') + ref + '</div></div>';
  }
  function resultado(R, usado) {
    tela('#sRes');
    var ok = R.aprovado, falta = R.corte - R.acertos, prova = P;
    // o anel: os acertos sobre as 40, com o risco dourado na nota de corte
    var C = 2 * Math.PI * 88, fr = R.acertos / R.total, corte = R.corte / R.total, cor = ok ? '#2EE07A' : '#A78BFA';
    var anel = '<div class="anel" role="img" aria-label="' + R.acertos + ' acertos de ' + R.total + '"><svg viewBox="0 0 200 200" aria-hidden="true">' +
      '<circle cx="100" cy="100" r="88" fill="none" stroke="#2E1C4A" stroke-width="14"/>' +
      '<circle cx="100" cy="100" r="88" fill="none" stroke="' + cor + '" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + (C * fr).toFixed(1) + ' ' + C.toFixed(1) + '" style="filter:drop-shadow(0 0 6px ' + cor + ')"/>' +
      '<line x1="' + (100 + 74 * Math.cos(2 * Math.PI * corte)).toFixed(1) + '" y1="' + (100 + 74 * Math.sin(2 * Math.PI * corte)).toFixed(1) + '" x2="' + (100 + 102 * Math.cos(2 * Math.PI * corte)).toFixed(1) + '" y2="' + (100 + 102 * Math.sin(2 * Math.PI * corte)).toFixed(1) + '" stroke="#F5B81C" stroke-width="4" stroke-linecap="round"/>' +
      '</svg><div class="n"><b>' + R.acertos + '</b><span>de ' + R.total + '</span></div></div>';
    var h = '<section class="boletim' + (ok ? ' ok' : '') + '">' + anel + '<div>' +
      '<p class="tipo">' + (prova.modo === 'estudo' ? 'Modo estudo' : 'Resultado da prova') + '</p>' +
      '<span class="carimbo ' + (ok ? 'ok' : 'nao') + '">' + (ok ? 'Aprovado' : 'Ainda não') + '</span>' +
      '<h1>' + (ok ? 'Passou da nota de corte de ' + R.corte + ' acertos' : 'Faltaram ' + falta + (falta === 1 ? ' acerto' : ' acertos') + ' pra nota de corte de ' + R.corte) + '</h1>' +
      '<p class="mini">' + (prova.modo === 'prova' ? 'Tempo usado: ' + mmss(usado) + ' de 60:00. ' : '') + 'O risco dourado no anel marca a nota de corte.</p></div>' +
      '<img src="../img/' + (ok ? 'vini_envelope2.webp' : 'vini_pensando.webp') + '" alt=""></section>';
    h += '<h2>Resultado por capítulo</h2><div class="caps">' + Object.keys(R.caps).sort().map(function (c) {
      var x = R.caps[c], p = Math.round(100 * x.certas / x.total);
      return '<div class="cap"><span>' + c + '. ' + esc(CAPS[c]) + '</span><span class="trilho"><i class="' + (p >= 65 ? 'ok' : '') + '" style="width:' + p + '%"></i></span><b>' + x.certas + '/' + x.total + '</b></div>';
    }).join('') + '</div><p class="mini">O risco dourado marca 65% de acerto, a mesma régua da prova. A barra fica verde quando o capítulo passa dele.</p>';
    if (!R.acesso) h += '<div class="cta"><div><h2>Quer saber por que errou?</h2><p>Com o cartão de acesso, o Vini explica cada questão: por que a certa é a certa, por que cada errada está errada e qual seção do programa reler. E as provas não têm limite.</p><p class="mini">O código do cartão vem na mensagem de boas-vindas do curso de simulados na Udemy.</p></div>' +
      '<div class="cartao-ac" aria-hidden="true"><span class="ca-holo"></span><span class="ca-topo"><img src="../img/icon.png" alt=""><b>FlowDesk</b></span><span class="ca-chip"></span><span class="ca-nome">Cartão de acesso</span><span class="ca-sub">Sala de Prova · CTFL 4.0</span></div></div>';
    h += '<h2>Revisão das questões</h2><div class="filtro"><button type="button" class="on" data-f="todas">Todas</button><button type="button" data-f="nao">Só as erradas</button><button type="button" data-f="ok">Só as certas</button></div><div class="revisao">' + R.itens.map(function (it, i) {
      var q = prova.qs[i];
      return '<div class="item ' + (it.certo ? 'ok' : 'nao') + '" data-ok="' + (it.certo ? 1 : 0) + '"><h3>Questão ' + it.n + ' · ' + esc(CAPS[it.cap]) + ' · ' + (it.certo ? 'acertou' : (it.resposta == null ? 'em branco' : 'errou')) + '</h3><p class="enun">' + esc(q.q) + '</p><div class="alts">' +
        q.alt.map(function (t, j) { var cl = 'alt' + (j === it.certa ? ' certa' : (j === it.resposta ? ' errada' : '')); return '<div class="' + cl + '"><span class="l">' + L[j] + '</span><span>' + esc(t) + '</span>' + (it.pq ? '<span class="pq">' + esc(it.pq[j]) + '</span>' : '') + '</div>'; }).join('') +
        '</div>' + (it.vini ? viniHTML(it) : (it.sec ? '<span class="ref">Programa CTFL 4.0, seção ' + esc(it.sec) + '</span>' : '')) + '</div>';
    }).join('') + '</div>';
    h += '<p class="acoes" style="margin-top:24px">' + (R.acesso ? '<button type="button" class="btn" id="rDe">Fazer outra prova</button> ' : '') + '<button type="button" class="btn sec" id="rVolta">Voltar ao início</button></p>';
    $('#sRes').innerHTML = h;
    $('#sRes').querySelectorAll('[data-f]').forEach(function (b) {
      b.onclick = function () {
        $('#sRes').querySelectorAll('[data-f]').forEach(function (x) { x.classList.toggle('on', x === b); });
        $('#sRes').querySelectorAll('.item').forEach(function (it) { it.hidden = b.dataset.f !== 'todas' && (b.dataset.f === 'ok') !== (it.dataset.ok === '1'); });
      };
    });
    $('#rVolta').onclick = function () { carregaEu(); tela('#sInicio'); };
    var de = $('#rDe'); if (de) de.onclick = function () { comeca('prova', de); };
    P = null;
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
  addEventListener('resize', ajustaTopo); new ResizeObserver(ajustaTopo).observe($('.topo'));
  carregaEu();
})();
