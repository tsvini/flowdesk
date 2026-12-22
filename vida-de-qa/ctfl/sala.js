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
  // a prova em andamento fica no navegador: fechar a aba sem querer não perde a prova (nem a grátis da semana)
  var KP = 'fd:ctfl:prova';
  (function () { var velha = SS.get(KP); if (velha && !LS.get(KP)) LS.set(KP, velha); SS.del(KP); })();
  var HIST = 'fd:ctfl:historico';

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
    var salva = LS.get(KP);
    if (salva && !salva.fim) h.push('<button type="button" class="btn" data-acao="continuar">Continuar a prova</button>');
    if (eu && eu.acesso) { h.push('<button type="button" class="btn" data-acao="prova">Começar uma prova</button>', '<button type="button" class="btn sec" data-acao="estudo">Modo estudo</button>'); }
    else {
      if (eu && eu.gratis) h.push('<button type="button" class="btn" data-acao="prova">Fazer a prova grátis da semana</button>');
      else if (eu && !eu.erro) { av.textContent = 'Sua prova grátis desta semana já foi feita. A próxima libera na segunda, ' + dmy(eu.proxima) + '. Com o cartão de acesso, as provas não têm limite.'; av.hidden = false; }
      if (sess) h.push('<button type="button" class="btn sec" data-acao="cartao">Ativar o cartão de acesso</button>');
      else h.push('<button type="button" class="btn sec" data-acao="entrar">Tenho o cartão: entrar</button>');
    }
    if (eu && eu.premio) h.push('<button type="button" class="btn sec premio-bt" data-acao="premio">Meu prêmio</button>');
    if (eu && eu.erro) { av.textContent = eu.erro; av.hidden = false; }
    a.innerHTML = h.join('');
    // o fecho da página repete só o botão principal
    $('#sAcoes2').innerHTML = h[0] || '';
    document.querySelectorAll('#sAcoes [data-acao], #sAcoes2 [data-acao]').forEach(function (b) {
      b.onclick = function () {
        var x = b.dataset.acao;
        if (x === 'continuar') { P = salva; abreProva(); }
        if (x === 'prova') regras(b);
        if (x === 'estudo') comeca(x, b);
        if (x === 'premio') abrePremio();
        if (x === 'cartao') abre('#mCartao');
        if (x === 'entrar') abreConta('entrar');
      };
    });
  }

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
      if (r.j && r.j.token) { sess = { t: r.j.token, email: em.toLowerCase() }; LS.set('fd:ctfl:sessao', sess); $('#mConta').hidden = true; $('#cSenha').value = ''; carregaEu().then(function () { aviso(eu && eu.acesso ? 'Pronto, seu cartão está ativo.' : 'Pronto, você entrou.'); botaoGiro(); }); }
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
        var feitas = P.resp.filter(function (x) { return x != null; }).length, rv = P.rev.filter(Boolean).length;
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
  function responde(i, j) {
    P.resp[i] = j; salva();
    if (P.modo === 'estudo') {
      var q = P.qs[i];
      pede('/ctfl/resp', { id: P.id, n: q.n, r: j }).then(function (r) { if (r.s === 200) { P.est[q.n] = r.j; salva(); mostra(i); } else aviso((r.j && r.j.erro) || 'Não consegui corrigir agora.'); });
    } else {
      mostra(i);
      if (!P.falou.todas && P.resp.every(function (x) { return x != null; })) { P.falou.todas = 1; salva(); fala('Respondeu todas. Quando quiser, é só entregar.'); }
    }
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
  document.addEventListener('keydown', function (e) {
    if ($('#sProva').hidden || !P || P.fim || !$('#pFinal').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('.modal:not([hidden])') || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    var k = e.key.toLowerCase(), j = 'abcd'.indexOf(k);
    if (j < 0 && /^[1-4]$/.test(k)) j = +k - 1;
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
    var resp = P.resp.filter(function (x) { return x != null; }).length;
    $('#eTxt').textContent = 'Você respondeu ' + resp + ' de ' + P.qs.length + ' no modo estudo.';
    abre('#mEntrega');
  };
  // a revisão final: o resumo, a folha inteira e as listas do que está em branco e do que foi marcado
  function abreFinal() {
    $('.prova-g').hidden = true; $('#pFinal').hidden = false; $('#pEntregar').hidden = true;
    var resp = P.resp.filter(function (x) { return x != null; }).length, br = P.qs.length - resp, rv = P.rev.filter(Boolean).length;
    $('#fnResumo').innerHTML = '<span class="fn-c ok"><b>' + resp + '</b> respondidas</span><span class="fn-c' + (br ? ' br' : '') + '"><b>' + br + '</b> em branco</span><span class="fn-c' + (rv ? ' rv' : '') + '"><b>' + rv + '</b> marcadas pra revisar</span>';
    $('#fnGrade').innerHTML = P.qs.map(function (q, i) {
      var r = P.resp[i];
      return '<button type="button" data-i="' + i + '" class="' + (r == null ? 'br' : 'ok') + (P.rev[i] ? ' rv' : '') + '" aria-label="Questão ' + (i + 1) + ', ' + (r == null ? 'em branco' : 'letra ' + L[r]) + (P.rev[i] ? ', marcada pra revisar' : '') + '"><span>' + (i + 1) + '</span><b>' + (r == null ? '–' : L[r]) + '</b></button>';
    }).join('');
    var lista = function (tit, cl, idx) {
      if (!idx.length) return '';
      return '<h3 class="fn-t ' + cl + '">' + tit + '</h3><div class="fn-lista">' + idx.map(function (i) { var t = P.qs[i].q; return '<button type="button" data-i="' + i + '"><b>' + (i + 1) + '</b><span>' + esc(t.length > 120 ? t.slice(0, 118) + '…' : t) + '</span>' + (P.resp[i] != null ? '<i>' + L[P.resp[i]] + '</i>' : '') + '</button>'; }).join('') + '</div>';
    };
    var idx = P.qs.map(function (q, i) { return i; });
    $('#fnListas').innerHTML = lista('Em branco: conta como erro', 'br', idx.filter(function (i) { return P.resp[i] == null; })) + lista('Marcadas pra revisar', 'rv', idx.filter(function (i) { return P.rev[i]; }));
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
      LS.del(KP); resultado(r.j, usado);
    });
  }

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
    if (R.gabaritou) h += '<section class="roleta" id="rRoleta"><div class="ro-roda" id="rRoda"></div><div class="ro-tx"><h2>Você gabaritou. Gire a roleta!</h2><p>Um giro por conta, e o prêmio fica guardado nela: cartão dourado e um lugar no Hall, um cupom de desconto num curso ou a arte exclusiva do Vini.</p><div class="acoes" id="rGiroAcoes"></div><div id="rPremio" aria-live="polite"></div></div></section>';
    if (vitoria && !R.gabaritou) h += vitoriaHTML(R);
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
    if (!R.acesso) h += '<div class="cta"><div><h2>Quer saber por que errou?</h2><p>Com o cartão de acesso, o Vini explica cada questão: por que a certa é a certa, por que cada errada está errada e qual seção do programa reler. E as provas não têm limite.</p><p class="mini">O código do cartão vem na mensagem de boas-vindas do curso de simulados na Udemy.</p></div>' +
      '<div class="cartao-ac" aria-hidden="true"><span class="ca-holo"></span><span class="ca-topo"><img src="../img/icon.png" alt=""><b>FlowDesk</b></span><span class="ca-chip"></span><span class="ca-nome">Cartão de acesso</span><span class="ca-sub">Sala de Prova · CTFL 4.0</span></div></div>';
    // o gabarito: as 40 de uma vez (clicar leva à questão) e, embaixo, a revisão de cada uma
    var erradas = R.itens.filter(function (it) { return !it.certo; }).length;
    h += '<h2>Revisão das questões</h2><div class="gabarito">' + R.itens.map(function (it, i) {
      return '<a href="#rq' + it.n + '" class="' + (it.certo ? 'ok' : (it.resposta == null ? 'br' : 'nao')) + '" aria-label="Questão ' + it.n + ': ' + (it.certo ? 'acertou' : (it.resposta == null ? 'em branco' : 'errou')) + '">' + it.n + '</a>';
    }).join('') + '</div><div class="filtro"><button type="button" data-f="nao"' + (erradas ? ' class="on"' : '') + '>Só as erradas (' + erradas + ')</button><button type="button" data-f="ok">Só as certas (' + (R.total - erradas) + ')</button><button type="button" data-f="todas"' + (erradas ? '' : ' class="on"') + '>Todas</button></div><div class="revisao">' + R.itens.map(function (it, i) {
      var q = prova.qs[i];
      return '<div class="item ' + (it.certo ? 'ok' : 'nao') + '" id="rq' + it.n + '" data-ok="' + (it.certo ? 1 : 0) + '"' + (erradas && it.certo ? ' hidden' : '') + '><h3>Questão ' + it.n + ' · ' + esc(CAPS[it.cap]) + ' · ' + (it.certo ? 'acertou' : (it.resposta == null ? 'em branco' : 'errou')) + (prova.rev[i] ? ' · marcada pra revisar' : '') + '</h3><p class="enun">' + esc(q.q) + '</p><div class="alts">' +
        q.alt.map(function (t, j) { var cl = 'alt' + (j === it.certa ? ' certa' : (j === it.resposta ? ' errada' : '')); return '<div class="' + cl + '"><span class="l">' + L[j] + '</span><span>' + esc(t) + '</span>' + (it.pq ? '<span class="pq">' + esc(it.pq[j]) + '</span>' : '') + '</div>'; }).join('') +
        '</div>' + (it.vini ? viniHTML(it) : (it.sec ? '<span class="ref">Programa CTFL 4.0, seção ' + esc(it.sec) + '</span>' : '')) + '</div>';
    }).join('') + '</div>';
    h += '<p class="acoes" style="margin-top:24px">' + (R.acesso ? '<button type="button" class="btn" id="rDe">Fazer outra prova</button> ' : '') + '<button type="button" class="btn sec" id="rVolta">Voltar ao início</button></p>';
    $('#sRes').innerHTML = h;
    setTimeout(function () { var a = $('#sRes .arco'); if (a) a.setAttribute('stroke-dasharray', a.dataset.final); }, 80);
    if (vitoria && !R.gabaritou) ligaVitoria(R, usado);
    if (R.gabaritou) { ROLETA.prova = prova.id; ROLETA.usado = usado; ROLETA.R = R; $('#rRoda').innerHTML = rodaSVG(); botaoGiro(); }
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
    P = null;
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

  // ---------- a roleta de quem gabarita (o prêmio é sorteado no servidor; aqui a roda só mostra) ----------
  var PREMIOS = { dourado: { rot: ['Cartão', 'dourado'], cor: '#F5B81C', tx: '#3A2600' }, cupom: { rot: ['Cupom', 'de curso'], cor: '#8B5CF6', tx: '#FFFFFF' }, arte: { rot: ['Arte', 'do Vini'], cor: '#2EE07A', tx: '#06301A' } };
  var FATIAS = ['dourado', 'cupom', 'arte', 'dourado', 'cupom', 'arte'];
  var ROLETA = { prova: null, usado: null, girando: false };
  function rodaSVG() {
    var cx = 150, r = 140, s = '';
    FATIAS.forEach(function (k, i) {
      var a0 = (i * 60 - 90) * Math.PI / 180, a1 = ((i + 1) * 60 - 90) * Math.PI / 180, p = PREMIOS[k];
      s += '<path d="M' + cx + ' ' + cx + ' L' + (cx + r * Math.cos(a0)).toFixed(1) + ' ' + (cx + r * Math.sin(a0)).toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + (cx + r * Math.cos(a1)).toFixed(1) + ' ' + (cx + r * Math.sin(a1)).toFixed(1) + ' Z" fill="' + p.cor + '" stroke="#12061F" stroke-width="3"/>';
      s += '<text transform="rotate(' + (i * 60 + 30) + ' 150 150)" x="150" y="62" text-anchor="middle" fill="' + p.tx + '" font-family="SG, Inter, sans-serif" font-weight="700" font-size="15">' + p.rot.map(function (w, n) { return '<tspan x="150" dy="' + (n ? 17 : 0) + '">' + w + '</tspan>'; }).join('') + '</text>';
    });
    return '<div class="roda"><span class="ponteiro"></span><div class="giro"><svg viewBox="0 0 300 300">' + s + '<circle cx="150" cy="150" r="146" fill="none" stroke="rgba(212,196,255,.6)" stroke-width="4"/></svg></div><img class="miolo" src="../img/vini_fiscal_rosto.webp" alt=""></div>';
  }
  function botaoGiro() {
    var a = $('#rGiroAcoes'); if (!a) return;
    if (eu && eu.premio) { a.innerHTML = ''; mostraPremioEm($('#rPremio'), true); return; }
    if (!sess) { a.innerHTML = '<button type="button" class="btn" id="rEntrarGiro">Entrar pra girar</button>'; $('#rEntrarGiro').onclick = function () { abreConta('criar'); }; $('#rPremio').innerHTML = '<p class="mini">O prêmio fica guardado na sua conta. Sem conta? Dá pra criar agora, leva um minuto.</p>'; return; }
    a.innerHTML = '<button type="button" class="btn ouro" id="rGirar">Girar a roleta</button>'; $('#rPremio').innerHTML = '';
    $('#rGirar').onclick = girar;
  }
  function girar() {
    if (ROLETA.girando) return; ROLETA.girando = true; $('#rGirar').disabled = true;
    pede('/ctfl/roleta', { id: ROLETA.prova }).then(function (r) {
      if (r.s !== 200 || !r.j.premio) { ROLETA.girando = false; $('#rGirar').disabled = false; aviso((r.j && r.j.erro) || 'Não consegui girar agora. Tente de novo.'); if (r.s === 401) botaoGiro(); return; }
      var k = r.j.premio, opcoes = FATIAS.map(function (x, i) { return x === k ? i : -1; }).filter(function (i) { return i >= 0; });
      var i = opcoes[Math.floor(Math.random() * opcoes.length)], jit = Math.random() * 30 - 15;
      var g = $('#rRoda .giro'), fim = 360 * 6 + (360 - (i * 60 + 30)) + jit;
      var pronto = function () {
        if (!ROLETA.girando) return; ROLETA.girando = false;
        eu = eu || {}; eu.premio = { premio: k, quando: r.j.quando };
        $('#rGiroAcoes').innerHTML = ''; mostraPremioEm($('#rPremio'), true);
      };
      g.addEventListener('transitionend', pronto, { once: true });
      setTimeout(pronto, matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 6200);
      requestAnimationFrame(function () { g.style.transform = 'rotate(' + fim.toFixed(1) + 'deg)'; });
    });
  }
  // o painel do prêmio (o mesmo no resultado e no botão "Meu prêmio" do início)
  function mostraPremioEm(el, aqui) {
    el.innerHTML = '<p class="mini">Carregando o seu prêmio…</p>';
    pede('/ctfl/premio').then(function (r) {
      if (r.s !== 200) { el.innerHTML = '<p class="erro">' + esc((r.j && r.j.erro) || 'Não consegui carregar o prêmio.') + '</p>'; return; }
      var d = r.j, h = '<div class="premio p-' + d.premio + '"><p class="pm-tit">Seu prêmio</p>';
      if (d.premio === 'dourado') {
        h += '<h3>Cartão dourado e um lugar no Hall dos gabaritos</h3><canvas class="pm-cartao" width="1200" height="627" role="img" aria-label="Cartão dourado: gabaritei o simulado do CTFL 4.0"></canvas>' +
          '<div class="acoes"><button type="button" class="btn ouro pm-baixar">Baixar o cartão dourado</button><a class="btn sec pm-linkedin" target="_blank" rel="noopener">Postar no LinkedIn</a></div>' +
          '<div class="pm-hall"></div>';
      } else if (d.premio === 'cupom') {
        h += '<h3>Um cupom de desconto num curso</h3>';
        if (d.cupons && d.cupons.length) h += '<div class="cupons">' + d.cupons.map(function (c) { return '<div class="cupom"><b>' + esc(c.nome) + '</b><code>' + esc(c.codigo) + '</code><span>vale até ' + dmy(c.ate) + '/' + c.ate.slice(0, 4) + '</span><a class="btn" href="' + esc(c.link) + '" target="_blank" rel="noopener">Usar o cupom</a></div>'; }).join('') + '</div><p class="mini">O seu vale é pra sempre: quando um cupom vence, o próximo aparece aqui. É só voltar pelo botão "Meu prêmio".</p>';
        else h += '<p>O cupom deste mês ainda não saiu. O seu vale é pra sempre e fica guardado na sua conta: quando o cupom sair, ele aparece aqui, no botão "Meu prêmio" do início da Sala.</p>';
      } else if (d.premio === 'arte') {
        h += '<h3>A arte exclusiva do Vini</h3>';
        if (d.arte) h += '<img class="pm-arte" src="' + esc(d.arte) + '" alt="Arte exclusiva do Vini para quem gabaritou"><div class="acoes"><a class="btn" href="' + esc(d.arte) + '" download="vini-arte-exclusiva-ctfl.webp">Baixar a arte</a></div>';
        else h += '<p>A arte está sendo finalizada. Ela fica guardada na sua conta: quando ficar pronta, aparece aqui, no botão "Meu prêmio" do início da Sala.</p>';
      }
      el.innerHTML = h + '</div>';
      var q = function (s) { return el.querySelector(s); };
      if (d.premio === 'dourado') {
        var o = { acertos: 40, total: 40, corte: 26, usado: aqui ? ROLETA.usado : null, ouro: true };
        desenhaCartao(q('.pm-cartao'), o).then(function () { ligaCartao(q('.pm-cartao'), q('.pm-baixar'), q('.pm-linkedin'), o); });
        desenhaHall(q('.pm-hall'), d.hall);
      } else if (aqui && ROLETA.R && !$('#sRes .vitoria')) {
        // quem gabaritou e não ganhou o dourado leva o cartão de aprovado (com o 40 de 40)
        $('#rRoleta').insertAdjacentHTML('afterend', vitoriaHTML(ROLETA.R)); ligaVitoria(ROLETA.R, ROLETA.usado);
      }
    });
  }
  function desenhaHall(el, nome) {
    if (!el) return;
    var q = function (s) { return el.querySelector(s); };
    if (nome) {
      el.innerHTML = '<p>Seu nome no Hall dos gabaritos: <b>' + esc(nome) + '</b></p><button type="button" class="link h-sair">Tirar meu nome do Hall</button>';
      q('.h-sair').onclick = function () { pede('/ctfl/hall/sair').then(function (r) { if (r.s === 200) { desenhaHall(el, null); carregaHall(); } }); };
      return;
    }
    el.innerHTML = '<form class="hall-form" novalidate><label>Como seu nome aparece no Hall<input class="h-nome" maxlength="24" autocomplete="name" placeholder="Ex.: Ana Souza"></label>' +
      '<label class="aceite"><input type="checkbox" class="h-aceite"> Aceito que este nome apareça no Hall dos gabaritos, nesta página. Dá pra tirar quando quiser.</label>' +
      '<p class="erro h-erro" hidden></p><button class="btn" type="submit">Entrar pro Hall</button></form>';
    q('form').addEventListener('submit', function (e) {
      e.preventDefault();
      pede('/ctfl/hall/entrar', { nome: q('.h-nome').value, aceite: q('.h-aceite').checked }).then(function (r) {
        if (r.s === 200) { desenhaHall(el, r.j.hall); carregaHall(); aviso('Pronto, seu nome está no Hall.'); }
        else { q('.h-erro').textContent = (r.j && r.j.erro) || 'Não deu certo. Tente de novo.'; q('.h-erro').hidden = false; }
      });
    });
  }
  function abrePremio() { abre('#mPremio'); mostraPremioEm($('#mpCorpo'), false); }

  // ---------- a roleta e o Hall no início da página ----------
  $('#sRoda').innerHTML = rodaSVG();
  function carregaHall() {
    pede('/ctfl/hall').then(function (r) {
      var it = (r.s === 200 && r.j.itens) || [];
      $('#sHall').innerHTML = '<h3>Hall dos gabaritos</h3>' + (it.length ? '<ol>' + it.map(function (x) { return '<li><b>' + esc(x.nome) + '</b><span>' + new Date(x.quando).toLocaleDateString('pt-BR') + '</span></li>'; }).join('') + '</ol>' : '<p class="mini">Ninguém gabaritou ainda. O primeiro nome pode ser o seu.</p>');
    });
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
      c.fillStyle = '#FFFFFF'; c.font = '700 25px Inter, sans-serif'; c.fillText('Tem prova grátis toda semana:', 64, 546);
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
      c.textBaseline = 'alphabetic'; c.fillStyle = '#FFFFFF'; c.font = '700 26px Inter, sans-serif'; c.fillText('Tem prova grátis toda semana:', 60, 558);
      c.fillStyle = ouro ? '#FFE08A' : '#D4C4FF'; c.font = '400 24px Inter, sans-serif'; c.fillText('tsvini.github.io/flowdesk/vida-de-qa/ctfl', 60, 594);
    });
  }
  function ligaCartao(cv, bt, a, o) {
    var link = 'https://tsvini.github.io/flowdesk/vida-de-qa/ctfl/', tempo = o.usado != null ? ' em ' + mmss(o.usado) : '';
    var txt = (o.ouro ? 'Gabaritei o simulado do CTFL 4.0 da Sala de Prova do FlowDesk: ' + o.acertos + ' de ' + o.total + tempo + ' 🏆' : 'Passei no simulado do CTFL 4.0 da Sala de Prova do FlowDesk: ' + o.acertos + ' de ' + o.total + tempo + ' (a nota de corte é ' + o.corte + ') ✅') +
      '\n\nÉ um simulado, não a prova oficial: 40 questões na divisão da prova do ISTQB, 60 minutos, e as questões mudam a cada vez.\n\nTem uma prova grátis por semana, se quiser tentar:\n' + link + '?origem=linkedin-ctfl\n\n#CTFL #ISTQB #QA #testedesoftware';
    a.href = 'https://www.linkedin.com/feed/?shareActive=true&text=' + encodeURIComponent(txt);
    bt.onclick = function () {
      var nome = o.ouro ? 'simulado-ctfl-gabaritou.png' : 'simulado-ctfl-aprovado.png';
      var baixa = function (href) { var x = document.createElement('a'); x.href = href; x.download = nome; document.body.appendChild(x); x.click(); x.remove(); };
      if (cv.toBlob) cv.toBlob(function (b) { var u = URL.createObjectURL(b); baixa(u); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }, 'image/png'); else baixa(cv.toDataURL('image/png'));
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
  addEventListener('resize', ajustaTopo); new ResizeObserver(ajustaTopo).observe($('.topo'));
  carregaEu();
})();
