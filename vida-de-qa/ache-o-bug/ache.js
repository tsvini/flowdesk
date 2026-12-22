/* Ache o bug: motor do desafio da semana (a tela, a lupa, o placar, o cartão pro LinkedIn e a lista do e-mail). */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var D = window.DESAFIOS || [];
  var BASE = 'https://tsvini.github.io/flowdesk/vida-de-qa/ache-o-bug/';
  var VISITAS = 'https://flowdesk-visitas.tsvini111.workers.dev', LISTA = 'https://flowdesk-caca-bugs.tsvini111.workers.dev/lista';
  var hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  var liberados = D.filter(function (x) { return x.de <= hoje; });
  var qs = new URLSearchParams(location.search);
  var atual = liberados[liberados.length - 1];
  var d = liberados.filter(function (x) { return x.n === parseInt(qs.get('desafio'), 10); })[0] || atual;
  var ddmm = function (s) { return s.slice(8, 10) + '/' + s.slice(5, 7); };
  var mmss = function (s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  var guarda = { ler: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, por: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

  // ---------- contador de visitas (o mesmo do site dos cursos: sem cookie, só o dia, a página e de onde veio) ----------
  function manda(rota, dados) { try { fetch(VISITAS + rota, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(dados) }).catch(function () { }); } catch (e) { } }
  var origem = '';
  (function () {
    var nova = true;
    try { origem = sessionStorage.getItem('fd_origem') || ''; nova = !sessionStorage.getItem('fd_visita_' + location.pathname); } catch (e) { }
    if (!nova) return;
    if (!origem) {
      try { origem = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { }
      var o = qs.get('origem'); if (o) origem = o;
      if (origem === location.hostname) origem = 'flowdesk';
    }
    var feito = false, t = null, ev = ['scroll', 'mousemove', 'pointerdown', 'touchstart', 'keydown', 'wheel'];
    function vai(e) {
      if (feito) return; if (e && e.type === 'mousemove' && !(e.movementX || e.movementY)) return; if (e && e.type === 'scroll' && (window.scrollY || 0) < 40) return;
      feito = true; ev.forEach(function (x) { removeEventListener(x, vai, x !== 'scroll'); }); if (t) clearTimeout(t);
      try { sessionStorage.setItem('fd_visita_' + location.pathname, '1'); if (!sessionStorage.getItem('fd_origem')) sessionStorage.setItem('fd_origem', origem); } catch (e2) { }
      manda('/v', { p: location.pathname, r: origem, w: navigator.webdriver ? 1 : 0 });
    }
    ev.forEach(function (x) { addEventListener(x, vai, { capture: x !== 'scroll', passive: true }); });
    function conta() { if (t) clearTimeout(t); t = document.visibilityState === 'visible' ? setTimeout(vai, 8000) : null; }
    document.addEventListener('visibilitychange', conta); conta();
  })();
  var evento = function (a) { manda('/j', { a: a, n: d ? d.n : 0, w: navigator.webdriver ? 1 : 0 }); };

  // ---------- link do curso (cupom enquanto vale, depois o link de indicação) ----------
  var CUPOM = { codigo: 'LANCAMENTO', ate: '2027-01-09T06:41:00-08:00' };
  var linkCurso = Date.now() < new Date(CUPOM.ate).getTime() ? 'https://www.udemy.com/course/vida-de-qa/?couponCode=' + CUPOM.codigo : 'https://www.udemy.com/course/vida-de-qa/?referralCode=E377AB184BEEBACC7A12';
  document.querySelectorAll('[data-curso]').forEach(function (a) { a.href = linkCurso; a.target = '_blank'; a.rel = 'noopener'; });
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href*="udemy.com/course/"]'); if (a) manda('/c', { c: 'vida-de-qa', r: origem || 'ache-o-bug' }); }, true);

  // ---------- desafios anteriores ----------
  var lst = $('#abLista2');
  liberados.slice().reverse().forEach(function (x) {
    var m = guarda.ler('ab:melhor:' + x.n), li = document.createElement('li'), a = document.createElement('a');
    a.href = '?desafio=' + x.n;
    a.innerHTML = '<span><b></b></span><small></small>';
    a.querySelector('b').textContent = '#' + x.n + ' · ' + x.titulo;
    a.querySelector('small').textContent = (x === atual ? 'desafio desta semana' : 'desde ' + ddmm(x.de)) + (m ? ' · você achou ' + m.f + ' de ' + x.bugs.length : '');
    li.appendChild(a); lst.appendChild(li);
  });
  if (liberados.length < 2) $('#anteriores').hidden = true;
  if (!d) { $('#abTitulo').textContent = 'O primeiro desafio sai na segunda'; $('#abJogo').hidden = true; return; }

  // ---------- o desafio ----------
  var N = d.bugs.length, achados = [], erros = 0, t0 = 0, tSeg = 0, rel = null, terminou = false, modo = 'usar';
  var tela = $('#abTela'), janela = tela.parentNode;
  document.title = 'Ache o bug #' + d.n + ': ' + d.titulo;
  $('#abSemana').textContent = d === atual ? 'Desafio da semana · #' + d.n : 'Desafio #' + d.n + ' · desde ' + ddmm(d.de);
  $('#abTitulo').textContent = 'Ache o bug: ' + d.titulo;
  $('#abEnd').textContent = d.endereco;
  $('#abCardId').textContent = d.card.id; $('#abCardTit').textContent = d.card.titulo;
  d.card.criterios.forEach(function (c) { var li = document.createElement('li'); li.textContent = c; $('#abCrit').appendChild(li); });
  $('#abConta').textContent = '0 de ' + N;
  var r = parseInt(qs.get('r'), 10), tt = parseInt(qs.get('t'), 10);
  if (r >= 0 && r <= N && tt > 0) { var dz = $('#abDesafiado'); dz.textContent = 'Te desafiaram: a pessoa achou ' + r + ' de ' + N + ' bugs em ' + mmss(tt) + '. Consegue achar mais?'; dz.hidden = false; }
  d.render(tela);
  janela.classList.add('esperando');

  $('#abComeca').addEventListener('click', function () {
    janela.classList.remove('esperando'); $('#abCapa').hidden = true; document.body.classList.add('jogando');
    t0 = Date.now(); rel = setInterval(function () { tSeg = Math.floor((Date.now() - t0) / 1000); $('#abTempo').textContent = mmss(tSeg); }, 250);
    var p = tela.querySelector('input,button'); if (p) p.focus({ preventScroll: true });
  });

  function trocaModo(m) {
    if (terminou) m = 'usar';
    modo = m; janela.classList.toggle('marcando', m === 'marcar');
    document.querySelectorAll('[data-modo]').forEach(function (b) { b.classList.toggle('on', b.dataset.modo === m); b.setAttribute('aria-pressed', b.dataset.modo === m ? 'true' : 'false'); });
    if (m === 'marcar' && document.activeElement && tela.contains(document.activeElement)) document.activeElement.blur();
  }
  document.querySelectorAll('[data-modo]').forEach(function (b) { b.addEventListener('click', function () { trocaModo(b.dataset.modo); }); });

  var tt2 = null;
  function aviso(txt, tipo) { var t = $('#abToast'); t.textContent = txt; t.className = 'toast on ' + (tipo || ''); clearTimeout(tt2); tt2 = setTimeout(function () { t.className = 'toast'; }, 3200); }
  var ERROS = ['Aqui está tudo certo. Releia os critérios do card.', 'Esse não é bug. Tente usar a tela como um usuário e veja o que acontece.', 'Nada errado aqui. Compare a tela com cada critério do card.', 'Esse ponto passou no teste. Procure em outro lugar.'];

  // no modo marcar, cada clique é um palpite (e não mexe na tela)
  ['pointerdown', 'mousedown', 'touchstart'].forEach(function (ev) { tela.addEventListener(ev, function (e) { if (modo === 'marcar' && !terminou) e.preventDefault(); }, { capture: true, passive: false }); });
  tela.addEventListener('click', function (e) {
    if (modo !== 'marcar' || terminou) return;
    e.preventDefault(); e.stopPropagation();
    if (!t0) return;
    var alvo = e.target.closest('[data-bug]');
    if (alvo && tela.contains(alvo)) {
      var ids = alvo.getAttribute('data-bug').split(/\s+/), novo = ids.filter(function (id) { return achados.indexOf(id) < 0; })[0];
      if (novo) return achou(novo);
      var q0 = e.target.closest('[data-quase]'); if (q0 && tela.contains(q0)) return aviso(q0.getAttribute('data-quase'));
      return aviso('Esse você já achou. Procure outro.');
    }
    // quase: o valor está errado, mas o sistema ainda não aceitou (não conta como erro)
    var q = e.target.closest('[data-quase]'); if (q && tela.contains(q)) return aviso(q.getAttribute('data-quase'));
    erros++; $('#abErros').textContent = erros;
    var rc = janela.getBoundingClientRect(), x = document.createElement('i'); x.className = 'erro-x';
    x.style.left = (e.clientX - rc.left) + 'px'; x.style.top = (e.clientY - rc.top) + 'px'; janela.appendChild(x); setTimeout(function () { x.remove(); }, 900);
    aviso(ERROS[erros % ERROS.length], 'ruim');
  }, true);

  function achou(id) {
    var b = d.bugs.filter(function (x) { return x.id === id; })[0]; if (!b) return;
    achados.push(id); $('#abConta').textContent = achados.length + ' de ' + N;
    var li = document.createElement('li');
    li.innerHTML = '<span class="n"></span><div><b></b><p></p></div>';
    li.querySelector('.n').textContent = achados.length; li.querySelector('b').textContent = b.titulo; li.querySelector('p').textContent = b.explica;
    if (b.bicho) li.querySelector('div').appendChild(bicho(b.bicho));
    $('#abAchados').appendChild(li);
    remarca();
    aviso('Achou! ' + b.titulo + '.', 'bom');
    if (achados.length === N) setTimeout(fim, 700);
  }
  function bicho(arq) {
    var sil = /^sil-/.test(arq), nome = arq.replace(/^sil-/, '').replace(/-/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); });
    var el = document.createElement('div'); el.className = 'bicho';
    el.innerHTML = '<img alt="" loading="lazy"><span></span>';
    el.querySelector('img').src = '../img/bestiario/' + arq + '.webp'; if (sil) el.querySelector('img').className = 'sil';
    el.querySelector('span').innerHTML = sil ? 'Esse bug é um monstro do bestiário do <b>Vida de QA</b>. A arte dele só aparece pra quem caça no curso.' : 'Esse é o <b></b>, um dos monstros do bestiário do <b>Vida de QA</b>.';
    if (!sil) el.querySelector('span b').textContent = nome;
    return el;
  }
  // a tela muda (mensagens, filtros): os bugs já achados continuam marcados
  function remarca() {
    tela.querySelectorAll('[data-bug]').forEach(function (el) { var ids = el.getAttribute('data-bug').split(/\s+/); el.classList.toggle('ab-achado', ids.some(function (id) { return achados.indexOf(id) >= 0; })); });
    tela.querySelectorAll('.ab-achado:not([data-bug])').forEach(function (el) { el.classList.remove('ab-achado'); });
  }
  var pend = false;
  new MutationObserver(function () { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; remarca(); }); }).observe(tela, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-bug', 'hidden'] });

  $('#abFim').addEventListener('click', function () { if (!t0) { aviso('Primeiro comece o desafio.'); return; } fim(); });

  function nivel(f) { return f === N && erros <= 2 ? 'Olho de lendário' : f === N ? 'Nível pleno' : f >= 3 ? 'Nível júnior' : 'Nível estagiário'; }
  function fim() {
    if (terminou) return; terminou = true; clearInterval(rel); tSeg = Math.max(1, Math.floor((Date.now() - t0) / 1000)); $('#abTempo').textContent = mmss(tSeg);
    trocaModo('usar'); document.body.classList.remove('jogando'); $('#abFim').hidden = true;
    var f = achados.length, nv = nivel(f);
    var m = guarda.ler('ab:melhor:' + d.n); if (!m || f > m.f || (f === m.f && tSeg < m.t)) guarda.por('ab:melhor:' + d.n, { f: f, t: tSeg });
    $('#abResSem').textContent = $('#abSemana').textContent;
    $('#abResTit').textContent = f === N ? 'Você achou os ' + N + ' bugs!' : 'Você achou ' + f + ' de ' + N + ' bugs';
    $('#abResSub').textContent = 'em ' + mmss(tSeg) + ' · ' + erros + (erros === 1 ? ' clique errado' : ' cliques errados') + ' · ' + nv;
    var box = $('#abFaltaram'); box.innerHTML = '';
    var falt = d.bugs.filter(function (b) { return achados.indexOf(b.id) < 0; });
    if (falt.length) {
      var h = document.createElement('h3'); h.textContent = falt.length === 1 ? 'O que faltou' : 'Os ' + falt.length + ' que faltaram'; box.appendChild(h);
      falt.forEach(function (b) { var it = document.createElement('div'); it.className = 'item'; it.innerHTML = '<b></b><p></p>'; it.querySelector('b').textContent = b.titulo; it.querySelector('p').textContent = b.explica; if (b.bicho) it.appendChild(bicho(b.bicho)); box.appendChild(it); });
    }
    var link = BASE + '?desafio=' + d.n + '&r=' + f + '&t=' + tSeg;
    var txt = 'Achei ' + f + ' de ' + N + ' bugs no desafio da semana do FlowDesk, em ' + mmss(tSeg) + ' 🐞\n\nÉ uma tela com ' + N + ' bugs escondidos e um card com os critérios de aceite. Você testa como QA e marca o que está errado.\n\nConsegue achar mais?\n' + link + '&origem=linkedin-desafio\n\n#QA #testedesoftware #qualidadedesoftware';
    $('#abLinkedin').href = 'https://www.linkedin.com/feed/?shareActive=true&text=' + encodeURIComponent(txt);
    $('#abLinkedin').onclick = function () { evento('linkedin'); };
    $('#abAmigo').onclick = function () {
      var l = link + '&origem=amigo-desafio';
      var ok = function () { aviso('Link copiado. Manda pra alguém e veja se a pessoa acha mais.', 'bom'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(l).then(ok, function () { prompt('Copie o link:', l); }); else prompt('Copie o link:', l);
      evento('amigo');
    };
    $('#abRes').hidden = false;
    cartao(f, nv).then(function () {
      $('#abBaixar').onclick = function () {
        var cv = $('#abCartao');
        var baixa = function (href) { var a = document.createElement('a'); a.href = href; a.download = 'ache-o-bug-desafio-' + d.n + '.png'; document.body.appendChild(a); a.click(); a.remove(); };
        if (cv.toBlob) cv.toBlob(function (b) { var u = URL.createObjectURL(b); baixa(u); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }, 'image/png'); else baixa(cv.toDataURL('image/png'));
        evento('baixou');
      };
    });
    evento('fim');
    setTimeout(function () { $('#abRes').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 150);
  }

  // ---------- o cartão (desenhado no canvas: sai igual em qualquer navegador) ----------
  function carrega(src) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; }); }
  function cartao(f, nv) {
    var cv = $('#abCartao'), c = cv.getContext('2d'), W = 1200, H = 627;
    var fontes = document.fonts ? Promise.all(['700 72px SG', '700 30px Inter', '600 30px Inter', '400 24px Inter'].map(function (x) { return document.fonts.load(x); })).catch(function () { }) : Promise.resolve();
    return Promise.all([fontes, carrega('../img/icon.png'), carrega('../img/vinicius_lupa_v2.png')]).then(function (rs) {
      var icon = rs[1], vini = rs[2];
      c.fillStyle = '#0B0C12'; c.fillRect(0, 0, W, H);
      var g = c.createRadialGradient(280, 180, 0, 280, 180, 650); g.addColorStop(0, 'rgba(124,58,237,.45)'); g.addColorStop(1, 'rgba(124,58,237,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      var g2 = c.createRadialGradient(1080, 640, 0, 1080, 640, 520); g2.addColorStop(0, 'rgba(34,197,94,.16)'); g2.addColorStop(1, 'rgba(34,197,94,0)'); c.fillStyle = g2; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(196,181,253,.08)'; for (var x = 20; x < W; x += 28) for (var y = 20; y < H; y += 28) c.fillRect(x, y, 2, 2);
      if (vini) { var vh = 560, vw = vini.width * vh / vini.height; c.drawImage(vini, W - vw - 30, H - vh, vw, vh); }
      if (icon) c.drawImage(icon, 60, 50, 46, 44);
      c.fillStyle = '#F1F2F6'; c.font = '700 28px Inter, sans-serif'; c.textBaseline = 'middle'; c.fillText('FlowDesk · Ache o bug', 120, 73);
      var chip = 'Desafio #' + d.n + ' · ' + d.titulo; c.font = '600 22px Inter, sans-serif'; var cw = c.measureText(chip).width + 36;
      pill(c, 60, 122, cw, 44, 22, 'rgba(124,58,237,.22)', 'rgba(196,181,253,.45)'); c.fillStyle = '#C4B5FD'; c.fillText(chip, 78, 145);
      c.fillStyle = '#FFFFFF'; c.font = '700 74px SG, Inter, sans-serif'; c.textBaseline = 'alphabetic'; c.fillText('Achei ' + f + ' de ' + N + ' bugs', 58, 268);
      c.fillStyle = '#C4B5FD'; c.font = '600 40px Inter, sans-serif'; c.fillText('em ' + mmss(tSeg), 60, 326);
      // os 5 bugs: verde = achado, cinza = faltou
      for (var i = 0; i < N; i++) {
        var cx = 84 + i * 62, cy = 392, ok = i < f;
        c.beginPath(); c.arc(cx, cy, 24, 0, Math.PI * 2); c.fillStyle = ok ? '#22C55E' : 'rgba(255,255,255,.06)'; c.fill(); c.lineWidth = 2; c.strokeStyle = ok ? '#22C55E' : 'rgba(255,255,255,.18)'; c.stroke();
        c.fillStyle = ok ? '#052e16' : 'rgba(255,255,255,.35)'; c.font = '700 24px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ok ? '✓' : '?', cx, cy + 1); c.textAlign = 'left';
      }
      c.font = '700 24px Inter, sans-serif'; var nw = c.measureText(nv).width + 36, lend = nv === 'Olho de lendário';
      pill(c, 60 + N * 62 + 10, 370, nw, 44, 22, lend ? 'rgba(245,184,28,.18)' : 'rgba(34,197,94,.14)', lend ? 'rgba(245,184,28,.6)' : 'rgba(34,197,94,.5)');
      c.fillStyle = lend ? '#fde68a' : '#86efac'; c.textBaseline = 'middle'; c.fillText(nv, 60 + N * 62 + 28, 393);
      c.textBaseline = 'alphabetic'; c.fillStyle = '#FFFFFF'; c.font = '700 34px Inter, sans-serif'; c.fillText('Consegue achar mais?', 60, 525);
      c.fillStyle = '#C4B5FD'; c.font = '400 24px Inter, sans-serif'; c.fillText('tsvini.github.io/flowdesk/vida-de-qa/ache-o-bug', 60, 565);
    });
  }
  function pill(c, x, y, w, h, r, fill, stroke) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    c.fillStyle = fill; c.fill(); c.lineWidth = 2; c.strokeStyle = stroke; c.stroke();
  }

  // ---------- lista do desafio da semana ----------
  $('#abLista').addEventListener('submit', function (e) {
    e.preventDefault();
    var em = $('#abEmail').value.trim(), msg = $('#abListaMsg');
    var diz = function (t, bom) { msg.textContent = t; msg.style.color = bom ? '#86efac' : '#fecaca'; msg.hidden = false; };
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(em)) return diz('Confira o e-mail: ele precisa ser tipo nome@empresa.com.');
    if (!$('#abAceite').checked) return diz('Pra entrar na lista, marque que aceita receber os e-mails.');
    var bt = this.querySelector('button'); bt.disabled = true;
    fetch(LISTA, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: em, aceite: true, origem: 'ache-o-bug-' + d.n }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j.ok) { diz(j.ja ? 'Você já está na lista. Segunda que vem tem desafio novo.' : 'Pronto! Segunda que vem o desafio novo chega no seu e-mail.', true); evento('lista'); } else diz(j.erro === 'muitos' ? 'Muitas tentativas. Tente de novo daqui a pouco.' : 'Não consegui salvar. Confira o e-mail.'); })
      .catch(function () { diz('Não consegui salvar agora. Tente de novo em alguns minutos.'); })
      .then(function () { bt.disabled = false; });
  });
})();
