/* tutoriais do site dos cursos: botão de copiar código, link certo pra Udemy (cupom enquanto vale) e contador de visitas */
(function () {
  // os mesmos links e cupons da página dos cursos (vida-de-qa/index.html): quando mudar lá, mudar aqui também
  var UDEMY = {
    'vida-de-qa': 'https://www.udemy.com/course/vida-de-qa/?referralCode=E377AB184BEEBACC7A12',
    cypress: 'https://www.udemy.com/course/cypress-para-leigos-testes-automatizados-do-zero/?referralCode=B33B2FA158B649E272C1',
    playwright: 'https://www.udemy.com/course/playwright-para-leigos-testes-automatizados-do-zero/?referralCode=52D989C663DD4F764096'
  };
  var CUPONS = {
    'vida-de-qa': { codigo: 'LANCAMENTO', preco: 'R$ 24,90', ate: '2027-01-09T06:41:00-08:00', curso: 'vida-de-qa' },
    cypress: { codigo: 'CYPRESS-DEZ26', preco: 'R$ 24,90', ate: '2027-01-07T17:58:00-08:00', curso: 'cypress-para-leigos-testes-automatizados-do-zero' },
    playwright: { codigo: 'PLAYWRIGHT-DEZ26', preco: 'R$ 24,90', ate: '2027-01-07T17:59:00-08:00', curso: 'playwright-para-leigos-testes-automatizados-do-zero' }
  };
  function vale(k) { return CUPONS[k] && Date.now() < new Date(CUPONS[k].ate).getTime(); }
  function link(k) { return vale(k) ? 'https://www.udemy.com/course/' + CUPONS[k].curso + '/?couponCode=' + CUPONS[k].codigo : UDEMY[k]; }
  document.querySelectorAll('[data-udemy]').forEach(function (a) {
    var k = a.getAttribute('data-udemy');
    a.href = link(k); a.target = '_blank'; a.rel = 'noopener';
    var bloco = a.closest('.curso') || a.parentNode, c = bloco.querySelector('[data-cupom]');
    if (c && vale(k)) {
      var d = new Date(CUPONS[k].ate).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      c.textContent = 'Cupom ' + CUPONS[k].codigo + ': sai por ' + CUPONS[k].preco + ' até ' + d + ', já aplicado no botão.';
    }
  });

  // botão de copiar em cada bloco de código
  document.querySelectorAll('.cod').forEach(function (b) {
    var bt = b.querySelector('.copiar'), pre = b.querySelector('pre');
    if (!bt || !pre) return;
    bt.addEventListener('click', function () {
      var t = pre.innerText;
      var ok = function () { bt.textContent = 'Copiado'; setTimeout(function () { bt.textContent = 'Copiar'; }, 1600); };
      var velho = function () { // navegador sem permissão pro clipboard: copia do jeito antigo
        var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta); ta.select();
        try { if (document.execCommand('copy')) ok(); } catch (e) { }
        ta.remove();
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(ok, velho); else velho();
    });
  });

  // contador de visitas (o mesmo da página dos cursos): sem cookie, só o dia, a página e de onde veio
  var API = 'https://flowdesk-visitas.tsvini111.workers.dev';
  function manda(rota, dados) {
    try { fetch(API + rota, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(dados) }).catch(function () { }); } catch (e) { }
  }

  /* só conta como visita de gente quando a pessoa mexe na página (rola, move o mouse, toca, digita) ou fica 8 segundos com ela aberta:
     robô que abre o link e fecha logo não entra na conta */
  function quandoGente(f) {
    var feito = false, t = null, ev = ['scroll', 'mousemove', 'pointerdown', 'touchstart', 'keydown', 'wheel'];
    function vai(e) { if (feito) return; if (e && e.type === 'mousemove' && !(e.movementX || e.movementY)) return; if (e && e.type === 'scroll' && (window.scrollY || 0) < 40) return; feito = true; ev.forEach(function (x) { removeEventListener(x, vai, x !== 'scroll'); }); if (t) clearTimeout(t); f(); }
    ev.forEach(function (x) { addEventListener(x, vai, { capture: x !== 'scroll', passive: true }); });
    function conta() { if (t) clearTimeout(t); t = document.visibilityState === 'visible' ? setTimeout(vai, 8000) : null; }
    document.addEventListener('visibilitychange', conta); conta();
  }
  var origem = '', nova = true;
  try { origem = sessionStorage.getItem('fd_origem') || ''; nova = !sessionStorage.getItem('fd_visita_' + location.pathname); } catch (e) { }
  if (nova) {
    if (!origem) {
      try { origem = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { }
      var o = new URLSearchParams(location.search).get('origem');
      if (o) origem = o;
      if (origem === location.hostname) origem = 'flowdesk';
    }
    quandoGente(function () {
      try { sessionStorage.setItem('fd_visita_' + location.pathname, '1'); if (!sessionStorage.getItem('fd_origem')) sessionStorage.setItem('fd_origem', origem); } catch (e) { }
      manda('/v', { p: location.pathname, r: origem, w: navigator.webdriver ? 1 : 0 });
    });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="udemy.com/course/"]');
    if (!a) return;
    var h = a.getAttribute('href') || '';
    var c = /vida-de-qa/.test(h) ? 'vida-de-qa' : /cypress-para-leigos/.test(h) ? 'cypress' : /playwright-para-leigos/.test(h) ? 'playwright' : '';
    if (c) manda('/c', { c: c, r: origem || 'tutorial' });
  }, true);
})();
