/* Desafios do "Ache o bug": um por semana, cada um começa na segunda-feira da data "de" (horário de Brasília).
   Cada desafio é uma tela do FlowDesk com 5 bugs e um card com os critérios de aceite.
   Onde o bug aparece, o elemento ganha data-bug="id" (pode ter mais de um id, separados por espaço).
   Bug que só aparece depois de uma ação (ex.: mensagem de sucesso que não devia aparecer) ganha o data-bug na hora. */
(function () {
  'use strict';
  var h = function (tag, attrs, html) {
    var el = document.createElement(tag);
    for (var k in (attrs || {})) { if (k === 'class') el.className = attrs[k]; else el.setAttribute(k, attrs[k]); }
    if (html != null) el.innerHTML = html;
    return el;
  };
  var marca = function (el, ids) { if (ids && ids.length) el.setAttribute('data-bug', ids.join(' ')); else el.removeAttribute('data-bug'); };
  var brl = function (v) { return 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var hojeBR = function () { return new Date(Date.now() - 3 * 3600e3); };
  var dmy = function (d) { return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear(); };

  window.DESAFIOS = [
    // ---------------------------------------------------------------- 1
    {
      n: 1, de: '2026-12-21', titulo: 'Cadastro no FlowDesk', endereco: 'flowdesk.app/cadastro',
      card: {
        id: 'FD-201', titulo: 'Tela de cadastro', criterios: [
          'Nome, e-mail e senha são obrigatórios.',
          'O e-mail precisa ser válido (ex.: ana@empresa.com).',
          'A senha tem no mínimo 8 caracteres e fica escondida enquanto a pessoa digita.',
          'O aceite dos termos começa desmarcado e é obrigatório pra criar a conta.',
          'Depois de criar a conta aparece "Conta criada!" com o e-mail que a pessoa digitou.'
        ]
      },
      bugs: [
        { id: 'acentos', titulo: 'Textos sem acento', explica: '"Ja tem conta?" e "Voce" estão sem acento. É o tipo de bug que passa batido porque a tela funciona, mas o cliente vê na hora. No print, marque o texto e diga como deveria estar.', bicho: 'devorador-de-acentos' },
        { id: 'senha-visivel', titulo: 'Senha aparece enquanto digita', explica: 'O critério 3 diz que a senha fica escondida. Aqui o campo mostra o que a pessoa digita, e quem está do lado consegue ler. No código, o campo é do tipo texto quando devia ser do tipo senha.', bicho: 'sil-bisbilhoteiro' },
        { id: 'termos', titulo: 'Termos já vêm marcados', explica: 'O critério 4 pede o aceite desmarcado. Termo que já vem marcado não é aceite de verdade, e pela LGPD o consentimento tem que ser uma escolha da pessoa.' },
        { id: 'senha-curta', titulo: 'Aceita senha com menos de 8 caracteres', explica: 'Com uma senha de 6 ou 7 caracteres a conta é criada mesmo assim. O teste que pega esse bug é o de valor limite: tente 7 (tem que barrar) e 8 (tem que passar).' },
        { id: 'email-invalido', titulo: 'Aceita e-mail inválido', explica: 'Um e-mail tipo "ana@empresa" (sem o .com) passa e a conta é criada. O critério 2 pede e-mail válido. Teste negativo é isso: digitar o que não devia ser aceito e ver se o sistema barra.' }
      ],
      render: function (root) {
        var f = h('form', { class: 'ab-form', novalidate: '' }, [
          '<h3>Crie sua conta no FlowDesk</h3>',
          '<p class="ab-sub" data-bug="acentos">Voce organiza as tarefas do time em um só lugar.</p>',
          '<label>Nome completo<input name="nome" autocomplete="off" placeholder="Ana Souza"></label>',
          '<label class="l-email">E-mail<input name="email" autocomplete="off" placeholder="ana@empresa.com"></label>',
          '<label class="l-senha" data-bug="senha-visivel">Senha<input name="senha" type="text" autocomplete="off" placeholder="mínimo 8 caracteres"></label>',
          '<label class="ab-check" data-bug="termos"><input name="termos" type="checkbox" checked> Li e aceito os termos de uso</label>',
          '<p class="ab-erro" hidden></p>',
          '<button class="ab-btn" type="submit">Criar conta</button>',
          '<p class="ab-rodape" data-bug="acentos">Ja tem conta? <a href="#" onclick="return false">Entrar</a></p>',
          '<div class="ab-ok" hidden></div>'
        ].join(''));
        root.appendChild(f);
        var erro = f.querySelector('.ab-erro'), ok = f.querySelector('.ab-ok');
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var nome = f.nome.value.trim(), email = f.email.value.trim(), senha = f.senha.value;
          ok.hidden = true; erro.hidden = true;
          var falta = [];
          if (!nome) falta.push('nome'); if (!email) falta.push('e-mail'); if (!senha) falta.push('senha');
          if (falta.length) { erro.textContent = 'Preencha: ' + falta.join(', ') + '.'; erro.hidden = false; return; }
          if (!f.termos.checked) { erro.textContent = 'Pra criar a conta, aceite os termos de uso.'; erro.hidden = false; return; }
          // o bug: só confere se tem @, e a senha só precisa de 6
          if (email.indexOf('@') < 1) { erro.textContent = 'Digite um e-mail válido.'; erro.hidden = false; return; }
          if (senha.length < 6) { erro.textContent = 'A senha precisa ter no mínimo 8 caracteres.'; erro.hidden = false; return; }
          var bugs = [];
          if (senha.length < 8) bugs.push('senha-curta');
          if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) bugs.push('email-invalido');
          ok.innerHTML = '<b>Conta criada!</b> Enviamos um e-mail de confirmação para <span></span>.';
          ok.querySelector('span').textContent = email;
          marca(ok, bugs); ok.hidden = false;
          // o sistema aceitou: o campo com o valor errado também é o bug
          marca(lE, bugs.indexOf('email-invalido') >= 0 ? ['email-invalido'] : []);
          marca(lS, ['senha-visivel'].concat(bugs.indexOf('senha-curta') >= 0 ? ['senha-curta'] : []));
        });
        var lE = f.querySelector('.l-email'), lS = f.querySelector('.l-senha');
        // antes de criar a conta, o valor errado ainda não foi aceito: clicar nele dá uma pista em vez de contar erro
        function pistas() {
          var em = f.email.value.trim(), se = f.senha.value;
          if (em && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(em)) lE.setAttribute('data-quase', 'Esse e-mail está errado mesmo. Agora tente criar a conta e veja se o sistema aceita.'); else lE.removeAttribute('data-quase');
          if (se && se.length < 8) lS.setAttribute('data-quase', 'Essa senha é curta mesmo. Agora tente criar a conta e veja se o sistema aceita.'); else lS.removeAttribute('data-quase');
        }
        ['input', 'change'].forEach(function (ev) { f.addEventListener(ev, function () { ok.hidden = true; marca(lE, []); marca(lS, ['senha-visivel']); pistas(); }); });
      }
    },
    // ---------------------------------------------------------------- 2
    {
      n: 2, de: '2026-12-28', titulo: 'Assinatura do plano', endereco: 'flowdesk.app/assinatura',
      card: {
        id: 'FD-214', titulo: 'Tela de assinatura', criterios: [
          'O plano Time custa R$ 29,90 por usuário por mês.',
          'No pagamento anual, o desconto é de 20% sobre o subtotal.',
          'O cupom BEMVINDO dá R$ 10,00 de desconto e só vale uma vez.',
          'A quantidade de usuários vai de 1 a 50.',
          'Valores sempre no formato R$ 0,00. A data da próxima cobrança é daqui a 1 mês (mensal) ou 1 ano (anual).'
        ]
      },
      bugs: [
        { id: 'cupom-duplo', titulo: 'Cupom aplicado duas vezes', explica: 'Clicando em "Aplicar" de novo, o desconto do cupom soma outra vez. O critério 3 diz que ele vale uma vez só. Clicar duas vezes no mesmo botão é um dos testes mais simples e mais esquecidos.', bicho: 'duplicador' },
        { id: 'desconto-anual', titulo: 'Desconto anual de 10%, não de 20%', explica: 'No anual, o desconto mostrado é 10% do subtotal. O critério 2 pede 20%. Pra pegar bug de cálculo, faça a conta na mão com um valor fácil e compare.' },
        { id: 'usuarios-zero', titulo: 'Deixa escolher 0 usuário', explica: 'O botão de menos vai até 0 (e o total vira R$ 0,00). O critério 4 diz que o mínimo é 1. Valor limite de novo: teste 1, 0, 50 e 51.' },
        { id: 'formato', titulo: 'Valor sem os centavos certos', explica: 'Em alguns casos o total aparece como "R$ 89,7" em vez de "R$ 89,70". O critério 5 pede sempre duas casas. É bug de formatação, mas o cliente olha justamente pro preço.' },
        { id: 'data-cobranca', titulo: 'Próxima cobrança no passado', explica: 'A data da próxima cobrança fica um mês antes de hoje. O critério 5 diz que é daqui a 1 mês (ou 1 ano no anual). Sempre confira datas que o sistema calcula sozinho.' }
      ],
      render: function (root) {
        var est = { anual: false, users: 3, cupom: 0, cupomTxt: '' };
        var w = h('div', { class: 'ab-plano' }, [
          '<h3>Plano Time</h3><p class="ab-sub">R$ 29,90 por usuário por mês</p>',
          '<div class="ab-seg" role="group" aria-label="Forma de pagamento"><button type="button" data-p="m" class="on">Mensal</button><button type="button" data-p="a">Anual</button></div>',
          '<div class="ab-linha"><span>Usuários</span><span class="ab-step"><button type="button" data-u="-1" aria-label="Menos um usuário">−</button><b class="ab-u">3</b><button type="button" data-u="1" aria-label="Mais um usuário">+</button></span></div>',
          '<div class="ab-linha ab-cup"><input placeholder="Cupom" autocomplete="off" aria-label="Cupom"><button type="button" class="ab-btn sec">Aplicar</button></div>',
          '<p class="ab-cmsg" hidden></p>',
          '<div class="ab-res"><div><span>Subtotal</span><b class="r-sub"></b></div><div class="r-dl"><span>Desconto anual</span><b class="r-desc"></b></div><div class="r-cl"><span>Cupom</span><b class="r-cup"></b></div><div class="ab-tot"><span>Total</span><b class="r-tot"></b></div></div>',
          '<p class="ab-sub r-prox"></p>',
          '<button type="button" class="ab-btn">Assinar</button>'
        ].join(''));
        root.appendChild(w);
        var $ = function (s) { return w.querySelector(s); };
        function conta() {
          var meses = est.anual ? 12 : 1, sub = 29.9 * est.users * meses;
          var desc = est.anual ? sub * 0.10 : 0; // o bug: devia ser 20%
          var tot = Math.max(0, sub - desc - est.cupom);
          $('.ab-u').textContent = est.users; marca($('.ab-u'), est.users < 1 ? ['usuarios-zero'] : []);
          $('.r-sub').textContent = brl(sub);
          $('.r-dl').hidden = !est.anual; $('.r-desc').textContent = '− ' + brl(desc); marca($('.r-dl'), est.anual && sub > 0 ? ['desconto-anual'] : []);
          $('.r-cl').hidden = !est.cupom; $('.r-cup').textContent = '− ' + brl(est.cupom); marca($('.r-cl'), est.cupom > 10 ? ['cupom-duplo'] : []);
          // o bug: o total tira o zero do fim dos centavos
          var t = brl(tot), torto = t.replace(/,(\d)0$/, ',$1');
          $('.r-tot').textContent = torto; marca($('.ab-tot'), torto !== t ? ['formato'] : []);
          var d = hojeBR(); d.setUTCMonth(d.getUTCMonth() - 1); // o bug: devia somar
          var p = $('.r-prox'); p.innerHTML = 'Próxima cobrança: <b></b>'; p.querySelector('b').textContent = dmy(d); marca(p.querySelector('b'), ['data-cobranca']);
        }
        w.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          if (b.dataset.p) { est.anual = b.dataset.p === 'a'; w.querySelectorAll('[data-p]').forEach(function (x) { x.classList.toggle('on', x === b); }); conta(); }
          if (b.dataset.u) { est.users = Math.min(50, Math.max(0, est.users + +b.dataset.u)); conta(); }
          if (b.textContent === 'Aplicar') {
            var c = $('.ab-cup input').value.trim().toUpperCase(), m = $('.ab-cmsg'); m.hidden = false;
            if (c === 'BEMVINDO') { est.cupom += 10; m.textContent = 'Cupom aplicado: R$ 10,00 de desconto.'; m.className = 'ab-cmsg ok'; }
            else { m.textContent = c ? 'Cupom inválido.' : 'Digite um cupom.'; m.className = 'ab-cmsg'; }
            conta();
          }
          if (b.textContent === 'Assinar') { var m2 = $('.ab-cmsg'); m2.hidden = false; m2.className = 'ab-cmsg'; m2.textContent = 'Isso é um desafio: aqui ninguém é cobrado.'; }
        });
        conta();
      }
    },
    // ---------------------------------------------------------------- 3
    {
      n: 3, de: '2027-01-04', titulo: 'Quadro da sprint', endereco: 'flowdesk.app/sprint-15',
      card: {
        id: 'FD-230', titulo: 'Quadro da sprint', criterios: [
          'O título de cada coluna mostra quantos cards ela tem.',
          'O filtro "Só os meus" mostra só os cards de quem está logado (você é a Ana).',
          'Card em "Concluído" tem o selo verde "Feito". Os outros não têm.',
          'Datas no formato dd/mm/aaaa, sempre datas que existem.',
          'A busca acha o card pelo título, com ou sem acento.'
        ]
      },
      bugs: [
        { id: 'contagem', titulo: 'Contagem errada na coluna', explica: '"Fazendo (2)" mas a coluna tem 3 cards. O critério 1 pede o número certo. Contar o que está na tela parece bobo, mas é assim que se pega erro de lista que não atualiza.' },
        { id: 'filtro', titulo: '"Só os meus" mostra card de outra pessoa', explica: 'Com o filtro ligado ainda aparece um card do Lucas. O critério 2 diz que só aparecem os seus. Teste de filtro é olhar cada item que sobrou, não só ver que a lista diminuiu.' },
        { id: 'selo', titulo: 'Selo "Feito" fora do Concluído', explica: 'Tem card em "Fazendo" com o selo verde "Feito". O critério 3 diz que o selo é só do Concluído. Status que mente é perigoso: o time acha que acabou e não acabou.', bicho: 'sil-mentiroso-de-status' },
        { id: 'data', titulo: 'Data que não existe', explica: 'Um card vence em 31/02/2027, e fevereiro não tem dia 31. O critério 4 pede datas que existem. Datas são campeãs de bug: fim de mês, ano bissexto, virada de ano.' },
        { id: 'busca', titulo: 'Busca não acha sem acento', explica: 'Buscando "relatorio" não aparece o card "Relatório de vendas". O critério 5 diz que acha com ou sem acento. Teste sempre a busca do jeito que as pessoas digitam de verdade.', bicho: 'devorador-de-acentos' }
      ],
      render: function (root) {
        var cards = [
          { t: 'Tela de login nova', q: 'Ana', c: 'a', d: '12/01/2027' },
          { t: 'Relatório de vendas', q: 'Lucas', c: 'a', d: '15/01/2027' },
          { t: 'Erro ao exportar PDF', q: 'Ana', c: 'f', d: '31/02/2027', bug: ['data'] },
          { t: 'Filtro por data no painel', q: 'Lucas', c: 'f', d: '08/01/2027', selo: true },
          { t: 'Notificação de prazo', q: 'Ana', c: 'f', d: '20/01/2027' },
          { t: 'Cadastro de clientes', q: 'Gabriela', c: 'c', d: '22/12/2026', selo: true },
          { t: 'Ajuste no menu', q: 'Ana', c: 'c', d: '18/12/2026', selo: true }
        ];
        var cols = [['a', 'A fazer'], ['f', 'Fazendo'], ['c', 'Concluído']];
        var w = h('div', { class: 'ab-board' }, '<div class="ab-bar"><label class="ab-tog"><input type="checkbox"> Só os meus</label><input class="ab-busca" placeholder="Buscar card" aria-label="Buscar card" autocomplete="off"></div><div class="ab-cols"></div><p class="ab-vazio" hidden>Nenhum card encontrado.</p>');
        root.appendChild(w);
        var meus = w.querySelector('.ab-tog input'), busca = w.querySelector('.ab-busca');
        function sem(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
        function desenha() {
          var q = busca.value.trim().toLowerCase(), box = w.querySelector('.ab-cols'); box.innerHTML = '';
          var visiveis = 0, achariaSemAcento = 0;
          cols.forEach(function (col, i) {
            var lista = cards.filter(function (k) { return k.c === col[0]; });
            var vis = lista.filter(function (k) {
              if (meus.checked && k.q !== 'Ana' && k.t !== 'Relatório de vendas') return false; // o bug: esse escapa do filtro
              if (q && k.t.toLowerCase().indexOf(q) < 0) { if (sem(k.t).indexOf(sem(q)) >= 0) achariaSemAcento++; return false; }
              return true;
            });
            visiveis += vis.length;
            var n = col[0] === 'f' && !meus.checked && !q ? vis.length - 1 : vis.length; // o bug: conta um a menos
            var c = h('div', { class: 'ab-col' }), tit = h('h4', null, col[1] + ' (' + n + ')');
            marca(tit, n !== vis.length ? ['contagem'] : []); c.appendChild(tit);
            vis.forEach(function (k) {
              var el = h('div', { class: 'ab-card' }, '<b></b><span class="ab-quem"></span><span class="ab-data"></span>');
              el.querySelector('b').textContent = k.t; el.querySelector('.ab-quem').textContent = k.q; el.querySelector('.ab-data').textContent = 'vence ' + k.d;
              if (k.bug) marca(el.querySelector('.ab-data'), k.bug);
              if (k.selo) { var s = h('span', { class: 'ab-selo' }, 'Feito'); marca(s, col[0] !== 'c' ? ['selo'] : []); el.appendChild(s); }
              if (meus.checked && k.q !== 'Ana') marca(el, ['filtro']);
              c.appendChild(el);
            });
            box.appendChild(c);
          });
          var vz = w.querySelector('.ab-vazio'); vz.hidden = visiveis > 0; marca(vz, !visiveis && achariaSemAcento ? ['busca'] : []);
        }
        meus.addEventListener('change', desenha); busca.addEventListener('input', desenha);
        desenha();
      }
    },
    // ---------------------------------------------------------------- 4
    {
      n: 4, de: '2027-01-11', titulo: 'Meu perfil', endereco: 'flowdesk.app/perfil',
      card: {
        id: 'FD-245', titulo: 'Tela de perfil', criterios: [
          'A bio tem no máximo 160 caracteres e o contador "X/160" acompanha enquanto a pessoa digita.',
          'O telefone só aceita números.',
          'A data de nascimento não pode ser no futuro.',
          'Depois de salvar, o nome no topo da tela muda e aparece "Perfil salvo".',
          'A chave "Receber novidades por e-mail" mostra "Ligado" quando está ligada e "Desligado" quando está desligada.'
        ]
      },
      bugs: [
        { id: 'contador', titulo: 'Contador da bio parado', explica: 'Você digita na bio e o contador continua em "0/160". O critério 1 diz que ele acompanha a digitação. Sem contador certo, a pessoa só descobre o limite quando o texto é cortado.' },
        { id: 'telefone', titulo: 'Telefone aceita letras', explica: 'Dá pra digitar letras no telefone e salvar. O critério 2 diz que só aceita números. Campo numérico sempre merece um teste com letra, espaço e símbolo.' },
        { id: 'nascimento', titulo: 'Salva data de nascimento no futuro', explica: 'Com uma data de nascimento depois de hoje, o perfil é salvo mesmo assim. O critério 3 proíbe. Teste: hoje, amanhã e uma data bem no futuro.' },
        { id: 'nome-topo', titulo: 'Nome do topo não muda', explica: 'Depois de salvar outro nome, o topo continua com o nome antigo. O critério 4 pede que ele mude. É o bug clássico de tela que salva no servidor mas não atualiza o que está na frente da pessoa.' },
        { id: 'chave', titulo: 'Chave mostra o contrário', explica: 'Desligando a chave aparece "Ligado", e ligando aparece "Desligado". O critério 5 pede o texto certo. Texto de estado invertido faz a pessoa fazer o contrário do que queria.' }
      ],
      render: function (root) {
        var f = h('form', { class: 'ab-form ab-perfil', novalidate: '' }, [
          '<div class="ab-topo"><span class="ab-av">AS</span><b class="ab-nometopo">Ana Souza</b></div>',
          '<label>Nome<input name="nome" value="Ana Souza" autocomplete="off"></label>',
          '<label>Bio<textarea name="bio" rows="3" maxlength="160" placeholder="Conte um pouco sobre você"></textarea><small class="ab-cont">0/160</small></label>',
          '<label>Telefone<input name="tel" placeholder="48999990000" autocomplete="off"></label>',
          '<label class="l-nasc">Data de nascimento<input name="nasc" type="date"></label>',
          '<label class="ab-check ab-sw"><input name="news" type="checkbox" checked><span class="ab-swtxt">Ligado</span> Receber novidades por e-mail</label>',
          '<p class="ab-erro" hidden></p>',
          '<button class="ab-btn" type="submit">Salvar</button>',
          '<div class="ab-ok" hidden></div>'
        ].join(''));
        root.appendChild(f);
        var cont = f.querySelector('.ab-cont'), sw = f.querySelector('.ab-swtxt'), ok = f.querySelector('.ab-ok'), erro = f.querySelector('.ab-erro'), topo = f.querySelector('.ab-nometopo');
        f.bio.addEventListener('input', function () { marca(cont, f.bio.value.length ? ['contador'] : []); }); // o bug: o número não muda
        f.nasc.addEventListener('input', function () {
          var ln = f.querySelector('.l-nasc'); marca(ln, []); ok.hidden = true;
          if (f.nasc.value && f.nasc.value > hojeBR().toISOString().slice(0, 10)) ln.setAttribute('data-quase', 'Essa data está no futuro mesmo. Agora salve e veja se o sistema aceita.'); else ln.removeAttribute('data-quase');
        });
        f.tel.addEventListener('input', function () { marca(f.tel, /[^\d\s()+-]/.test(f.tel.value) ? ['telefone'] : []); });
        f.news.addEventListener('change', function () { sw.textContent = f.news.checked ? 'Desligado' : 'Ligado'; marca(sw, ['chave']); }); // o bug: invertido depois de mexer
        f.addEventListener('submit', function (e) {
          e.preventDefault(); ok.hidden = true; erro.hidden = true;
          if (!f.nome.value.trim()) { erro.textContent = 'Preencha o nome.'; erro.hidden = false; return; }
          var bugs = [], d = f.nasc.value;
          if (d && d > hojeBR().toISOString().slice(0, 10)) bugs.push('nascimento');
          if (/[^\d\s()+-]/.test(f.tel.value)) bugs.push('telefone');
          ok.textContent = 'Perfil salvo.'; marca(ok, bugs); ok.hidden = false;
          marca(f.querySelector('.l-nasc'), bugs.indexOf('nascimento') >= 0 ? ['nascimento'] : []);
          marca(topo, f.nome.value.trim() !== topo.textContent ? ['nome-topo'] : []); // o bug: o topo não muda
        });
      }
    }
  ];
})();
