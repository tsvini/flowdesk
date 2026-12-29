// Bestiário de bugs + câmera de evidência (curso Vida de QA).
// Escondido atrás de uma chave enquanto não lança: ?bestiario=1 liga neste navegador, ?bestiario=0 desliga (ver BEST no app.js).
// Captura: o aluno aperta a câmera com o bug NA TELA. A foto é conferida na hora (detectores abaixo) e vira a evidência na ficha.
// Fica tudo dentro desta função pra não brigar com os nomes do app.js (os dois arquivos dividem o mesmo escopo global).
(function () {
  'use strict';
  const IMG = 'img/bestiario/';
  const FILME = 12;  // fotos por dia, por conta
  const FAM = { limites: 'Limites', dados: 'Dados', tempo: 'Tempo', concorrencia: 'Concorrência', acesso: 'Acesso', tela: 'Tela', contrato: 'Contrato', a11y: 'Acessibilidade', perf: 'Performance', teste: 'Teste', ia: 'IA' };
  const RAR = { c: ['Comum', 'var(--comum)', 5], r: ['Raro', 'var(--raro)', 15], b: ['Chefão', 'var(--chefao)', 30], l: ['Lendário', 'var(--lend)', 50], m: ['Mítico', '#e879f9', 100] };
  const COR_R = { c: '#dfe6ef', r: '#3b9eff', b: '#ff5a2e', l: '#f5b81c', m: '#e879f9' };
  // chefões: os bugs dos desafios. Cada desafio tem um covil com três portais (o lugar onde o bug gosta de ficar)
  const PORTAL = { 'filtro-distraido': [1, 'COMBINAÇÃO'], 'ladrao-de-hoje': [1, 'BORDA'], 'esquecido': [1, 'O QUE SOBRA'], comilao: [2, 'SERVIDOR'], 'camera-muda': [2, 'LEITOR DE TELA'], pesadao: [2, 'TEMPO'] };
  const COVIL = { 1: ['Desafio 1', 'O covil do FD-118'], 2: ['Desafio 2', 'O covil do FD-130'] };
  // [slug (= nome da arte), nome, família, raridade, onde aparece, o que faz, onde se esconde (= pista), como pegar de vez]
  // pista do raro trancado: só o habitat (tela e condição). O que causa o bug só abre depois da captura.
  const HABITAT = {
    'filtro-distraido': 'Mora nos filtros da lista de chamados. Sozinho, ele se comporta.',
    'ladrao-de-hoje': 'Mora no filtro de data. Ele rouba alguma coisa, e não é do passado.',
    'esquecido': 'Mora na lista de chamados. Promete uma coisa e cumpre quase toda.',
    'preguicoso': 'Aparece na noite do regressivo. Mora no formulário de chamado novo.',
    'impostor': 'Aparece na noite do regressivo. Mora no chamado que acabou de nascer.',
    'desobediente': 'Aparece na noite do regressivo. Não mora na tela.',
    'mentiroso-de-status': 'Aparece na noite do regressivo. Fala uma coisa e faz outra.',
    'zumbi-da-sessao': 'Aparece na noite do regressivo. Não morre quando você vai embora.',
    'sem-descricao': 'Aparece na noite do regressivo. Mora no relatório, e só quem escuta a tela percebe.',
    'comilao': 'Mora no anexo de foto. A tela tem regra, ele não.',
    'camera-muda': 'Só aparece no celular. Quem escuta a tela fica sem resposta.',
    'pesadao': 'Mora no chamado com fotos. Tem paciência?',
    'vigesimo-primeiro': 'Mora no fim da lista de chamados. Conta até vinte e para.',
    'atropelador': 'Mora no chamado. Gosta quando você está em dois lugares ao mesmo tempo.',
    'relogio-parado': 'Mora no FlowChat. Só quem tem paciência vê.',
    'intrometido': 'Só aparece no celular, no FlowChat. Alguém fica na frente de quem quer falar.',
    'contador-atrasado': 'Mora na tela de Clientes. Ele não sabe que você existe.',
    'disfarcado': 'Mora no seu nome. Se você escrever do jeito certo, ele obedece.',
  };
  const B = [
    ['fantasma-em-branco', 'O Fantasma em Branco', 'limites', 'c', 'EP08', 'Aceita título feito só de espaços. O chamado nasce sem nome.', 'Em campo obrigatório que confere se está vazio, mas não tira os espaços antes.', 'Testa o campo com espaços, não só vazio.'],
    ['fiscal-da-fronteira', 'O Fiscal da Fronteira', 'limites', 'c', 'EP04', 'Recusa o anexo de exatamente 5 MB, que a regra aceita.', 'No limite: um "maior ou igual" onde devia ser "maior".', 'Testa o valor exato do limite, um abaixo e um acima.'],
    ['ressuscitado', 'O Ressuscitado', 'limites', 'c', 'EP12', 'Volta junto com uma correção: o título de 100 caracteres, que era aceito, passa a ser recusado.', 'Perto de todo conserto recente.', 'Depois de cada conserto, roda de novo os limites que já passavam.'],
    ['duplicador', 'O Duplicador', 'concorrencia', 'c', 'EP15 · EP23', 'Com rede lenta, dois cliques criam dois chamados.', 'No botão que só trava depois que o servidor responde.', 'Deixa a rede lenta, clica duas vezes e conta os chamados.'],
    ['devorador-de-acentos', 'O Devorador de Acentos', 'dados', 'c', 'EP17', 'Você busca uma palavra com acento e não acha o chamado que está lá.', 'Onde dois lados tratam o mesmo texto de jeitos diferentes: o servidor tira o acento do título, mas não da busca.', 'Busca com acento, sem acento e com maiúscula.'],
    ['cortador-de-emoji', 'O Cortador de Emoji', 'dados', 'c', 'EP18', 'Uma busca longa com emoji quebra a tela.', 'Onde o texto é cortado por tamanho sem olhar o caractere: o corte parte o emoji no meio.', 'Testa texto longo com emoji bem na posição do corte.'],
    ['bisbilhoteiro', 'O Bisbilhoteiro', 'acesso', 'c', 'EP19 · EP24', 'Uma pessoa sai, outra entra no mesmo navegador, e o rascunho da primeira aparece.', 'No que fica guardado no navegador e não é apagado ao sair.', 'Dois usuários no mesmo navegador: um sai, o outro entra e confere que nada vazou.'],
    ['filtro-distraido', 'O Filtro Distraído', 'dados', 'b', 'Desafio 1', 'Cliente e status juntos: o filtro ignora o cliente.', 'Na combinação de filtros, nunca num filtro sozinho.', 'Testa filtros combinados, não só um de cada vez.'],
    ['ladrao-de-hoje', 'O Ladrão de Hoje', 'tempo', 'b', 'Desafio 1 · EP25', '"Últimos 7 dias" deixa os chamados de hoje de fora.', 'Na conta de período que corta o dia atual.', 'O teste manda no relógio e confere que hoje está dentro do período.'],
    ['esquecido', 'O Esquecido', 'dados', 'b', 'Desafio 1', '"Limpar filtros" limpa tudo, menos a busca.', 'Em botão que promete limpar tudo.', 'Depois de limpar, confere cada campo, um por um.'],
    ['sumico-do-celular', 'O Sumiço do Celular', 'tela', 'c', 'EP26', 'No celular, o botão "+ Novo chamado" some da lista.', 'Numa largura de tela só.', 'O mesmo cenário em desktop, tablet e celular.'],
    ['pisca-pisca', 'O Pisca-Pisca', 'teste', 'c', 'EP27', 'O teste às vezes passa e às vezes falha, sem ninguém mudar nada.', 'Em teste que espera tempo fixo ou depende da ordem.', 'Espera pelo que a tela mostra, nunca por um tempo fixo.'],
    ['preguicoso', 'O Preguiçoso', 'dados', 'r', 'Noite do regressivo · módulo 4', 'A descrição deixa de ser obrigatória: o chamado entra sem descrição.', 'Numa regra que ninguém testou de novo depois que passou.', 'Cada regra do card tem um cenário no regressivo.'],
    ['impostor', 'O Impostor', 'dados', 'r', 'Noite do regressivo · módulo 4', 'O chamado novo nasce "Em andamento" em vez de "Aberto".', 'No que o teste não confere: só olhou se o chamado foi criado.', 'Confere o status inicial, não só que o chamado existe.'],
    ['viajante-do-fuso', 'O Viajante do Fuso', 'tempo', 'c', 'EP34', 'Passa na sua máquina e quebra no servidor: o servidor está em outro fuso horário.', 'Em data e hora sem fuso definido.', 'Fixa o fuso no teste e confere datas perto da meia-noite.'],
    ['apagador', 'O Apagador', 'contrato', 'c', 'EP39', 'O chamado volta do servidor sem o nome do cliente.', 'Na resposta do servidor que ninguém conferiu campo por campo.', 'Confere cada campo da resposta, não só o código 200.'],
    ['rebaixador', 'O Rebaixador', 'contrato', 'c', 'EP40', 'Prioridade que o servidor não conhece vira "baixa", calado. O sábado da Panificadora Sol.', 'Onde o servidor aceita qualquer valor em vez de recusar.', 'Manda um valor desconhecido e confere que o servidor recusa e avisa.'],
    ['cliente-fantasma', 'O Cliente Fantasma', 'dados', 'c', 'EP41', 'O servidor aceita chamado de um cliente que não existe.', 'Em validação que só existe na tela.', 'Pela API, manda um cliente inventado e confere o 400.'],
    ['porta-dos-fundos', 'A Porta dos Fundos', 'acesso', 'c', 'EP42', 'A tela não mostra, mas pela API o servidor entrega o rascunho de outra pessoa.', 'Atrás da tela: a regra está no botão, não no servidor.', 'Testa quem pode ver o quê direto no servidor: 401, 403 e 200.'],
    ['trocador-de-nomes', 'O Trocador de Nomes', 'contrato', 'c', 'EP44', 'O campo "cliente" passa a se chamar "nomeCliente" e a tela quebra.', 'Em mudança que parece só arrumação.', 'Teste de contrato: o nome e o tipo de cada campo.'],
    ['lesma', 'A Lesma', 'perf', 'c', 'EP44', 'A lista de chamados demora quase 4 segundos pra chegar.', 'No servidor, onde a tela só espera.', 'Mede o tempo da resposta e tem um limite combinado.'],
    ['desobediente', 'O Desobediente', 'acesso', 'r', 'Noite do regressivo · módulo 6', 'Pela API, o servidor aceita chamado sem título. A tela barra, o servidor não.', 'Na porta dos fundos, de novo.', 'Toda regra da tela também é testada no servidor.'],
    ['mentiroso-de-status', 'O Mentiroso de Status', 'contrato', 'r', 'Noite do regressivo · módulo 6', 'O servidor recusa o pedido, mas responde 200 como se tivesse dado certo.', 'No teste que só lê a mensagem e não o código.', 'Confere o código da resposta e o corpo juntos.'],
    ['relogio-apressado', 'O Relógio Apressado', 'tempo', 'c', 'EP48', 'O login vence em 30 segundos em vez de 30 minutos.', 'Em número sem unidade: 30 de quê?', 'Confere quanto tempo o token vale de verdade.'],
    ['desmemoriado', 'O Desmemoriado', 'tempo', 'c', 'EP50', 'Marcar "lembrar de mim" não muda nada: a sessão dura 30 minutos igual.', 'Na caixinha que ninguém olhou no conserto.', 'Testa os dois caminhos: com e sem "lembrar de mim".'],
    ['zumbi-da-sessao', 'O Zumbi da Sessão', 'acesso', 'r', 'Noite do regressivo · módulo 7', 'Depois de sair, o token continua valendo.', 'No logout que só apaga a tela, não a sessão.', 'Sai e tenta usar o token antigo: tem que ser recusado.'],
    ['saltador', 'O Saltador', 'a11y', 'c', 'EP54', 'Apertando Tab, o foco pula do título pro link do lado.', 'Em ordem de foco mexida à mão.', 'Navega só no teclado e confere a ordem de cada campo.'],
    ['foco-invisivel', 'O Foco Invisível', 'a11y', 'c', 'EP54', 'Com o teclado, não dá pra ver onde você está na tela.', 'No estilo que esconde o contorno do foco.', 'Navega com Tab e confere que o foco aparece.'],
    ['mudo', 'O Mudo', 'a11y', 'c', 'EP55', 'O leitor de tela lê o botão só como "botão".', 'Em botão que é só um desenho.', 'Todo campo e botão tem nome.'],
    ['semaforo', 'O Semáforo', 'a11y', 'c', 'EP57', 'O status é só uma bolinha colorida. Quem não distingue cores não sabe o que está aberto.', 'Onde a cor é a única informação.', 'A cor nunca é a única forma de mostrar uma informação.'],
    ['apagadinho', 'O Apagadinho', 'a11y', 'c', 'EP57', 'A dica do lado do campo tem contraste baixo e quase some.', 'Em texto claro sobre fundo claro, ou escuro sobre escuro.', 'Mede a razão de contraste: pelo menos 4,5 para 1 em texto normal.'],
    ['gargalo', 'O Gargalo', 'perf', 'c', 'EP58', 'Com 2 mil chamados, a lista desenha tudo de uma vez e trava.', 'Em tela que nunca foi testada com muitos dados.', 'Testa com massa grande e mede o tempo da tela.'],
    ['sem-descricao', 'O Sem Descrição', 'a11y', 'r', 'Noite do regressivo · módulo 8', 'O gráfico do relatório não tem descrição pro leitor de tela.', 'Na imagem que importa, não na decorativa.', 'Toda imagem que importa tem descrição.'],
    ['alucinacao', 'A Alucinação', 'ia', 'c', 'EP62', 'O caso de teste que a IA escreveu cobra uma regra que não está no card.', 'Em texto bem escrito que ninguém comparou com o card.', 'Cada linha que a IA escreve, você confere com o card.'],
    ['verde-oco', 'O Verde Oco', 'teste', 'c', 'EP63', 'O teste passa verde, até com o bug ligado. Não testa nada.', 'Em teste que nunca foi visto vermelho.', 'Liga o bug e confere que o teste fica vermelho.'],
    ['vazador', 'O Vazador', 'ia', 'c', 'EP64', 'Um log com dados de cliente quase vai parar numa ferramenta de IA.', 'No que você cola sem olhar.', 'O que não é seu não vai pra IA.'],
    ['comilao', 'O Comilão', 'limites', 'b', 'Desafio 2', 'O servidor aceita foto de qualquer tamanho. A tela barra, a API não.', 'Na porta dos fundos.', 'O limite da tela também é testado no servidor.'],
    ['camera-muda', 'A Câmera Muda', 'a11y', 'b', 'Desafio 2', 'No celular, o botão de foto não tem nome pro leitor de tela.', 'Em ícone sem nome numa tela pequena.', 'Leitor de tela também no celular.'],
    ['pesadao', 'O Pesadão', 'perf', 'b', 'Desafio 2', 'Com fotos grandes, a tela do chamado leva mais de 5 segundos pra abrir.', 'Em imagem desenhada no tamanho original.', 'Mede o tempo da tela com o caso pesado, não só o leve.'],
    // raros selvagens: nenhuma aula mostra, o aluno acha explorando (a pista é só o habitat)
    ['vigesimo-primeiro', 'O Vigésimo Primeiro', 'limites', 'r', 'Selvagem · lista de chamados', 'Quando o filtro dá exatamente 21 chamados, a lista mostra 20 e o botão "Mostrar mais" some. O último fica perdido.', 'Na conta da paginação: o botão só aparece quando sobra mais de um.', 'Testa a lista com 20, 21 e 41 resultados, não só com poucos ou com muitos.'],
    ['atropelador', 'O Atropelador', 'concorrencia', 'r', 'Selvagem · tela do chamado', 'Com o chamado aberto em duas abas, a segunda mudança de status passa por cima da primeira. O histórico mostra duas mudanças saindo do mesmo status.', 'Em tela que salva o que carregou lá atrás, sem olhar o que mudou desde então.', 'Abre o mesmo registro em duas abas, muda nas duas e confere o que ficou salvo.'],
    ['relogio-parado', 'O Relógio Parado', 'tempo', 'r', 'Selvagem · FlowChat', 'A sua mensagem leva a hora em que você abriu a conversa, não a hora em que mandou. Ela aparece mais cedo que a resposta que veio antes.', 'Em hora guardada uma vez só, quando a tela abre.', 'Fica um tempo na tela antes de agir e confere a hora de cada registro.'],
    ['intrometido', 'O Intrometido', 'tela', 'r', 'Selvagem · FlowChat no celular', 'No celular, o painel "Quem é quem" fica por cima da caixa de mensagem e não dá pra escrever.', 'Numa largura de tela que ninguém abriu.', 'Toda tela também no celular, e usando de verdade, não só olhando.'],
    ['contador-atrasado', 'O Contador Atrasado', 'dados', 'r', 'Selvagem · tela de Clientes', 'A coluna Chamados não conta os chamados que você criou. O número não bate com a lista filtrada pelo cliente.', 'Onde duas telas contam a mesma coisa de jeitos diferentes.', 'Compara o mesmo número em duas telas depois de criar um registro novo.'],
    ['disfarcado', 'O Disfarçado', 'acesso', 'r', 'Selvagem · Configurações e Início', 'Um nome com marcação, tipo <i>Ana</i>, vira itálico na saudação do Início em vez de aparecer como texto.', 'Em texto digitado pela pessoa que a tela mostra sem tratar.', 'Testa campos de texto com marcação e símbolos: tem que aparecer exatamente o que foi digitado.'],
  ];
  // criatura sem arte ainda: a silhueta é a forma genérica
  const SEM_ARTE = new Set([]);
  const POR = Object.fromEntries(B.map((b) => [b[0], b]));
  // comum é bug que o curso já mostrou: acende sozinho quando o aluno passa da aula onde ele aparece, com o vídeo do bug
  const REPLAY = new Set(['duplicador']);  // vídeos curtos em img/bestiario/replay/<slug>.mp4
  const epDe = (s) => { const m = String(s).match(/EP(\d+)/); return m ? +m[1] : 0; };
  const CAD = '<span class="bs-cad" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M4 7V5a4 4 0 1 1 8 0v2h1a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1zm2 0h4V5a2 2 0 1 0-4 0v2z"/></svg></span>';
  const ICO = {
    todos: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    limites: 'M3 17 17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
    dados: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
    tempo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
    concorrencia: 'M8 8h12v12H8zM4 16V4h12',
    acesso: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3',
    tela: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2',
    contrato: 'M8 4c-2 0-2 2-2 4s-1 3-3 4c2 1 3 2 3 4s0 4 2 4M16 4c2 0 2 2 2 4s1 3 3 4c-2 1-3 2-3 4s0 4-2 4',
    a11y: 'M12 3.5a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2zM5 9h14M12 9v6M9 21l3-6 3 6',
    perf: 'M4 17a8 8 0 1 1 16 0M12 17l4-6',
    teste: 'M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7.5 15h9',
    ia: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[k]}"/></svg>`;
  const corpo = (slug) => (SEM_ARTE.has(slug) ? '<span class="bs-ph"></span>' : `<img src="${IMG}${slug}.webp" alt="">`);
  const sombra = (slug) => `<img class="bs-sombra" src="${IMG}sombra-${slug}.webp" alt="">`;
  const ehChefao = (slug) => !!POR[slug] && POR[slug][3] === 'b';
  const q = (s, el = document) => el.querySelector(s);
  const qq = (s, el = document) => [...el.querySelectorAll(s)];

  // ---------- estado (por conta, neste navegador) ----------
  const chave = () => 'fd:bestiario:' + sessao();
  const estado = () => { const e = LS.get(chave(), null) || {}; e.cap = e.cap || {}; e.filme = e.filme || { dia: '', usadas: 0 }; return e; };
  const guarda = (e) => LS.set(chave(), e);
  const hojeK = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const restam = (e = estado()) => (e.filme.dia === hojeK() ? Math.max(0, FILME - e.filme.usadas) : FILME);
  const gasta = (e) => { if (e.filme.dia !== hojeK()) e.filme = { dia: hojeK(), usadas: 0 }; e.filme.usadas++; };
  const pego = (slug, e = estado()) => !!e.cap[slug];
  const conq = () => { const d = typeof dados === 'function' ? dados() : null; return (d && d.conquistas) || []; };
  const bossLib = () => conq().includes('ep14');   // o Bosstiário abre no Desafio 1
  const bestLib = () => conq().includes('ep20');   // o Bestiário abre no EP22, no começo do módulo 4
  const d2Lib = () => conq().includes('ep65');     // o covil do Desafio 2
  const chefoes = () => B.filter((b) => b[3] === 'b');
  const aulaFeita = () => { const d = typeof dados === 'function' ? dados() : null; return Math.max(0, ...((d && d.conquistas) || []).map((c) => (/^ep\d+$/.test(c) ? +c.slice(2) : 0))); };
  function acendeComuns() {
    const e = estado(), feita = aulaFeita(); let n = 0;
    B.forEach((b) => { const ep = epDe(b[4]); if (b[3] === 'c' && ep && ep <= feita && !e.cap[b[0]]) { e.cap[b[0]] = { quando: agora(), via: 'aula', foto: null, visto: false }; n++; } });
    if (n) { guarda(e); if (typeof nuvemSalva === 'function') nuvemSalva(); }
    // antes do EP22 a conta é só dos chefões; depois, das criaturas do bestiário (comuns e raros)
    const L = bestLib() ? lista() : chefoes(), tot = L.filter((b) => e.cap[b[0]]).length, T = L.length;
    const cn = q('[data-test=bestiario-n]'); if (cn) cn.textContent = tot + '/' + T;
    const mi = q('[data-test=bestiario-resumo]'); if (mi) { const h = q('h3', mi), br = q('.bs-mbar i', mi); if (h) h.textContent = bestLib() ? `${tot} de ${T} criaturas` : `${tot} de ${T} chefões`; if (br) br.style.width = 100 * tot / T + '%'; }
  }
  function capturar(slug, foto, via) {
    const e = estado(); if (!POR[slug] || e.cap[slug]) return false;
    e.cap[slug] = { quando: agora(), via: via || 'camera', foto: foto || null, visto: false }; guarda(e); if (typeof nuvemSalva === 'function') nuvemSalva(true); return true;
  }

  // ---------- a foto: cópia congelada de pedaços da tela ----------
  // els: elementos a fotografar (um embaixo do outro). marca: os que mostram o bug (ganham contorno vermelho).
  // linhas: numa tabela, só ficam as linhas desse conjunto (pra foto não carregar a lista inteira). cols: só essas colunas.
  let ultimaMarca = [];
  function retrato(els, { marca = [], linhas = null, cols = null } = {}) {
    ultimaMarca = marca.filter(Boolean);
    const caixa = document.createElement('div'); caixa.className = 'bs-ret';
    marca.forEach((m) => m && m.classList.add('bs-marca'));
    els.filter(Boolean).forEach((el) => {
      const c = el.cloneNode(true), w = el.getBoundingClientRect().width;
      // campo de formulário: o clone não leva o que a pessoa digitou, então copia
      const orig = qq('input,textarea,select', el), cop = qq('input,textarea,select', c);
      if (el.matches('input,textarea,select')) { orig.unshift(el); cop.unshift(c); }
      orig.forEach((o, i) => { const k = cop[i]; if (!k) return; if (o.tagName === 'TEXTAREA') k.textContent = o.value; else if (o.tagName === 'SELECT') qq('option', k).forEach((op, j) => { if (j === o.selectedIndex) op.setAttribute('selected', ''); else op.removeAttribute('selected'); }); else k.setAttribute('value', o.value); });
      if (linhas) qq('tbody tr', c).forEach((tr, i) => { if (!linhas.has(i)) tr.remove(); });
      if (cols) qq('tr', c).forEach((tr) => [...tr.children].forEach((td, i) => { if (!cols.includes(i)) td.remove(); }));
      [c, ...qq('*', c)].forEach((x) => { x.removeAttribute('id'); x.removeAttribute('data-test'); x.removeAttribute('onclick'); });
      c.style.width = cols ? 'max-content' : Math.round(w) + 'px'; c.style.maxWidth = 'none'; c.style.margin = '0';
      // os estilos do FlowDesk dependem de quem está em volta (ex.: .ch-filtros .busca svg): refaz a família em volta, sem caixa (display:contents)
      let fora = c, pai = el.parentElement;
      while (pai && pai !== document.body && !pai.matches('.conteudo')) { const w2 = document.createElement(pai.tagName === 'TABLE' || pai.tagName === 'TBODY' || pai.tagName === 'TR' ? 'div' : pai.tagName); w2.className = pai.className; w2.style.display = 'contents'; w2.appendChild(fora); fora = w2; pai = pai.parentElement; }
      const corpoW = document.createElement('div'); corpoW.className = document.body.className.replace(/\bbs-on\b/, ''); corpoW.style.display = 'contents'; corpoW.appendChild(fora);
      caixa.appendChild(corpoW);
    });
    marca.forEach((m) => m && m.classList.remove('bs-marca'));
    // mede fora da tela
    const fora = document.createElement('div'); fora.style.cssText = 'position:fixed;left:-99999px;top:0;visibility:hidden';
    fora.appendChild(caixa); document.body.appendChild(fora);
    const w = Math.ceil(caixa.offsetWidth), h = Math.ceil(caixa.offsetHeight); fora.remove();
    let html = caixa.outerHTML; if (html.length > 120000) html = '<div class="bs-ret"><p>Foto grande demais pra guardar.</p></div>';
    return { html, w, h };
  }
  // na hora do flagra, marca na própria tela onde está o bug (some sozinho)
  function marcaNaTela(els) {
    qq('.bs-alvo').forEach((a) => a.remove());
    const rs = els.filter(naTela).map((el) => el.getBoundingClientRect()); if (!rs.length) return;
    const x0 = Math.min(...rs.map((r) => r.left)), y0 = Math.min(...rs.map((r) => r.top)), x1 = Math.max(...rs.map((r) => r.right)), y1 = Math.max(...rs.map((r) => r.bottom));
    const a = document.createElement('div'); a.className = 'bs-alvo bs-o'; a.setAttribute('aria-hidden', 'true');
    a.style.cssText = `left:${x0 - 8}px;top:${y0 - 8}px;width:${x1 - x0 + 16}px;height:${y1 - y0 + 16}px`;
    a.innerHTML = '<i></i><i></i><i></i><i></i><span>A FOTO PEGOU ESTA PARTE</span>'; document.body.appendChild(a);
    setTimeout(() => a.classList.add('bs-sai'), 3600); setTimeout(() => a.remove(), 4200);
  }
  // desenha a foto guardada dentro de um quadro, encolhida pra caber na largura (e na altura, se tiver)
  function pintaFoto(quadro, foto, alturaMax) {
    if (!quadro || !foto) return;
    quadro.innerHTML = foto.html; const r = quadro.firstElementChild; if (!r) return;
    const W = quadro.clientWidth || 300, H = alturaMax || 0;
    let k = Math.min(1, W / foto.w); if (H) k = Math.min(k, H / foto.h);
    r.style.width = foto.w + 'px'; r.style.transform = `scale(${k})`;
    if (!H) { quadro.style.height = Math.ceil(foto.h * k) + 'px'; return; }
    const alt = Math.min(H, Math.max(96, Math.ceil(foto.h * k))); quadro.style.height = alt + 'px';
    r.style.left = Math.max(0, (W - foto.w * k) / 2) + 'px'; r.style.top = Math.max(0, (alt - foto.h * k) / 2) + 'px';
  }

  // ---------- detectores: o bug está NA TELA agora? ----------
  const naTela = (el) => { if (!el || !el.getClientRects().length) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const pagina = () => document.body.dataset.page;
  const semAc = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const temAcento = (s) => semAc(s) !== String(s || '').toLowerCase();
  const linhasNaTela = () => qq('#linhas tr[data-href]').filter(naTela).map((tr) => ({ tr, id: Number((tr.dataset.href.match(/id=(\d+)/) || [])[1]) }));
  const idxLinha = (tr) => qq('#linhas tr').indexOf(tr);
  const chamado = (id) => dados().chamados.find((x) => x.id === id);
  const tabela = () => q('.ch-tab');
  const val = (s) => (q(s) ? q(s).value : '');
  const D = [
    { slug: 'duplicador', fala: 'Flagra! Dois chamados iguais, criados no mesmo segundo.', ve() {
      if (pagina() !== 'chamados') return null;
      const vis = linhasNaTela().map((l) => ({ ...l, c: chamado(l.id) })).filter((l) => l.c && l.c.criadoPor === 'Você');
      for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
        const a = vis[i], b = vis[j];
        if (a.c.titulo.trim().toLowerCase() === b.c.titulo.trim().toLowerCase() && Math.abs(new Date(a.c.criadoEm) - new Date(b.c.criadoEm)) < 3000)
          return retrato([tabela()], { marca: [a.tr, b.tr], linhas: new Set([idxLinha(a.tr), idxLinha(b.tr)]), cols: [0, 1, 4] });
      }
      return null; } },
    { slug: 'fantasma-em-branco', fala: 'Flagra! Um chamado sem nome, só com espaços.', ve() {
      if (pagina() === 'chamado') { const c = chamado(Number(qs.get('id'))), h = q('.topo h2'); return c && c.titulo.length && !c.titulo.trim() && naTela(h) ? retrato([q('.topo'), q('.meta')], { marca: [h] }) : null; }
      if (pagina() !== 'chamados') return null;
      const l = linhasNaTela().find((x) => { const c = chamado(x.id); return c && c.titulo.length && !c.titulo.trim(); });
      return l ? retrato([tabela()], { marca: [l.tr], linhas: new Set([idxLinha(l.tr)]), cols: [0, 1, 2] }) : null; } },
    { slug: 'ressuscitado', fala: 'Flagra! O título de 100 caracteres, que passava, foi recusado.', ve() {
      if (pagina() !== 'novo-chamado') return null; const e = q('[data-test=erro-titulo]');
      return e && naTela(e) && /até 100/.test(e.textContent) && val('#titulo').trim().length === 100 ? retrato([q('#titulo').closest('.campo')], { marca: [e] }) : null; } },
    { slug: 'fiscal-da-fronteira', fala: 'Flagra! O anexo de exatamente 5 MB foi recusado.', ve() {
      if (pagina() !== 'novo-chamado') return null; const e = q('[data-test=erro-anexo]');
      let t = 0; try { t = +sessionStorage.getItem('fd:best-5mb') || 0; } catch (x) { /* sem sessionStorage */ }
      return e && naTela(e) && /5 MB/.test(e.textContent) && Date.now() - t < 10 * 60000 ? retrato([q('#anexo').closest('.campo')], { marca: [e] }) : null; } },
    { slug: 'devorador-de-acentos', fala: 'Flagra! A busca com acento não acha o chamado que está lá.', ve() {
      if (pagina() !== 'chamados' || !BUG.buscaAcento) return null; const v = val('#busca').trim(), vazia = q('[data-test=lista-vazia]');
      if (!v || !temAcento(v) || !naTela(vazia)) return null;
      return dados().chamados.some((c) => semAc(c.titulo).includes(semAc(v))) ? retrato([q('.ch-filtros .busca'), tabela()], { marca: [q('#busca'), vazia.closest('tr')], cols: [0, 1, 2, 3, 4] }) : null; } },
    { slug: 'cortador-de-emoji', fala: 'Flagra! A busca com emoji travou em "Carregando".', ve() {
      if (pagina() !== 'chamados' || !BUG.buscaEmoji) return null; const v = val('#busca').trim(), car = q('[data-test=carregando]');
      if (!v || !naTela(car) || v.length < 30) return null; const u = v.charCodeAt(29);
      return u >= 0xd800 && u <= 0xdbff ? retrato([q('.ch-filtros .busca'), tabela()], { marca: [q('#busca'), car.closest('tr')], cols: [0, 1, 2, 3, 4] }) : null; } },
    { slug: 'bisbilhoteiro', fala: 'Flagra! O rascunho de outra pessoa apareceu na sua conta.', ve() {
      if (pagina() !== 'novo-chamado' || !BUG.rascunho) return null; const rs = LS.get(RASCUNHO, null), d = dados();
      if (!rs || !(rs.titulo || rs.descricao) || val('#titulo') !== (rs.titulo || '') || val('#descricao') !== (rs.descricao || '')) return null;
      if (d.meuRascunho === (rs.titulo || '') + '|' + (rs.descricao || '')) return null;
      const t = q('#titulo').closest('.campo'), ds = q('#descricao').closest('.campo');
      return naTela(t) ? retrato([q('.eu'), t, ds], { marca: [q('#titulo'), q('#descricao')] }) : null; } },
    { slug: 'ladrao-de-hoje', fala: 'Flagra! "Últimos dias" e o chamado de hoje sumiu.', ve() {
      if (pagina() !== 'chamados' || !(BUG.periodo || (typeof BUG_D1 === 'function' && BUG_D1()))) return null;
      const per = +val('#fPer') || 0; if (!per || !naTela(tabela())) return null;
      const h0 = new Date(); h0.setHours(0, 0, 0, 0); const b = val('#busca').trim().toLowerCase(), st = val('#filtro'), cli = val('#fCli');
      const deHoje = dados().chamados.filter((c) => new Date(c.criadoEm) >= h0 && (!st || c.status === st) && (!cli || c.cliente === cli) && (!b || c.titulo.toLowerCase().includes(b)));
      const vis = new Set(qq('#linhas tr[data-href]').map((tr) => Number((tr.dataset.href.match(/id=(\d+)/) || [])[1])));
      if (!deHoje.length || deHoje.some((c) => vis.has(c.id))) return null;
      return retrato([q('.ch-f2'), tabela()], { marca: [q('#fPer')], linhas: new Set([0, 1, 2, 3]), cols: [0, 1, 4] }); } },
    { slug: 'filtro-distraido', fala: 'Flagra! Cliente escolhido, e aparece chamado de outro cliente.', ve() {
      if (pagina() !== 'chamados' || !(typeof BUG_D1 === 'function' && BUG_D1())) return null; const cli = val('#fCli'), st = val('#filtro');
      if (!cli || !st) return null; const fora = linhasNaTela().filter((l) => { const c = chamado(l.id); return c && c.cliente !== cli; }).slice(0, 3);
      return fora.length ? retrato([q('.ch-f2'), tabela()], { marca: [q('#fCli'), ...fora.map((l) => l.tr)], linhas: new Set(fora.map((l) => idxLinha(l.tr))), cols: [0, 1, 2, 3] }) : null; } },
    { slug: 'esquecido', fala: 'Flagra! Filtros limpos, e a lista ainda filtrada pela busca antiga.', ve() {
      if (pagina() !== 'chamados' || !(typeof BUG_D1 === 'function' && BUG_D1())) return null;
      if (val('#busca') || val('#filtro') || val('#fCli') || val('#fPer') || qs.get('massa')) return null;
      const esperado = [...dados().chamados].sort((a, c) => c.id - a.id).slice(0, 20).map((c) => c.id);
      const vis = qq('#linhas tr[data-href]').map((tr) => Number((tr.dataset.href.match(/id=(\d+)/) || [])[1]));
      return naTela(tabela()) && vis.length < esperado.length ? retrato([q('.ch-filtros .busca'), q('.ch-f2'), tabela()], { marca: [q('#busca')], linhas: new Set([0, 1, 2, 3]), cols: [0, 1, 3] }) : null; } },
    // Desafio 2: a Câmera Muda (no celular, o botão de foto é só um ícone, sem nome) e o Pesadão (fotos grandes travam a tela do chamado)
    { slug: 'camera-muda', fala: 'Flagra! No celular, o botão de foto é só um ícone. Quem escuta a tela não sabe o que ele faz.', ve() {
      if (pagina() !== 'novo-chamado' || innerWidth > 640) return null; const b = q('#fotoAdd'); if (!b || !naTela(b)) return null;
      const tx = q('.foto-tx', b), nome = (b.getAttribute('aria-label') || b.getAttribute('title') || '').trim() || (tx && getComputedStyle(tx).display !== 'none' ? tx.textContent.trim() : '');
      return nome ? null : retrato([q('[data-test=campo-fotos]')], { marca: [b] }); } },
    { slug: 'pesadao', fala: 'Flagra! Fotos grandes, e a tela do chamado demorou segundos pra aparecer.', ve() {
      if (pagina() !== 'chamado' || !(window.__fdLenta > 6)) return null; const s2 = q('[data-test=chamado-fotos]');
      return s2 && naTela(s2) ? retrato([s2.closest('.sec') || s2], { marca: [s2] }) : null; } },
    { slug: 'sumico-do-celular', fala: 'Flagra! No celular, o botão de novo chamado sumiu.', ve() {
      if (pagina() !== 'chamados' || !BUG.layout || innerWidth > 600) return null; const b = q('[data-test=novo-chamado]');
      return b && !b.getClientRects().length && naTela(q('.ch-topo')) ? retrato([q('.ch-topo'), q('.ch-filtros .busca')], { marca: [q('.ch-topo')] }) : null; } },

    // raros selvagens (só depois que o Bestiário abre, no EP22)
    { slug: 'vigesimo-primeiro', fala: 'Flagra! Vinte e um chamados no filtro, e a lista só mostra vinte.', ve() {
      if (!bestLib() || pagina() !== 'chamados') return null; const L = window.__fdLista, trs = qq('#linhas tr[data-href]');
      if (!L || L.vis < 20 || L.total !== L.vis + 1 || trs.length !== L.vis || q('#maisCh')) return null;
      const ult = trs[trs.length - 1]; return naTela(ult) ? retrato([tabela()], { marca: [ult], linhas: new Set([trs.length - 3, trs.length - 2, trs.length - 1]), cols: [0, 1, 4] }) : null; } },
    { slug: 'atropelador', fala: 'Flagra! Duas mudanças saindo do mesmo status: uma aba passou por cima da outra.', ve() {
      if (!bestLib() || pagina() !== 'chamado') return null; const hs = qq('[data-test=historico] > div');
      for (let i = 1; i < hs.length; i++) { const a = hs[i - 1].textContent.match(/Status mudou de (.+?) para /), b = hs[i].textContent.match(/Status mudou de (.+?) para /);
        if (a && b && a[1] === b[1] && naTela(hs[i])) return retrato([hs[i].closest('.sec')], { marca: [hs[i - 1], hs[i]] }); }
      return null; } },
    { slug: 'relogio-parado', fala: 'Flagra! A sua mensagem aparece mais cedo que a resposta que veio antes dela.', ve() {
      if (!bestLib() || pagina() !== 'chat') return null; const d = dados(), cn = d.chat[qs.get('canal')] ? qs.get('canal') : 'time-produto', l = d.chat[cn] || [], els = qq('#lista .msg');
      if (els.length !== l.length) return null; const min = (x) => Math.floor(new Date(x).getTime() / 60000);
      for (let i = 1; i < l.length; i++) if (l[i].de === 'voce' && min(l[i].quando) < min(l[i - 1].quando) && naTela(els[i])) return retrato([els[i - 1], els[i]], { marca: [els[i]] });
      return null; } },
    { slug: 'intrometido', fala: 'Flagra! No celular, o painel do time cobre a caixa de mensagem.', ve() {
      if (!bestLib() || pagina() !== 'chat' || innerWidth > 600) return null; const tx = q('#tx'), qm = q('.quem'); if (!tx || !qm || !naTela(qm)) return null;
      const r = tx.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) return null; const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return el && qm.contains(el) ? retrato([q('.composer'), qm], { marca: [qm] }) : null; } },
    { slug: 'contador-atrasado', fala: 'Flagra! A tela de Clientes não conta os chamados que você criou.', ve() {
      if (!bestLib() || pagina() !== 'clientes') return null; const trs = qq('[data-test=linha-cliente]');
      for (let i = 0; i < trs.length; i++) { const nm = (q('b', trs[i]) || {}).textContent, td = q('[data-test=cliente-chamados]', trs[i]); if (!nm || !td) continue;
        const real = dados().chamados.filter((c) => c.cliente === nm).length; if (+td.textContent !== real && naTela(td)) return retrato([trs[i].closest('table')], { marca: [td], linhas: new Set([i]) }); }
      return null; } },
    { slug: 'disfarcado', fala: 'Flagra! O nome virou formatação em vez de aparecer como texto.', ve() {
      if (!bestLib() || pagina() !== 'dashboard') return null; const h = q('[data-test=titulo-pagina]');
      return h && naTela(h) && q('b,i,u,s,em,strong', h) ? retrato([q('.saud') || h], { marca: [h] }) : null; } },
  ];

  // ---------- overlays (mistério e captura) ----------
  let volta = null, misT = [];
  function overlays() {
    if (!overlays.ja) { overlays.ja = true; setTimeout(() => entregaChefao().catch(() => {}), 0); }
    if (q('#bsCap')) return;
    const o = document.createElement('div'); o.className = 'bs-o';
    o.innerHTML = `<div class="bs-flash" id="bsFlash"></div>
      <div class="bs-pol" id="bsPol" role="status" aria-live="polite"><button type="button" class="bs-pfecha" id="bsPolF" aria-label="Fechar foto">✕</button><div class="bs-foto" id="bsFoto"></div><span class="bs-carimbo">FLAGRA</span><p id="bsPolTx"></p><small id="bsPolSub"></small></div>
      <div class="bs-mis" id="bsMis" role="dialog" aria-modal="true" aria-label="Criatura capturada"><div class="bs-box"><div class="bs-palco"><div class="bs-halo"></div><div class="bs-aura"></div><div class="bs-bicho" id="bsMisBicho"></div></div><div class="bs-mtx">O QUE SERÁ?</div></div></div>
      <div class="bs-cap" id="bsCap" role="dialog" aria-modal="true" aria-labelledby="bsCapNome"><div class="bs-box"><div class="bs-palco"><div class="bs-raios"></div><div class="bs-anelc"></div><div class="bs-bicho" id="bsCapBicho"></div><div class="bs-cflash"></div></div>
        <div class="bs-rotc" id="bsCapRot"></div><h2 id="bsCapNome"></h2><p class="bs-csub" id="bsCapSub"></p>
        <div class="bs-cbt"><button type="button" id="bsCapVer">Ver no bestiário</button><button type="button" class="bs-sec2" id="bsCapFecha">Continuar</button></div></div></div>
      <div class="bs-capB" id="bsCapB" role="dialog" aria-modal="true" aria-labelledby="bsBNome"><canvas id="bsBCv"></canvas><div class="bb-raios"></div><div class="bb-vinheta"></div>
        <div class="bb-caixa"><div class="bb-palco"><img class="bb-port" src="${IMG}portal.webp" alt=""><div class="bb-onda"></div><div class="bb-onda bb-o2"></div><div class="bb-bicho" id="bsBBicho"></div>
          <svg class="bb-racha" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 50 L44 38 L47 30 L40 18"/><path d="M50 50 L61 44 L66 47 L80 40"/><path d="M50 50 L56 61 L53 70 L60 84"/><path d="M50 50 L38 55 L33 52 L20 58"/><path d="M50 50 L58 36 L64 30 L67 18"/><path d="M50 50 L42 63 L36 66 L31 80"/></svg>
          <div class="bb-selo" aria-hidden="true">DERROTADO</div></div>
          <div class="bb-rot" id="bsBRot"></div><div class="bb-tit" id="bsBTit" aria-label="Chefão"></div><h2 class="bb-nome" id="bsBNome"></h2>
          <div class="bb-slots" id="bsBSlots" aria-hidden="true"></div><p class="bb-sub" id="bsBSub"></p>
          <div class="bb-bt"><button type="button" id="bsBRep" data-test="reportar-chefao" hidden>Reportar esse bug</button><button type="button" id="bsBVer">Ver no Bosstiário</button><button type="button" class="bs-sec2" id="bsBFecha">Continuar</button></div></div>
        <div class="bb-clarao"></div></div>`;
    document.body.appendChild(o);
    q('#bsPolF').onclick = () => { q('#bsPol').className = 'bs-pol'; };
    q('#bsCapFecha').onclick = fechaCap;
    q('#bsBFecha').onclick = fechaB;
    // tirou a foto do chefão no meio de um desafio: o report do bug já abre com a foto como evidência e o card do desafio escolhido
    q('#bsBRep').onclick = () => { const s2 = q('#bsBVer').dataset.s; fechaB(); reporta(s2); };
    q('#bsBVer').onclick = () => { const s2 = q('#bsBVer').dataset.s; fechaB(); if (pagina() === 'bestiario') { if (aba !== 'boss') { aba = 'boss'; montaAba(s2); } abre(s2); } else location.href = 'bestiario.html#' + s2; };
    q('#bsCapVer').onclick = () => { const s = q('#bsCapVer').dataset.s; fechaCap();
      if (s === '!dip' || s === '!mit') { if (q('#bsMitCard') && (pagina() === 'bestiario' || pagina() === 'hall')) { if (s === '!dip') diplomaMit(); else q('#bsMitCard').scrollIntoView({ block: 'center', behavior: 'smooth' }); } else location.href = 'bestiario.html#' + (s === '!dip' ? 'diploma' : 'mitico'); return; }
      if (pagina() === 'bestiario') { abre(s); } else location.href = 'bestiario.html#' + s; };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (q('#bsCapB').classList.contains('on')) fechaB(); else if (q('#bsCap').classList.contains('on')) fechaCap(); else q('#bsPol').className = 'bs-pol'; } });
  }
  // ---------- captura do chefão: o portal abre, a sombra racha, explode e o chefão aparece ----------
  let bRaf = 0, bT = [];
  function brasas(cv, centro) {
    const ctx = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const P = [], ini = performance.now(), cores = ['#ffd166', '#ff7a1a', '#ff5a2e', '#fff1e0', '#ffb39e']; let estourou = false;
    function passo(agora) {
      const t = agora - ini, [cx, cy] = centro(); ctx.clearRect(0, 0, innerWidth, innerHeight);
      if (t < 1850) { for (let k = 0; k < 7; k++) { const a = Math.random() * 6.28, R = Math.max(innerWidth, innerHeight) * (0.45 + Math.random() * 0.25); P.push({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, tipo: 'in', v: 2 + Math.random() * 3 }); } }
      else if (!estourou) { estourou = true;
        for (let k = 0; k < 190; k++) { const a = Math.random() * 6.28, v = 4 + Math.random() * 14; P.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, s: 2 + Math.random() * 6, c: Math.random() < 0.18 ? '#4a1f5e' : cores[k % cores.length], tipo: 'fora', vida: 1 }); } }
      else if (Math.random() < 0.45) { const a = Math.random() * 6.28, R = 100 + Math.random() * 140; P.push({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, vy: -0.6 - Math.random() * 1.2, tipo: 'brasa', vida: 1, s: 1 + Math.random() * 2.5 }); }
      for (let i = P.length - 1; i >= 0; i--) { const p = P[i];
        if (p.tipo === 'in') { const dx = cx - p.x, dy = cy - p.y, d = Math.hypot(dx, dy); p.v *= 1.06; const nx = p.x + dx / d * p.v, ny = p.y + dy / d * p.v;
          ctx.strokeStyle = 'rgba(255,120,60,' + Math.min(1, 160 / d) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(nx, ny); ctx.stroke(); p.x = nx; p.y = ny; if (d < 40) P.splice(i, 1); }
        else if (p.tipo === 'fora') { p.vy += 0.2; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vida -= 0.006;
          ctx.save(); ctx.globalAlpha = Math.max(0, p.vida); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(0, -p.s); ctx.lineTo(p.s * 0.7, -p.s * 0.2); ctx.lineTo(p.s * 0.4, p.s); ctx.lineTo(-p.s * 0.6, p.s * 0.5); ctx.closePath(); ctx.fill(); ctx.restore();
          if (p.vida <= 0 || p.y > innerHeight + 40) P.splice(i, 1); }
        else { p.y += p.vy; p.vida -= 0.015; ctx.globalAlpha = Math.max(0, Math.sin(p.vida * Math.PI)); ctx.fillStyle = '#ffb36b'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 6.28); ctx.fill(); ctx.globalAlpha = 1; if (p.vida <= 0) P.splice(i, 1); } }
      bRaf = requestAnimationFrame(passo);
    }
    bRaf = requestAnimationFrame(passo);
  }
  function chefao(slug, op = {}) {
    const el = q('#bsCapB'), [, nm] = POR[slug], [k, portal] = PORTAL[slug], calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    volta = document.activeElement; bT.forEach(clearTimeout); bT = []; cancelAnimationFrame(bRaf);
    const e = estado(), doCovil = chefoes().filter((b) => PORTAL[b[0]][0] === k), n = doCovil.filter((b) => e.cap[b[0]]).length;
    q('#bsBBicho').innerHTML = sombra(slug) + `<img class="bb-cor" src="${IMG}${slug}.webp" alt="">`;
    q('#bsBRot').textContent = `${COVIL[k][0].toUpperCase()} · PORTAL ${portal}`;
    q('#bsBTit').innerHTML = [...'CHEFÃO'].map((ch, i) => `<span style="animation-delay:${i * 70}ms">${ch}</span>`).join('');
    q('#bsBNome').textContent = nm;
    q('#bsBSlots').innerHTML = doCovil.map((b) => `<span class="bb-sl ${e.cap[b[0]] && b[0] !== slug ? 'ok' : ''} ${b[0] === slug ? 'vai' : ''}"></span>`).join('');
    q('#bsBSub').textContent = `${n} de ${doCovil.length} chefões do covil · +${RAR.b[2]} pontos de caçador`;
    q('#bsBVer').dataset.s = slug;
    const cv = cardDaVez(dados()), rep = q('#bsBRep'); rep.hidden = !!op.semReport || !(cv === 'FD-118' || cv === 'FD-130') || jaReportou(slug);
    if (!rep.hidden) { rep.textContent = `Reportar esse bug no ${cv}`; q('#bsBVer').className = 'bs-sec2'; } else q('#bsBVer').className = '';
    const foco = () => (rep.hidden ? q('#bsBVer') : rep).focus();
    el.className = 'bs-capB on';
    if (calmo) { el.classList.add('f1', 'f2', 'f3', 'f4', 'f5', 'f6'); foco(); return; }
    void el.offsetWidth; brasas(q('#bsBCv'), () => { const r = q('#bsBBicho').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const em = (ms, fn) => bT.push(setTimeout(fn, ms));
    el.classList.add('f1');
    em(1450, () => el.classList.add('f2'));
    em(1900, () => el.classList.add('f3'));
    em(2350, () => el.classList.add('f4'));
    em(3150, () => el.classList.add('f5'));
    em(3900, () => { el.classList.add('f6'); foco(); });
  }
  // report do bug a partir do chefão fotografado: abre o formulário com a foto como evidência e o card do desafio escolhido
  function reporta(slug) { novaTarefa(() => { if (pagina() === 'bestiario') pintaTudo(); }, { foto: true, evid: 'foto-do-chefao.png', chefao: slug }); }
  const BUG_DO = { 'filtro-distraido': ['d1', 'combina'], 'ladrao-de-hoje': ['d1', 'hoje'], esquecido: ['d1', 'limpar'], comilao: ['d2', 'api'], 'camera-muda': ['d2', 'nome'], pesadao: ['d2', 'tempo'] };
  const casaBug = (slug, t) => { const [dz, k] = BUG_DO[slug] || []; if (dz === 'd1' && typeof D1_BUGS !== 'undefined') { const b = D1_BUGS.find((x) => x[0] === k); return !!b && b[1].test(t); } if (dz === 'd2' && typeof D2_BUGS !== 'undefined') { const b = D2_BUGS.find((x) => x[0] === k); return !!b && b[1].test(t) && b[2].test(t); } return false; };
  function jaReportou(slug) { const cv = cardDoCovil(slug); return dados().cards.find((c) => c.tipo === 'bug' && (c.chefao === slug || (c.relacionado === cv && casaBug(slug, textoBug(c))))) || null; }
  // o Comilão não aparece na tela: quando o report prova o bug (201 com foto de mais de 5 MB), ele é derrotado ali mesmo, e o report vira a foto
  window.bsFlagraRelato = (slug, el) => { if (pego(slug)) return; const f = el ? retrato([el]) : null; if (!capturar(slug, f, 'report')) return; misterio('b', sombra(slug), () => chefao(slug, { semReport: true })); };
  const cardDoCovil = (slug) => (PORTAL[slug] ? (PORTAL[slug][0] === 1 ? 'FD-118' : 'FD-130') : null);
  // segunda chance: se o aluno fechou a captura sem reportar, a ficha do chefão (Bosstiário) mostra o botão enquanto o desafio estiver aberto
  function noDesafio(slug) {
    const cv = cardDaVez(dados()); if (!cv || cv !== cardDoCovil(slug)) return '';
    const rep = jaReportou(slug);
    return `<div class="bs-est bs-nodes"><h3>No desafio</h3>${rep ? `<p data-test="ficha-reportado">Reportado no ${esc(rep.id)}, ligado ao ${cv}.</p>` : `<p>A foto não vale ponto. O que conta é o bug reportado no ${cv}.</p><button type="button" class="bs-rep" data-s="${slug}" data-test="ficha-reportar">Reportar esse bug no ${cv}</button>`}</div>`;
  }
  function fechaB() { bT.forEach(clearTimeout); cancelAnimationFrame(bRaf); q('#bsCapB').className = 'bs-capB'; if (pagina() === 'bestiario') pintaTudo(); if (volta && volta.focus) volta.focus(); }

  // a cor gira entre as três raridades e para na de verdade
  function misterio(tipo, arte, depois) {
    const el = q('#bsMis'); misT.forEach(clearTimeout); misT = [];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { depois(); return; }
    q('#bsMisBicho').innerHTML = arte;
    const passos = [160, 165, 175, 190, 210, 240, 280, 330, 400], ordem = ['c', 'r', 'l'], seq = passos.map((_, k) => ordem[k % 3]);
    seq[seq.length - 1] = tipo === 'l' ? 'r' : 'l'; seq.push(tipo);
    el.style.setProperty('--m', COR_R[seq[0]]); el.className = 'bs-mis on';
    let t = 0; seq.forEach((r, k) => { misT.push(setTimeout(() => el.style.setProperty('--m', COR_R[r]), t)); t += passos[k] || 0; });
    misT.push(setTimeout(() => el.classList.add('bs-pousou'), t));
    misT.push(setTimeout(() => { el.className = 'bs-mis'; depois(); }, t + 500));
  }
  function captura(slug) {
    const [, nm, f, t] = POR[slug], c = q('#bsCap'); volta = document.activeElement;
    c.style.setProperty('--r', RAR[t][1]); c.className = 'bs-cap on bs-r-' + t;
    q('#bsCapBicho').innerHTML = corpo(slug);
    q('#bsCapRot').textContent = t === 'b' ? 'CHEFÃO DERROTADO' : `NOVA CRIATURA · ${RAR[t][0].toUpperCase()}`;
    q('#bsCapVer').textContent = t === 'b' ? 'Ver no Bosstiário' : 'Ver no bestiário';
    q('#bsCapNome').textContent = nm;
    q('#bsCapSub').textContent = t === 'b' ? `${COVIL[PORTAL[slug][0]][0]} · portal ${PORTAL[slug][1]} · +${RAR[t][2]} pontos de caçador. A ficha dele já está aberta, com a sua foto.` : `${FAM[f]} · +${RAR[t][2]} pontos de caçador. A ficha dele já está aberta, com a sua foto.`;
    q('#bsCapVer').dataset.s = slug;
    void c.offsetWidth; c.classList.add('bs-go'); setTimeout(() => q('#bsCapVer').focus(), 1700);
  }
  function fechaCap() { setTimeout(mitConfere, 400); q('#bsCap').className = 'bs-cap'; if (pagina() === 'bestiario') pintaTudo(); if (volta && volta.focus) volta.focus(); }

  // ---------- a câmera ----------
  const CAM_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9zm3 4.5a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>';
  // chefão entregue na conta: aluno que achou o bug e ficou sem ele por falha do site. A chave é o ID público da conta (o mesmo do mural) ou o começo do número do relato que ela enviou, nunca o email
  const ENTREGA = { '88AC66': ['esquecido'], 'ddb34919': ['esquecido'] };
  async function entregaChefao() {
    if (!/^(bestiario|dashboard)$/.test(pagina()) || !bossLib() || typeof idPublico !== 'function' || !(window.crypto && crypto.subtle)) return;
    const slug = [await idPublico(), ...LS.get(chaveRelatos(), []).map((x) => String(x.id).slice(0, 8))].flatMap((k) => ENTREGA[k] || []).find((x) => !pego(x));
    if (slug) setTimeout(() => window.bsFlagraRelato(slug), 900);
  }
  function poeCamera() {
    if (q('#bsCam') || !sessao()) return;
    acendeComuns();
    overlays(); document.body.classList.add('bs-on'); setTimeout(mitConfere, 1200);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'bs-cam bs-o'; b.id = 'bsCam'; b.dataset.test = 'camera-evidencia';
    b.innerHTML = CAM_SVG + `<span class="bs-rolo" id="bsRolo"></span>`; document.body.appendChild(b);
    const atualiza = () => { const n = restam(); q("#bsRolo").innerHTML = `<b>restam ${n}</b><span class="bs-rolo-d"> · 12 fotos por dia</span>`; b.setAttribute('aria-label', `Câmera de evidência: ${n} ${n === 1 ? 'foto' : 'fotos'} hoje`); b.title = 'Câmera de evidência'; b.classList.toggle('bs-vazio', !n); /* sem filme a câmera ainda pega criatura e chefão novos: não fica desabilitada */ };
    atualiza(); b.onclick = () => { fotografa(); atualiza(); };
  }
  // a câmera fica ocupada enquanto a foto revela (nada de gastar o rolo com cliques seguidos)
  let fotoAte = 0;
  function fotografa() {
    if (Date.now() < fotoAte) return;
    const e = estado();
    let achou = null, jaTem = null;
    for (const d of D) { let f = null; try { f = d.ve(); } catch (x) { f = null; } if (!f) continue; if (!pego(d.slug)) { achou = { d, f }; break; } if (!jaTem) jaTem = { d, f }; }
    // foto certeira (pega uma criatura ou um chefão novo) não gasta filme e funciona até com o rolo vazio: o desafio nunca trava
    if (!achou && !restam(e)) return toast('O rolo de hoje acabou. Amanhã tem mais 12 fotos. Foto que pega uma criatura nova não gasta filme.', true);
    if (!achou) { gasta(e); guarda(e); }
    fotoAte = Date.now() + 3500;
    const fl = q('#bsFlash'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
    const pol = q('#bsPol'), sobra = restam(), resto = `Sobraram ${sobra} ${sobra === 1 ? 'foto' : 'fotos'} no rolo de hoje.`;
    const mostra = (foto) => { pol.className = 'bs-pol on' + (achou ? ' bs-flagra' : ''); q('#bsFoto').innerHTML = ''; requestAnimationFrame(() => pintaFoto(q('#bsFoto'), foto, 190)); };
    if (achou) {
      capturar(achou.d.slug, achou.f, 'camera'); marcaNaTela(ultimaMarca);
      mostra(achou.f); q('#bsPolTx').textContent = achou.d.fala; q('#bsPolSub').textContent = ehChefao(achou.d.slug) ? 'Um chefão apareceu nesta foto…' : 'Uma criatura apareceu nesta foto…';
      setTimeout(() => { pol.className = 'bs-pol'; if (ehChefao(achou.d.slug)) misterio('b', sombra(achou.d.slug), () => chefao(achou.d.slug)); else misterio(POR[achou.d.slug][3], corpo(achou.d.slug), () => captura(achou.d.slug)); }, 1600);
    } else {
      const snap = lendLiga() && lendToken() ? retratoTela() : null;
      let txN, subN;
      if (jaTem) { mostra(jaTem.f); txN = `${POR[jaTem.d.slug][1]} já está no seu ${ehChefao(jaTem.d.slug) ? 'Bosstiário' : 'bestiário'}.`; subN = resto; }
      else {
        // foto comum: o pedaço da tela que está no meio, do tamanho de um painel
        let alvo = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
        while (alvo && alvo.parentElement && !alvo.parentElement.matches('.conteudo,.main,body') && alvo.getBoundingClientRect().height < Math.min(260, innerHeight * .35)) alvo = alvo.parentElement;
        const ok = alvo && alvo.closest('.conteudo'); mostra(ok ? retrato([alvo]) : null); if (ok) marcaNaTela([alvo]); txN = 'Nada de estranho nesta foto.'; subN = 'A foto precisa mostrar o bug acontecendo. ' + resto;
      }
      const fim = () => { q('#bsPolTx').textContent = txN; q('#bsPolSub').textContent = subN; };
      if (!snap) return fim();
      // pode ter um lendário nesta foto: só o servidor sabe
      q('#bsPolTx').textContent = 'Revelando a foto…'; q('#bsPolSub').textContent = ''; fotoAte = Date.now() + 7000;
      // a mesma foto vale pro lendário do mês e, pra quem já liberou, pro mítico
      const nome = hallEscolha() === true ? (contaNuvem().nome || '') : '', mitVale = mitLocal() && !estado().mitCap;
      const espera = (pr) => Promise.race([pr, new Promise((ok) => setTimeout(() => ok(null), 6000))]).catch(() => null);
      Promise.all([espera(lendPede('/lend/foto', { snap, nome })), mitVale ? espera(mitPede('/mit/foto', { snap, nome })) : null]).then(([r, rm]) => {
        fotoAte = Date.now() + 1500;
        const k = r && r.ok && r.j && r.j.pegou, x = k && LD && LD.lend.find((y) => y.k === k);
        if (x && x.cap) {
          pol.className = 'bs-pol on bs-flagra'; q('#bsPolTx').textContent = x.cap.fala; q('#bsPolSub').textContent = 'Um lendário apareceu nesta foto…';
          LS.set('fd:vivo-meu-l', Date.now());  // o aviso "alguém pegou um lendário" não aparece pra quem pegou
          setTimeout(() => { pol.className = 'bs-pol'; misterio('l', `<img src="${x.cap.arte}" alt="">`, () => capturaLend(x)); }, 1600); return;
        }
        const m = rm && rm.ok && rm.j;
        if (m && m.pegou && m.cap) {
          pol.className = 'bs-pol on bs-flagra bs-pmit'; q('#bsPolTx').textContent = m.cap.fala; q('#bsPolSub').textContent = 'O mítico apareceu nesta foto…';
          LS.set('fd:vivo-meu-m', Date.now());
          setTimeout(() => { pol.className = 'bs-pol'; misterio('m', `<img src="${m.cap.arte}" alt="">`, () => capturaMit(m.cap)); }, 1600); return;
        }
        if (m && m.quente) { txN = 'O ar ficou estranho aqui…'; subN = 'Tem alguma coisa quase aparecendo nesta tela. ' + resto; }
        fim();
      });
    }
  }

  // ---------- lendários do mês ----------
  // As charadas, a conferência da foto e as artes ficam no servidor de progresso (precisa da conta na nuvem).
  // Cada raro capturado vale 1 pista no mês, e o aluno escolhe em qual lendário usar. Aqui só vai um retrato genérico da tela.
  const lendLiga = () => typeof NUVEM !== 'undefined' && NUVEM;
  const lendToken = () => { try { return contaNuvem().token || null; } catch (x) { return null; } };
  const rarosPegos = (e = estado()) => lista().filter((b) => b[3] === 'r' && e.cap[b[0]]).map((b) => b[0]);
  let LD = null, ldErro = '', ldVai = null;
  async function lendPede(rota, extra) {
    if (!lendToken() && typeof nuvemEnvia === 'function') await nuvemEnvia();
    const t = lendToken(); if (!t) { ldErro = 'conta'; return null; }
    const r = await nuvemPede(rota, { t, raros: rarosPegos(), ...(extra || {}) });
    if (r.status === 401) { try { guardaConta(sessao(), { token: undefined }); } catch (x) { /* sem conta */ } ldErro = 'conta'; return r; }
    if (r.j && Array.isArray(r.j.lend)) { LD = r.j; ldErro = ''; } else if (!r.ok) ldErro = 'rede';
    return r;
  }
  function lendCarrega() {
    if (!lendLiga()) return Promise.resolve(null);
    if (!ldVai) ldVai = lendPede('/lend/mes').catch(() => { ldErro = 'rede'; }).finally(() => { ldVai = null; if (pagina() === 'bestiario' && aba !== 'boss') pintaTudo(); });
    return ldVai;
  }
  // retrato da tela que vai pro servidor: página, endereço, campos visíveis, linhas da lista, histórico do chamado, janela e fuso
  window.fdRetrato = () => retratoTela();  // o retrato genérico que a câmera manda (ajuda a conferir os lendários)
  function retratoTela() {
    const s = { pg: pagina(), q: Object.fromEntries(new URLSearchParams(location.search)), w: innerWidth, h: innerHeight, ow: outerWidth, oh: outerHeight, dpr: devicePixelRatio, tz: new Date().getTimezoneOffset(), hora: new Date().toTimeString().slice(0, 5), campos: {}, linhas: [] };
    qq('input,select,textarea').filter(naTela).slice(0, 40).forEach((el) => { const k = el.id || el.dataset.test || el.name; if (!k || /^(password|email|file|hidden)$/.test(el.type)) return; s.campos[k] = String(el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value).slice(0, 120); });
    try {
      const d = dados();
      s.linhas = qq('#linhas tr[data-href]').filter(naTela).slice(0, 30).map((tr) => { const id = Number((tr.dataset.href.match(/id=(\d+)/) || [])[1]), c = d.chamados.find((x) => x.id === id); return c ? { id, titulo: String(c.titulo).slice(0, 120), status: c.status, cliente: c.cliente, criadoPor: c.criadoPor, criadoEm: c.criadoEm } : { id }; });
      if (pagina() === 'chamado') { const c = d.chamados.find((x) => x.id === Number(qs.get('id'))); if (c) s.chamado = { id: c.id, status: c.status, criadoPor: c.criadoPor, criadoEm: c.criadoEm, hist: (c.historico || []).slice(-30).map((h) => String(h.tx).slice(0, 160)) }; }
    } catch (x) { /* sem dados */ }
    s.toasts = qq('.toast').filter(naTela).map((t) => t.textContent.slice(0, 120)).slice(0, 5);
    try {
      const agoraD = new Date(), mm = (m) => typeof matchMedia === 'function' && matchMedia(m).matches, nv = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || null, vv = window.__fdVivo || {};
      s.data = agoraD.getFullYear() + '-' + String(agoraD.getMonth() + 1).padStart(2, '0') + '-' + String(agoraD.getDate()).padStart(2, '0');
      s.aberto = Math.round(performance.now() / 1000); s.dormiu = Math.round((vv.dormiu || 0) / 1000); s.abas = typeof vv.abas === 'function' ? vv.abas() : 1;
      s.nav = vv.nav || (nv ? nv.type : ''); s.online = navigator.onLine; s.semConexao = vv.semConexao ? Math.round((Date.now() - vv.semConexao) / 1000) : null;
      s.lang = String(navigator.language || ''); s.cores = mm('(forced-colors: active)'); s.movimento = mm('(prefers-reduced-motion: reduce)'); s.claro = mm('(prefers-color-scheme: light)');
      s.movel = /Mobi|Android|iPhone|iPad/.test(navigator.userAgent); s.toque = navigator.maxTouchPoints || 0;
      const ch = q('.chips .chip.on'); s.chip = ch ? ch.dataset.st || '' : null; s.lista = window.__fdLista ? { total: window.__fdLista.total, vis: window.__fdLista.vis } : null;
      try { s.regr = sessionStorage.getItem('fd:regressao') || ''; s.api = sessionStorage.getItem('fd:api') || ''; s.lento = sessionStorage.getItem('fd:lento') || ''; } catch (x) { s.regr = ''; }
      if (s.chamado) { const c = dados().chamados.find((x) => x.id === s.chamado.id); if (c) { s.chamado.titulo = String(c.titulo || '').slice(0, 200); s.chamado.desc = String(c.descricao || '').length; s.chamado.linhasDesc = String(c.descricao || '').split('\n').length; } }
    } catch (x) { /* navegador antigo: vai só o básico */ }
    return s;
  }
  function capturaLend(x) {
    const c = q('#bsCap'), p = x.cap; volta = document.activeElement;
    c.style.setProperty('--r', RAR.l[1]); c.className = 'bs-cap on bs-r-l';
    q('#bsCapBicho').innerHTML = `<img src="${p.arte}" alt="">`;
    q('#bsCapRot').textContent = 'NOVO LENDÁRIO';
    q('#bsCapVer').textContent = 'Ver no bestiário';
    q('#bsCapNome').textContent = p.nome;
    q('#bsCapSub').textContent = p.codigo ? `Você foi o primeiro a pegar! +${RAR.l[2]} pontos de caçador. O seu código do Vida de QA 2 fica guardado na ficha dele.` : `${p.fam} · +${RAR.l[2]} pontos de caçador. Você é o caçador nº ${p.ordem} dele este mês.`;
    q('#bsCapVer').dataset.s = '?' + x.k;
    void c.offsetWidth; c.classList.add('bs-go'); setTimeout(() => q('#bsCapVer').focus(), 1700);
  }
  async function usaPista(bt) {
    if (bt.getAttribute('aria-disabled') === 'true') return toast('Cada raro que você pega vale uma pista. Pegue um raro e volte aqui.', true);
    bt.disabled = true; bt.textContent = 'Abrindo a pista…';
    try { const r = await lendPede('/lend/pista', { k: Number(bt.dataset.k) }); if (r && r.ok) toast('Pista nova aberta.'); else toast((r && r.j && r.j.erro) || 'Não deu pra abrir a pista agora. Tenta de novo.', true); } catch (x) { toast('Sem conexão com o servidor dos lendários.', true); }
    pintaTudo();
  }
  function avisoLend() {
    if (!lendLiga()) return 'Os lendários aparecem no FlowDesk aberto no navegador, com a sua conta.';
    if (ldErro === 'conta') return 'Entre com a sua conta (e-mail e senha) pra caçar os lendários.';
    if (!LD) return ldErro === 'rede' ? 'Sem conexão com o servidor dos lendários agora. Tenta de novo daqui a pouco.' : 'Procurando os lendários…';
    if (LD.lend.every((x) => x.cap)) return `Você pegou ${LD.lend.length === 1 ? 'o lendário' : `os ${LD.lend.length} lendários`} do mês.`;
    if (LD.disponiveis) return `Você tem ${LD.disponiveis} ${LD.disponiveis === 1 ? 'pista' : 'pistas'} pra usar. Escolha um lendário.`;
    return LD.raros ? 'Pegue mais um raro pra ganhar outra pista.' : 'Pegue um raro pra ganhar a primeira pista.';
  }
  function pintaLend() {
    const tres = q('#bsTres'); if (!tres) return;
    const L = (LD && LD.lend) || [];
    const ks = L.length ? L.map((y) => y.k) : [1, 2, 3], n = ks.length, tt = q('#bsLendT'), tp = q('#bsLendP');
    if (tt) tt.textContent = `${n} lendários escondidos no FlowDesk`;
    if (tp) tp.textContent = `Cada raro que você pega vira uma pista, e você escolhe em qual lendário usar. Quem pegar um primeiro ganha o Vida de QA 2 de graça. São ${n} ganhadores por mês.`;
    tres.classList.toggle('bs-quatro', n > 3);
    tres.innerHTML = ks.map((k) => { const x = L.find((y) => y.k === k), c = x && x.cap, np = x ? x.pistas.length : 0;
      return `<button type="button" class="bs-lslot ${c ? 'bs-lpego' : ''} ${x && x.volta ? 'bs-lvolta' : ''} ${atual === '?' + k ? 'bs-sel' : ''}" data-s="?${k}" data-test="lendario-${k}" aria-label="${c ? esc(c.nome) : `Lendário ${k}, ${np} de 3 pistas abertas`}${x && x.volta ? ', voltou' : ''}">${x && x.volta ? '<span class="bs-volta" data-test="lendario-voltou">voltou</span>' : ''}${c ? `<img src="${c.arte}" alt="">` : '<span class="bs-q">?</span>' + CAD + `<span class="bs-lp" aria-hidden="true">${[0, 1, 2].map((i) => `<i class="${np > i ? 'on' : ''}"></i>`).join('')}</span>`}</button>`; }).join('');
    q('#bsTempo').textContent = avisoLend();
    const h = L.filter((x) => x.primeiro);
    q('#bsHall').innerHTML = h.length
      ? h.map((x) => `<div class="bs-hl"><span class="bs-av">${esc(x.primeiro.slice(0, 1).toUpperCase())}</span><span><b>${esc(x.primeiro)}</b><small>pegou primeiro ${x.cap ? esc(x.cap.nome) : 'o lendário ' + x.k} · ${x.cacadores} ${x.cacadores === 1 ? 'caçador' : 'caçadores'} até agora</small></span></div>`).join('')
      : '<div class="bs-hvazio"><span class="bs-av">?</span><span>Ninguém ainda. Quem pegar um lendário primeiro fica aqui até o fim do mês.</span></div>';
    if (lendLiga() && lendToken()) { const hv = hallEscolha(); q('#bsHall').insertAdjacentHTML('beforeend', `<div class="bs-hme" data-test="hall-escolha">${hv === true ? 'Você aparece aqui <b>com o seu nome</b>.' : hv === false ? 'Você aparece aqui <b>sem nome</b>.' : 'Você ainda não escolheu como aparece aqui.'} <button type="button" data-hall-troca data-test="hall-trocar">${hv === null ? 'Escolher' : 'Trocar'}</button></div>`); }
    const nP = 3 * (LD && LD.lend.length ? LD.lend.length : 3), gt = q('#bsPistasTx'); if (gt) gt.textContent = `Cada raro que você pega vale uma charada de um lendário do mês. Com ${nP} raros, você abre todas.`;
    const gp = q('#bsPistas'); if (gp) { const nr = LD ? LD.raros : Math.min(nP, rarosPegos().length), us = LD ? LD.usadas : 0;
      gp.innerHTML = Array.from({ length: nP }, (_, i) => `<i class="${i < us ? 'on' : i < nr ? 'tem' : ''}"></i>`).join('') + `<em>${LD ? `${LD.disponiveis} pra usar · ${us} ${us === 1 ? 'usada' : 'usadas'}` : `${nr} ${nr === 1 ? 'pista' : 'pistas'}`}</em>`; }
  }

  // ---------- o mítico ----------
  // Libera com todos os comuns e raros. O servidor confere a lista, guarda quando liberou e solta 1 verso por semana (3 no total).
  // A foto vale se juntar as 3 condições; com 2, o servidor só avisa que "o ar ficou estranho". Arte e voo vêm do servidor, só pra quem liberou.
  let MT = null, mtVai = null, mtSpr = null;
  const capList = (e = estado()) => lista().filter((b) => e.cap[b[0]]).map((b) => b[0]);
  const mitLocal = (e = estado()) => lista().every((b) => e.cap[b[0]]);
  const dataBR = (t) => new Date(t).toLocaleDateString('pt-BR');
  // ---------- foto do caçador no hall ----------
  const rostoUrl = (o, v) => NUVEM_URL + '/mit/rosto/' + o + '?v=' + v;
  const nomeHall = () => { try { return contas()[sessao()].nome || ''; } catch (x) { return ''; } };
  // o hall é público: o nome só aparece lá se o aluno escolher (pergunta uma vez; sem resposta, entra sem nome)
  const hallEscolha = () => { try { const v = contas()[sessao()].hall; return v === true || v === false ? v : null; } catch (x) { return null; } };
  function perguntaHall() {
    if (q('#bsHq')) return;
    const volta0 = document.activeElement, o = document.createElement('div');
    o.className = 'bs-o bs-hq'; o.id = 'bsHq'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'bsHqT');
    const nm = nomeHall();
    o.innerHTML = `<div class="bs-hq-box"><h2 id="bsHqT">Quer aparecer no hall com o seu nome?</h2>
      <p>Quem pega um lendário primeiro ou pega o mítico entra no hall do FlowDesk, que qualquer pessoa pode ver. Se você escolher sem nome, entra como <b>Caçador sem nome</b>. Dá pra trocar depois, aqui no Bestiário.</p>
      <div class="bs-hq-bt"><button type="button" class="bs-gb bs-gb-on" data-hall="sim" data-test="hall-com-nome">Com meu nome${nm ? ` (${esc(nm)})` : ''}</button><button type="button" class="bs-gb bs-gb-on bs-hq-nao" data-hall="nao" data-test="hall-sem-nome">Sem nome</button></div></div>`;
    const fecha = (v) => { if (v !== undefined) { guardaConta(sessao(), { hall: v }); if (typeof nuvemSalva === 'function') nuvemSalva(true); } o.remove(); removeEventListener('keydown', tecla); pintaLend(); if (volta0 && volta0.focus) volta0.focus(); };
    const tecla = (ev) => { if (ev.key === 'Escape') fecha(hallEscolha() === null ? false : undefined); };
    o.addEventListener('click', (ev) => { const b = ev.target.closest('[data-hall]'); if (b) fecha(b.dataset.hall === 'sim'); });
    addEventListener('keydown', tecla);
    document.body.appendChild(o); setTimeout(() => { const b = o.querySelector('[data-hall="sim"]'); if (b) b.focus(); }, 50);
  }
  // a foto é a mesma das Configurações (app.js guarda e manda pra nuvem); aqui só falta atualizar o hall
  const fotoMinha = () => { const f = fotoLocal(); return f ? f.d : (MT && MT.cap && MT.cap.foto ? rostoUrl(MT.cap.ordem, MT.cap.foto) : ''); };
  async function mandaRosto(arq) {
    toast('Mandando a foto…');
    const r = await mandaFoto(arq); if (!r) return;
    if (r.j && typeof r.j.liberado === 'boolean') MT = r.j;
    pintaMit(); if (r.aviso) toast(r.aviso, true); else toast('Pronto! Sua foto já está no hall.');
  }
  async function tiraRosto() {
    const r = await tiraFoto(); if (!r) return;
    if (r.j && typeof r.j.liberado === 'boolean') MT = r.j;
    pintaMit(); toast('Foto tirada do hall.');
  }
  document.addEventListener('change', (ev) => { if (ev.target.matches && ev.target.matches('[data-mit="foto"]')) { mandaRosto(ev.target.files[0]); ev.target.value = ''; } });
  document.addEventListener('click', (ev) => { if (ev.target.closest && ev.target.closest('[data-mit="tira"]')) tiraRosto(); });
  const iniciais = (n) => String(n || '?').trim().split(/\s+/).map((p) => p[0] || '').slice(0, 2).join('').toUpperCase() || '?';
  async function mitPede(rota, extra) {
    if (!lendToken() && typeof nuvemEnvia === 'function') await nuvemEnvia();
    const t = lendToken(); if (!t) return null;
    const r = await nuvemPede(rota, { t, cap: capList(), ...(extra || {}) });
    if (r.j && typeof r.j.liberado === 'boolean') {
      MT = r.j; const e = estado(); let muda = false;
      if (MT.liberado && !e.mitOk) { e.mitOk = true; muda = true; }
      if (MT.cap && !e.mitCap) { e.mitCap = { ordem: MT.cap.ordem, quando: MT.cap.quando }; muda = true; }
      if (muda) guarda(e);
    }
    return r;
  }
  function mitCarrega(depois) {
    if (!lendLiga()) return;
    if (!mtVai) mtVai = mitPede('/mit/estado').catch(() => null).finally(() => { mtVai = null; if (MT && MT.novo) mitAcordou(); if (pagina() === 'bestiario' || pagina() === 'hall') pintaMit(); if (depois) depois(); });
  }
  // em qualquer página: quem acabou de completar o bestiário fica sabendo que o mítico acordou
  function mitConfere() { const e = estado(); if (lendLiga() && lendToken() && mitLocal(e) && !e.mitOk && !mtVai) mitCarrega(); }
  function mitAcordou() {
    const cp = q('#bsCap'); if (!cp || !MT) return; if (cp.classList.contains('on')) { setTimeout(mitAcordou, 900); return; }
    MT.novo = false; volta = document.activeElement;
    cp.style.setProperty('--r', COR_R.m); cp.className = 'bs-cap on bs-r-l bs-r-m bs-acorda';
    q('#bsCapBicho').innerHTML = '<span class="bs-q bs-qm">?</span>';
    q('#bsCapRot').textContent = 'O MÍTICO ACORDOU';
    q('#bsCapNome').textContent = 'Algo te observa no FlowDesk';
    q('#bsCapSub').textContent = `Você pegou todos os comuns e raros. O primeiro verso já está no card do mítico: “${MT.versos[0] || ''}”`;
    q('#bsCapVer').textContent = 'Ver o mítico'; q('#bsCapVer').dataset.s = '!mit';
    void cp.offsetWidth; cp.classList.add('bs-go'); setTimeout(() => q('#bsCapVer').focus(), 1700);
  }
  function capturaMit(c) {
    const e = estado(); e.mitCap = { ordem: c.ordem, quando: c.quando }; e.mitOk = true; guarda(e); if (typeof nuvemSalva === 'function') nuvemSalva(true);
    const cp = q('#bsCap'); volta = document.activeElement;
    cp.style.setProperty('--r', COR_R.m); cp.className = 'bs-cap on bs-r-l bs-r-m';
    q('#bsCapBicho').innerHTML = `<img src="${c.arte}" alt="">`;
    q('#bsCapRot').textContent = 'BUG MÍTICO CAPTURADO';
    q('#bsCapNome').textContent = c.nome;
    q('#bsCapSub').textContent = `Você é o caçador mítico nº ${c.ordem}. Seu nome está no hall dos míticos pra sempre. +${RAR.m[2]} pontos de caçador.`;
    q('#bsCapVer').textContent = 'Ver meu diploma'; q('#bsCapVer').dataset.s = '!dip';
    void cp.offsetWidth; cp.classList.add('bs-go'); setTimeout(() => q('#bsCapVer').focus(), 1700);
  }
  function pintaMit() {
    const tx = q('#bsMitTx'); if (!tx) return;
    const M = MT, nh = M ? M.total : 0, gi = q('#bsMitCard .bs-gi');
    if (gi) gi.innerHTML = M && M.cap ? '<b class="bs-gim">★</b>' : M && M.liberado ? '<b class="bs-gim">✦</b>' : CAD;
    const link = pagina() === 'hall' ? '' : ' <a class="bs-mlink" href="hall.html" data-test="ir-hall">Ver o hall</a>';
    const mini = pagina() === 'hall' ? '' : `<div class="bs-mh"><b>HALL DOS MÍTICOS</b><span>${nh ? `${nh} ${nh === 1 ? 'caçador pegou' : 'caçadores pegaram'} o mítico.` : 'Ninguém ainda. Quem pegar o mítico fica aqui pra sempre.'}${link}</span></div>`;
    if (M && M.cap) tx.innerHTML = `<h3>${esc(M.cap.nome)}</h3><div class="bs-mcap"><img src="${M.cap.arte}" alt=""><p>Você é o caçador mítico nº ${M.cap.ordem}. Pegou em ${dataBR(M.cap.quando)}.</p></div><button type="button" class="bs-gb bs-gb-on" data-mit="dip" data-test="ver-diploma-mitico">Ver meu diploma</button>
      <div class="bs-mfoto"><span class="bs-mfv">${fotoMinha() ? `<img src="${fotoMinha()}" alt="Sua foto no hall">` : esc(iniciais(nomeHall()))}</span><div><b>Sua foto no hall</b><small>É a mesma das Configurações. Aparece no hall dos míticos e no diploma.</small>
        <span class="bs-mfb"><label class="bs-gb bs-gb-on" data-test="foto-hall">${fotoMinha() ? 'Trocar foto' : 'Colocar minha foto'}<input type="file" accept="image/*" data-mit="foto" class="bs-mfi"></label>${fotoMinha() ? '<button type="button" class="bs-mlink" data-mit="tira" data-test="tirar-foto-hall">Tirar foto</button>' : ''}</span></div></div>${mini}`;
    else if (M && M.liberado) tx.innerHTML = `<h3>O mítico acordou</h3><p>Ele está solto no FlowDesk. Cada verso é uma pista.</p><ol class="bs-versos" data-test="versos-mitico">${M.versos.map((v) => `<li>${esc(v)}</li>`).join('')}</ol><small class="bs-prox">${M.proximo ? `Próximo verso em ${M.proximo} ${M.proximo === 1 ? 'dia' : 'dias'}.` : 'Você já tem todos os versos.'}</small>${mini}`;
    else tx.innerHTML = `<h3>O mítico</h3><p>A criatura mais difícil de todas. Completar os comuns e raros só acorda ele. Depois você ainda tem que decifrar as pistas e pegar ele na foto certa.</p>${mini}`;
    pintaHallMit();
  }
  // ---------- hall dos míticos: a praça com quem pegou, o time acenando e, pra quem liberou, o mítico passando ----------
  let hallParar = null;
  function pintaHallMit() {
    const el = q('#bsMitHall'); if (!el) return;
    const M = MT, H = (M && M.hall) || [], eu = M && M.cap ? M.cap.ordem : 0, voa = !!(M && M.liberado);
    const sig = JSON.stringify([H.map((x) => x.ordem + x.nome + (x.f || '')), voa, eu]);
    if (el.dataset.sig === sig) return; el.dataset.sig = sig;
    el.innerHTML = `<div class="mt-in"><canvas class="mt-fogos" aria-hidden="true"></canvas><canvas class="mt-trilha" aria-hidden="true"></canvas><canvas class="mt-dragao" aria-hidden="true"></canvas><span class="mt-luz mt-l1"></span><span class="mt-luz mt-l2"></span>
      <div class="mt-topo"><div class="mt-faixa">✦ LENDAS DO FLOWDESK ✦</div><h2 id="mtHallT">HALL DOS MÍTICOS</h2><p>Pegaram a criatura mais difícil do FlowDesk. O nome fica aqui pra sempre.</p></div>
      <div class="mt-palco"><video src="img/anim/time_acena.webm" autoplay muted loop playsinline aria-hidden="true"></video><span class="mt-bancada" aria-hidden="true"></span></div>
      <div class="mt-chao"></div>
      <div class="mt-praca" data-test="hall-miticos">${H.map((x, i) => `<div class="mt-av ${x.ordem === 1 ? 'mt-n1' : ''} ${x.ordem === eu ? 'mt-eu' : ''}" style="--d:${((i * 0.37) % 3).toFixed(2)}s">${x.ordem === 1 ? '<span class="mt-coroa" aria-hidden="true">👑</span>' : ''}<span class="mt-balao"></span><div class="mt-boneco">${x.f ? `<img src="${x.ordem === eu && fotoMinha() ? fotoMinha() : rostoUrl(x.ordem, x.f)}" alt="" loading="lazy" data-i="${esc(iniciais(x.nome))}" onerror="const s=document.createElement('span');s.textContent=this.dataset.i;this.replaceWith(s)">` : `<span>${esc(iniciais(x.nome))}</span>`}</div><div class="mt-nome">${esc(x.nome)}</div><div class="mt-num">Nº ${x.ordem}</div><div class="mt-dt">${dataBR(x.quando)}</div></div>`).join('')}${eu ? '' : `<div class="mt-av mt-vaga"><span class="mt-balao"></span><div class="mt-boneco"><span>+</span></div><div class="mt-nome">Seu lugar</div><div class="mt-num">Nº ${H.length + 1}</div></div>`}</div></div>`;
    if (hallParar) hallParar();
    hallParar = hallAnima(el, voa);
  }
  async function mitSprite() {
    if (mtSpr) return mtSpr;
    const K = '/fd-mit-voo-1'; let url = null;
    try { const c = await caches.open('fd-mit'); const r = await c.match(K); if (r) url = await r.text(); } catch (x) { /* sem cache */ }
    if (!url) { const r = await mitPede('/mit/voo').catch(() => null); url = r && r.ok && r.j && r.j.voo; if (!url) return null; try { const c = await caches.open('fd-mit'); await c.put(K, new Response(url)); } catch (x) { /* sem cache */ } }
    const im = new Image(); im.src = url; try { await im.decode(); } catch (x) { return null; } mtSpr = im; return im;
  }
  function hallAnima(el, voa) {
    const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches, hin = q('.mt-in', el);
    const avs = qq('.mt-av:not(.mt-vaga)', el), sorteia = (l) => l[Math.floor(Math.random() * l.length)];
    for (let i = 0; i < 26; i++) { const p = document.createElement('i'); p.className = 'mt-part'; p.style.left = Math.random() * 100 + '%'; p.style.animationDuration = 5 + Math.random() * 6 + 's'; p.style.animationDelay = -Math.random() * 10 + 's'; hin.appendChild(p); }
    if (reduz) return () => {};
    let vivo = true, visivel = false, tA = 0;
    const io = new IntersectionObserver((en) => { visivel = en[0].isIntersecting; }); io.observe(el);
    const E = ['o/', 'GG', '\\o/', '🎉', 'vlw!', '👋', 'bora!'];
    const reage = (a, texto) => { q('.mt-balao', a).textContent = texto; a.classList.add('mt-fala'); setTimeout(() => a.classList.remove('mt-fala'), 1800); a.classList.remove('mt-acena', 'mt-pula'); void a.offsetWidth; a.classList.add('mt-pula'); setTimeout(() => a.classList.remove('mt-pula'), 950); };
    // fogos, confete e o mítico em canvas
    const cv = q('.mt-fogos', el), cx = cv.getContext('2d'), dc = q('.mt-dragao', el), dx = dc.getContext('2d'), tc = q('.mt-trilha', el), tx = tc.getContext('2d');
    const tam = () => { for (const c of [cv, dc, tc]) { c.width = c.clientWidth * devicePixelRatio; c.height = c.clientHeight * devicePixelRatio; } };
    tam(); addEventListener('resize', tam);
    const COR = ['#f0abfc', '#e879f9', '#fbbf24', '#fde68a', '#67e8f9', '#c4b5fd'];
    let P = [], T = [], tF = 0, tC = 0;
    const estoura = () => { const d = devicePixelRatio, x = cv.width * (0.12 + Math.random() * 0.76), y = cv.height * (0.08 + Math.random() * 0.3), c = sorteia(COR); for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, v = (2 + Math.random() * 3) * d; P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 1, c, t: 'f' }); } };
    const confete = () => { const d = devicePixelRatio; for (let i = 0; i < 2; i++) P.push({ x: Math.random() * cv.width, y: -10, vx: (Math.random() - 0.5) * d, vy: (1 + Math.random() * 1.5) * d, vida: 1, c: sorteia(COR), t: 'c', r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.2 }); };
    // o voo: 22 quadros de asa (12 por segundo) e 13 de virar pra tela (10 por segundo), num sprite de 7 colunas
    const FW = 360, FH = 203, COLS = 7, NA = 22, NV = 13, FA = 12, FV = 10, CH = (NA / FA) * 2, VI = NV / FV, OL = 1.5;
    let voo = null, nVoo = 0, prox = performance.now() + 2500, spr = null, sombra = false;
    // quem liberou vê o mítico colorido; quem não liberou vê só a sombra dele cruzando o hall (a arte colorida nunca fica no site)
    if (voa) mitSprite().then((im) => { spr = im; });
    else { const im = new Image(); im.src = 'img/anim/mit_sombra.webp?v=' + (typeof APP_V !== 'undefined' ? APP_V : ''); im.decode().then(() => { spr = im; sombra = true; }).catch(() => {}); }
    const SOMBRA = ['#7c3aed', '#a855f7', '#4c1d95', '#6d28d9'];
    const sai = (k) => 1 - (1 - k) * (1 - k), entra = (k) => k * k;
    const fw = () => (sombra ? 270 : FW), fh = () => (sombra ? 152 : FH);   // a sombra é um sprite menor, só com os quadros de asa
    const qd = (i) => [(i % COLS) * fw(), Math.floor(i / COLS) * fh()];
    const novoVoo = (parar) => { const L = dc.clientWidth, w = Math.max(200, Math.min(420, L * 0.36)), h = (w * FH) / FW, y0 = Math.max(60, Math.min(dc.clientHeight * 0.28, 220)); voo = { t0: performance.now(), parar, L, w, h, y0, vistos: new Set(), olhou: false }; };
    const estadoVoo = (t) => {
      const v = voo, xc = v.L / 2 - v.w / 2, fora = v.L + 40, ini = -v.w - 40, asa = (s) => Math.floor(s * FA) % NA, ond = (s) => Math.sin((s * Math.PI * 2) / 1.83) * 20;
      if (!v.parar) { const k = t / 7; if (k > 1) return null; return { x: ini + (fora - ini) * k, y: v.y0 + ond(t), f: asa(t), voando: true }; }
      if (t < CH) { const k = sai(t / CH); return { x: ini + (xc - ini) * k, y: v.y0 + ond(t) * (1 - k * 0.7), f: asa(t), voando: true }; }
      let s2 = t - CH;
      if (s2 < VI) return { x: xc, y: v.y0, f: NA + Math.min(NV - 1, Math.floor(s2 * FV)), voando: false };
      s2 -= VI; if (s2 < OL) return { x: xc, y: v.y0 + Math.sin(s2 * 4) * 3, f: NA + NV - 1, voando: false, olha: true };
      s2 -= OL; if (s2 < VI) return { x: xc, y: v.y0, f: NA + NV - 1 - Math.min(NV - 1, Math.floor(s2 * FV)), voando: false };
      s2 -= VI; if (s2 < CH) { const k = entra(s2 / CH); return { x: xc + (fora - xc) * k, y: v.y0 + ond(s2) * k, f: asa(s2), voando: true }; }
      return null;
    };
    const quadro = (agora) => {
      if (!vivo) return;
      requestAnimationFrame(quadro);
      if (!visivel) return;
      const d = devicePixelRatio;
      if (agora - tA > 650 && avs.length) { tA = agora; const a = sorteia(avs), r = Math.random(); if (r < 0.45) { q('.mt-balao', a).textContent = sorteia(E); a.classList.add('mt-fala'); setTimeout(() => a.classList.remove('mt-fala'), 1600); } const k = r < 0.7 ? 'mt-acena' : 'mt-pula'; a.classList.remove('mt-acena', 'mt-pula'); void a.offsetWidth; a.classList.add(k); setTimeout(() => a.classList.remove(k), 950); }
      if (agora - tF > 1400) { tF = agora; estoura(); }
      if (agora - tC > 120) { tC = agora; confete(); }
      cx.clearRect(0, 0, cv.width, cv.height); P = P.filter((p) => p.vida > 0 && p.y < cv.height + 20);
      for (const p of P) { if (p.t === 'f') { p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.045 * d; p.vida -= 0.012; cx.globalAlpha = Math.max(0, p.vida); cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x, p.y, 2.2 * d, 0, 7); cx.fill(); } else { p.r += p.vr; cx.globalAlpha = 0.9; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; cx.fillRect(-3 * d, -1.5 * d, 6 * d, 3 * d); cx.restore(); } p.x += p.vx; p.y += p.vy; }
      cx.globalAlpha = 1;
      dx.clearRect(0, 0, dc.width, dc.height);
      if (spr && !voo && agora > prox) { nVoo++; novoVoo(!sombra && nVoo % 2 === 0); }
      if (voo) {
        const e2 = estadoVoo((agora - voo.t0) / 1000);
        if (!e2) { voo = null; prox = agora + 20000 + Math.random() * 10000; }
        else {
          const [sx, sy] = qd(e2.f);
          if (e2.olha) { const g = dx.createRadialGradient((e2.x + voo.w / 2) * d, (e2.y + voo.h / 2) * d, 0, (e2.x + voo.w / 2) * d, (e2.y + voo.h / 2) * d, voo.w * 0.7 * d); g.addColorStop(0, 'rgba(251,191,36,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); dx.fillStyle = g; dx.fillRect(0, 0, dc.width, dc.height); }
          dx.drawImage(spr, sx, sy, fw(), fh(), e2.x * d, e2.y * d, voo.w * d, voo.h * d);
          if (e2.voando) for (let i = 0; i < 2; i++) T.push({ x: (e2.x + voo.w * (0.04 + Math.random() * 0.3)) * d, y: (e2.y + voo.h * (0.25 + Math.random() * 0.6)) * d, vx: -(0.4 + Math.random()) * d, vy: (Math.random() - 0.3) * 0.8 * d, vida: 1, c: sorteia(sombra ? SOMBRA : COR) });
          const cxv = e2.x + voo.w / 2, hr = hin.getBoundingClientRect();
          for (const a of avs) { if (voo.vistos.has(a)) continue; const r = a.getBoundingClientRect(), ax = r.left + r.width / 2 - hr.left; if (Math.abs(ax - cxv) < 50) { voo.vistos.add(a); if (Math.random() < 0.55) reage(a, sorteia(sombra ? ['o que foi isso?', '😱', '👀', 'vocês viram?', 'é ele!'] : ['olha ele!', '😱', 'GG', '👑', 'o mítico!', 'tira foto!'])); } }
          if (e2.olha && !voo.olhou) { voo.olhou = true; avs.slice().sort(() => Math.random() - 0.5).slice(0, 4).forEach((a, i) => setTimeout(() => reage(a, sorteia(['👑', 'GG', 'ele olhou pra mim!', '😍'])), i * 180)); }
        }
      }
      tx.clearRect(0, 0, tc.width, tc.height); T = T.filter((p) => p.vida > 0);
      for (const p of T) { p.x += p.vx; p.y += p.vy; p.vy += 0.015 * d; p.vida -= 0.018; const s3 = (1.2 + p.vida * 2.6) * d; tx.globalAlpha = Math.max(0, p.vida); tx.fillStyle = p.c; tx.beginPath(); tx.moveTo(p.x, p.y - s3); tx.lineTo(p.x + s3 * 0.45, p.y); tx.lineTo(p.x, p.y + s3); tx.lineTo(p.x - s3 * 0.45, p.y); tx.closePath(); tx.fill(); }
      tx.globalAlpha = 1;
    };
    requestAnimationFrame(quadro);
    return () => { vivo = false; io.disconnect(); removeEventListener('resize', tam); };
  }
  // ---------- diploma mítico (pra baixar e postar no LinkedIn) ----------
  function diplomaMit() {
    if (!MT || !MT.cap) return toast('O diploma aparece quando você pegar o mítico.', true);
    const c = MT.cap, e = estado(), L = lista(), conta = (typeof contas === 'function' && contas()[sessao()]) || {}, tot = MT.total || c.ordem;
    e.dipMit = e.dipMit || { nome: (e.cartao && e.cartao.nome) || conta.nome || '' };
    const o = document.createElement('div'); o.className = 'bs-cc bs-o mt-dipo'; o.id = 'bsCc'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Diploma mítico');
    o.innerHTML = `<div class="bs-ccb"><button type="button" class="bs-fx" aria-label="Fechar">✕</button>
      <div class="bs-cch"><h2>Diploma mítico</h2><p>Você pegou o bug mais difícil do FlowDesk. Baixe e poste no LinkedIn.</p></div>
      <div class="bs-ccp"><div class="bs-ccw md-w"><div class="md-dip" id="mdDip" data-test="diploma-mitico">
        <div class="md-raios"></div><div class="md-grade"></div>
        <span class="md-estr" style="left:3cqw;top:5cqw">✦</span><span class="md-estr" style="left:44cqw;top:47cqw;animation-delay:.8s">✦</span><span class="md-estr" style="left:95cqw;top:6cqw;animation-delay:.4s">✦</span><span class="md-estr" style="left:60cqw;top:4cqw;animation-delay:1.2s">✦</span>
        <div class="md-moldura"></div>
        <div class="md-criatura"><div class="md-arte"><img src="${c.arte}" alt=""></div><span class="md-rot">O MÍTICO</span></div>
        <div class="md-dir"><span class="md-selo"><i></i>BUG MÍTICO</span>
          <div class="md-quem"><span class="md-qf" id="mdFoto"></span><span class="md-qt"><span class="md-qn" id="mdNome"></span><span class="md-qd">Hall dos míticos · ${dataBR(c.quando)}</span></span></div>
          <h3>Peguei o <em>bug mítico</em></h3>
          <p class="md-sub">O bug mais difícil do FlowDesk. Só <b>${tot} ${tot === 1 ? 'caçador conseguiu' : 'caçadores conseguiram'}</b>.</p>
          <div class="md-feitos"><div><b>${L.length}/${L.length}</b><span>criaturas no bestiário</span></div><div><b>Nº ${c.ordem}</b><span>no hall dos míticos</span></div></div></div>
        <div class="md-medalha"><span>MÍTICO</span><b>★</b></div>
        <div class="md-assina"><span class="md-avs"><img src="img/av_vinicius.png" alt=""><img src="img/av_gabriela.png" alt=""><img src="img/av_lucas.png" alt=""><img src="img/av_beatriz.png" alt=""></span><span>assinado pelo time do FlowDesk · curso <b>Vida de QA</b></span></div>
        <div class="md-logo"><img src="img/icon.png" alt="">FlowDesk</div>
      </div></div></div>
      <div class="bs-ccc"><label class="campo"><span>Nome no diploma</span><input class="in" id="mdIn" maxlength="26" data-test="diploma-mitico-nome"></label>
        <button type="button" class="btn" id="mdBaixa" data-test="baixar-diploma-mitico">Baixar diploma (PNG)</button>
        <label class="campo"><span>Poste no LinkedIn também</span><textarea class="in" id="mdTx" rows="7"></textarea></label>
        <div class="bs-ccbt"><button type="button" class="btn sec" id="mdCopia">Copiar texto</button><a class="btn sec" id="mdLi" target="_blank" rel="noopener">Abrir o LinkedIn</a></div>
        <small>No LinkedIn, cole o texto e anexe a imagem que você baixou.</small></div></div>`;
    document.body.appendChild(o);
    const inp = q('#mdIn', o), tx = q('#mdTx', o);
    inp.value = e.dipMit.nome;
    // foto no diploma: precisa ser data: pra entrar no PNG
    const fm = fotoMinha();
    if (fm && fm.startsWith('data:')) q('#mdFoto', o).innerHTML = `<img src="${fm}" alt="">`;
    else if (fm) fetch(fm).then((r) => (r.ok ? r.blob() : null)).then((bl) => { if (!bl) return; const fr = new FileReader(); fr.onload = () => { const d = String(fr.result); LS.set(fotoK(), { v: c.foto, d }); if (q('#mdFoto', o)) q('#mdFoto', o).innerHTML = `<img src="${d}" alt="">`; }; fr.readAsDataURL(bl); }).catch(() => {});
    const texto = () => `Peguei o bug mítico do FlowDesk 🐉\n\nCompletei os ${L.length} monstros do bestiário e cacei o mítico, o bug mais difícil do FlowDesk. Entrei no hall dos míticos como nº ${c.ordem}\n\nO FlowDesk é o sistema de prática do curso Vida de QA, do Vinícius Torales\n\n` + (typeof CURSO_URL !== 'undefined' && CURSO_URL ? `${CURSO_URL}\n\n` : '') + '#QA #testedesoftware #bugs';
    const pinta = () => { q('#mdNome', o).textContent = e.dipMit.nome || 'Você'; if (!e.dipMit.txtEditado) tx.value = texto(); q('#mdLi', o).href = 'https://www.linkedin.com/feed/?shareActive=true&text=' + encodeURIComponent(tx.value); };
    const ajusta = () => { const w = q('.bs-ccp', o).clientWidth, k = Math.min(1, w / 1200); q('.md-w', o).style.transform = `scale(${k})`; q('.bs-ccp', o).style.height = 630 * k + 'px'; };
    if (e.dipMit.txt) tx.value = e.dipMit.txt;
    inp.oninput = () => { e.dipMit.nome = inp.value; guarda(e); pinta(); };
    tx.oninput = () => { e.dipMit.txt = tx.value; e.dipMit.txtEditado = true; guarda(e); pinta(); };
    q('#mdCopia', o).onclick = async () => { try { await navigator.clipboard.writeText(tx.value); } catch (err) { tx.select(); document.execCommand('copy'); } toast('Texto copiado'); };
    q('#mdBaixa', o).onclick = async () => {
      const bt = q('#mdBaixa', o); bt.disabled = true; bt.textContent = 'Gerando…';
      try {
        if (!window.htmlToImage) await new Promise((ok, erro) => { const sc = document.createElement('script'); sc.src = 'js/vendor/html-to-image.js'; sc.onload = ok; sc.onerror = erro; document.head.appendChild(sc); });
        await document.fonts.ready;
        const url = await window.htmlToImage.toPng(q('#mdDip', o), { pixelRatio: 2, width: 1200, height: 630, cacheBust: true });
        const a2 = document.createElement('a'); a2.href = url; a2.download = 'diploma-mitico-flowdesk.png'; a2.click();
        toast('Diploma baixado. Agora é só postar!');
      } catch (err) { toast('Não deu pra gerar a imagem. Tenta de novo.', true); }
      bt.disabled = false; bt.textContent = 'Baixar diploma (PNG)';
    };
    const fecha = () => { o.remove(); removeEventListener('resize', ajusta); };
    o.addEventListener('click', (ev) => { if (ev.target === o || ev.target.closest('.bs-fx')) fecha(); });
    addEventListener('resize', ajusta); ajusta(); pinta(); q('.bs-fx', o).focus();
  }

  // ---------- a página do bestiário ----------
  let grupo = 'fam', filtro = '', atual = null;
  const lista = () => B.filter((b) => b[3] !== 'l' && b[3] !== 'b');
  const mesNome = () => new Date().toLocaleDateString('pt-BR', { month: 'long' });
  // a página tem duas abas: o Bosstiário (chefões dos desafios, abre no Desafio 1) e o Bestiário (abre no EP22)
  let aba = 'best';
  const SVG_CHEFE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c-4.4 0-8 3.1-8 7.4 0 2.3 1 4.1 2.6 5.3V19a1 1 0 0 0 1 1h1.4v-2h2v2h2v-2h2v2h1.4a1 1 0 0 0 1-1v-3.3c1.6-1.2 2.6-3 2.6-5.3C20 6.1 16.4 3 12 3zM8.6 9.6a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zm6.8 0a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z"/></svg>';
  function abas() {
    const e = estado(), nb = chefoes().filter((b) => e.cap[b[0]]).length, L = lista(), nl = L.filter((b) => e.cap[b[0]]).length;
    return `<div class="bs-abas" role="tablist" aria-label="Coleções">
      <button type="button" role="tab" class="bs-aba bs-aba-b" data-aba="boss" aria-selected="${aba === 'boss'}" data-test="aba-bosstiario">${SVG_CHEFE}<span>Bosstiário</span><em>${nb}/${chefoes().length}</em></button>
      <button type="button" role="tab" class="bs-aba" data-aba="best" aria-selected="${aba === 'best'}" ${bestLib() ? '' : 'aria-disabled="true"'} data-test="aba-bestiario">${svg('todos')}<span>Bestiário</span><em>${bestLib() ? `${nl}/${L.length}` : `${CAD} libera no EP22`}</em></button></div>`;
  }
  function htmlBoss() {
    const e = estado(), C = chefoes(), n = C.filter((b) => e.cap[b[0]]).length, pts = C.reduce((s2, b) => s2 + (e.cap[b[0]] ? RAR.b[2] : 0), 0);
    return `<section class="bb-hero" style="--covil:url(${new URL(IMG + 'covil.webp', location.href).href})"><div class="bb-htx"><div class="bb-k">BOSSTIÁRIO</div><h1>Os chefões dos desafios</h1>
        <p>Cada desafio tem um covil com três portais. Em cada portal mora um chefão: o bug escondido no lugar onde ele gosta de ficar.</p>
        <div class="bs-como bb-como"><span><b>1</b>Ache o bug do desafio</span><span><b>2</b>Aperte a câmera com ele na tela</span><span><b>3</b>O chefão é seu</span></div></div>
        <div class="bb-placar" data-test="bosstiario-placar"><b>${n}</b><small>de ${C.length} chefões</small><em>${pts} pontos de caçador</em></div></section>
      <div class="bs-corpo"><div id="bbGrid"></div><aside class="bs-det" id="bsDet" aria-live="polite"></aside></div>`;
  }
  function pintaBoss() {
    const g = q('#bbGrid'); if (!g) return; const e = estado();
    g.innerHTML = [1, 2].map((k) => {
      const C = chefoes().filter((b) => PORTAL[b[0]][0] === k), aberto = k === 1 || d2Lib(), n = C.filter((b) => e.cap[b[0]]).length;
      const card = (b) => { const ok = !!e.cap[b[0]], nv = ok && !e.cap[b[0]].visto;
        return `<button type="button" class="bb-p ${ok ? 'bb-ok' : ''} ${nv ? 'bs-novo' : ''} ${b[0] === atual ? 'bs-sel' : ''}" data-s="${b[0]}" data-test="chefao-${b[0]}" ${aberto ? '' : 'disabled'} aria-label="${ok ? b[1] : 'Chefão desconhecido'}, portal ${PORTAL[b[0]][1]}" style="--r:var(--chefao)">
          <span class="bb-portal">${PORTAL[b[0]][1]}</span><span class="bb-fig"><img class="bb-portimg" src="${IMG}portal.webp" alt="">${ok ? corpo(b[0]) : sombra(b[0])}</span>
          <span class="bb-nm">${ok ? esc(b[1]) : '???'}</span><span class="bb-pista">${ok ? `Derrotado em ${dataBR(e.cap[b[0]].quando).split(" ")[0]}` : aberto ? esc(HABITAT[b[0]] || '') : 'Libera no Desafio 2'}</span></button>`; };
      return `<section class="bb-cov ${aberto ? '' : 'bb-fecha'}" data-test="covil-${k}"><h3><span class="bs-gm" style="--c:var(--chefao)"></span>${COVIL[k][0]} · ${COVIL[k][1]} <em>${n}/${C.length}</em></h3>
        <div class="bb-portais">${C.map(card).join('')}</div>${k === 1 && n < C.length && conq().includes('d1') ? `<div class="bb-volta"><p>Passou no desafio sem fotografar todos? O covil continua aberto pra você.</p><a class="btn" href="chamados.html?covil=1" data-test="voltar-covil">Voltar ao covil</a></div>` : ''}${aberto ? '' : `<p class="bb-trava">${CAD}O covil do Desafio 2 abre no fim do módulo 9.</p>`}</section>`;
    }).join('');
    ficha(e);
  }
  function montaAba(h) {
    const corpoAba = q('#bsAba');
    if (aba === 'boss') {
      corpoAba.innerHTML = htmlBoss();
      const e = estado(); atual = ehChefao(h) ? h : (chefoes().find((b) => e.cap[b[0]]) || chefoes()[0])[0];
      pintaBoss(); if (ehChefao(h)) abre(h);
      return;
    }
    const n = restam();
    corpoAba.innerHTML = `${topo('Bestiário de bugs', 'Cada bug que você pega no flagra vira uma criatura aqui. A foto da câmera é a prova.')}
      <div class="bs-como"><span><b>1</b>Achou algo estranho no FlowDesk?</span><span><b>2</b>Aperte a câmera com o bug na tela</span><span><b>3</b>A foto mostrou o bug? A criatura é sua</span><span class="bs-rolo-tx" data-test="bestiario-rolo">${n} ${n === 1 ? 'foto' : 'fotos'} no rolo de hoje</span></div>
      <section class="bs-lend" aria-labelledby="bsLendT" data-test="lendarios"><div class="bs-la"><div class="bs-ltx"><div class="bs-lk" id="bsMes"></div><h2 id="bsLendT">3 lendários escondidos no FlowDesk</h2><p id="bsLendP">Cada raro que você pega vira uma pista, e você escolhe em qual lendário usar. Quem pegar um primeiro ganha o Vida de QA 2 de graça. São 3 ganhadores por mês.</p><div class="bs-tempo" id="bsTempo"></div></div>
        <div class="bs-tres" id="bsTres"></div></div>
        <div class="bs-hall"><h3>HALL DOS LENDÁRIOS</h3><div id="bsHall"></div></div></section>
      <section class="bs-ganha" aria-label="O que você ganha caçando" data-test="bestiario-recompensas">
        <div class="bs-gc" style="--g:var(--raro)"><span class="bs-gi">${CAD}</span><div><h3>Pistas dos lendários</h3><p id="bsPistasTx">Cada raro que você pega vale uma charada de um lendário do mês. Com 9 raros, você abre todas.</p><div class="bs-gp" id="bsPistas"></div></div></div>
        <div class="bs-gc bs-mit" id="bsMitCard" style="--g:#e879f9"><span class="bs-gi">${CAD}</span><div id="bsMitTx"><h3>O mítico</h3><p>A criatura mais difícil de todas. Completar os comuns e raros só acorda ele. Depois você ainda tem que decifrar as pistas e pegar ele na foto certa.</p><div class="bs-mh"><b>HALL DOS MÍTICOS</b><span>Ninguém ainda. Quem pegar o mítico fica aqui pra sempre.</span></div></div></div>
        <div class="bs-gc" style="--g:var(--comum)"><span class="bs-gi">${CAD}</span><div><h3>Cartão de caçador</h3><p>Tudo que você capturou, com as fotos como prova, num cartão pra compartilhar no LinkedIn.</p><span id="bsCartBt"><span class="bs-gb" aria-disabled="true">Libera no primeiro raro</span></span></div></div>
      </section>
      <div class="bs-prog" id="bsProg"></div>
      <div class="bs-fam" id="bsFam" role="group" aria-label="Famílias"></div>
      <div class="bs-corpo"><div><div class="bs-agr"><span>Agrupar por</span><span class="bs-seg"><button type="button" data-g="fam" aria-pressed="true">Família</button><button type="button" data-g="rar" aria-pressed="false">Raridade</button></span></div><div id="bsGrid"></div></div>
        <aside class="bs-det" id="bsDet" aria-live="polite"></aside></div>`;
    // sem mês nem contagem de dias: a tela aparece nos vídeos do curso e não pode ficar velha
    q('#bsMes').textContent = 'LENDÁRIOS DO MÊS';
    const e = estado();
    { const nr = lista().filter((b) => b[3] === 'r' && e.cap[b[0]]).length, cb = q('#bsCartBt'); if (cb && nr) cb.innerHTML = '<button type="button" class="bs-gb bs-gb-on" id="bsCartAbre" data-test="abrir-cartao-cacador">Ver meu cartão</button>'; }
    atual = POR[h] && !ehChefao(h) ? h : /^\?[123]$/.test(h) ? h : (Object.keys(e.cap).find((k) => POR[k] && !ehChefao(k)) || lista()[0][0]);
    pintaTudo();
    if (POR[h] && !ehChefao(h)) { abre(h); const t = q(`.bs-t[data-s="${h}"]`); if (t && innerWidth > 1020) t.scrollIntoView({ block: 'center' }); }
    if (/^\?[123]$/.test(h)) { abre(h); q('#bsLendT').scrollIntoView({ block: 'center' }); }
    lendCarrega();
    if (aba === 'best' && lendLiga() && lendToken() && hallEscolha() === null) setTimeout(perguntaHall, 900);
    mitCarrega(() => { if (h === 'diploma' && MT && MT.cap) diplomaMit(); else if (h === 'mitico' || h === 'diploma') q('#bsMitCard').scrollIntoView({ block: 'center' }); });
  }
  function paginaBestiario() {
    if (!bossLib()) return location.replace('dashboard.html');
    const h = decodeURIComponent(location.hash.slice(1));
    aba = h === 'chefoes' || ehChefao(h) || !bestLib() ? 'boss' : 'best';
    casca('bestiario', `<div class="bs"><div id="bsAbas"></div><div id="bsAba"></div></div>`);
    q('#bsAbas').innerHTML = abas();
    overlays(); acendeComuns(); montaAba(h);
    document.title = (aba === 'boss' ? 'Bosstiário' : 'Bestiário') + ' · FlowDesk';
    q('.bs').addEventListener('click', (ev) => {
      const ab = ev.target.closest('.bs-aba'), t = ev.target.closest('.bs-t,.bb-p,.bs-lslot'), fb = ev.target.closest('.bs-fb'), gb = ev.target.closest('[data-g]');
      if (ab) {
        if (ab.getAttribute('aria-disabled') === 'true') return toast('O Bestiário abre no EP22. Até lá, os chefões dos desafios ficam aqui no Bosstiário.');
        if (ab.dataset.aba === aba) return; aba = ab.dataset.aba; q('#bsAbas').innerHTML = abas(); montaAba(''); document.title = (aba === 'boss' ? 'Bosstiário' : 'Bestiário') + ' · FlowDesk'; history.replaceState(null, '', aba === 'boss' ? '#chefoes' : location.pathname);
      } else if (t) abre(t.dataset.s);
      else if (fb) { filtro = fb.dataset.f; pintaTudo(); }
      else if (gb) { grupo = gb.dataset.g; qq('[data-g]').forEach((x) => x.setAttribute('aria-pressed', String(x === gb))); pintaTudo(); }
      else if (ev.target.closest('.bs-vidb')) { const v = ev.target.closest('.bs-vidb').querySelector('video'); grande(v.getAttribute('src'), v.currentTime); }
      else if (ev.target.closest('[data-hall-troca]')) perguntaHall();
      else if (ev.target.closest('#bsCartAbre')) cartaoCacador();
      else if (ev.target.closest('#bsUsaPista')) usaPista(ev.target.closest('#bsUsaPista'));
      else if (ev.target.closest('[data-mit="dip"]')) diplomaMit();
      else if (ev.target.closest('.bs-fx')) q('#bsDet').classList.remove('on');
    });
    document.addEventListener('keydown', (ev) => { if (ev.key !== 'Escape') return; if (q('#bsCc')) q('#bsCc').remove(); else if (q('#bsGr')) q('#bsGr').remove(); else q('#bsDet').classList.remove('on'); });
  }
  // ---------- cartão de caçador: tudo que o aluno capturou, com as fotos como prova (libera no primeiro raro) ----------
  function cartaoCacador() {
    const e = estado(), L = lista(), d = dados(), conta = (typeof contas === 'function' && contas()[sessao()]) || {};
    const v = (b) => !!e.cap[b[0]], raros = L.filter((b) => b[3] === 'r' && v(b));
    if (!raros.length) return toast('O cartão libera no primeiro raro que você pegar.');
    const C = chefoes(), nb = C.filter(v).length, nl = L.filter(v).length;
    const pts = L.reduce((s2, b) => s2 + (v(b) ? RAR[b[3]][2] : 0), 0) + nb * RAR.b[2];
    const ordem = [...raros, ...C.filter(v), ...L.filter((b) => b[3] === 'c' && v(b))].slice(0, 12);
    const fotos = raros.filter((b) => e.cap[b[0]].foto).slice(0, 2);
    e.cartao = e.cartao || { nome: (d && d.cartao && d.cartao.nome) || conta.nome || '' };
    const quando = new Date().toLocaleDateString('pt-BR');
    const o = document.createElement('div'); o.className = 'bs-cc bs-o'; o.id = 'bsCc'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Cartão de caçador');
    o.innerHTML = `<div class="bs-ccb"><button type="button" class="bs-fx" aria-label="Fechar">✕</button>
      <div class="bs-cch"><h2>Cartão de caçador</h2><p>Tudo que você capturou, com as fotos como prova. Baixe e poste no LinkedIn.</p></div>
      <div class="bs-ccp"><div class="bs-ccw"><div class="cc" id="bsCard" data-test="cartao-cacador">
        <div class="cc-bg"></div>
        <div class="cc-l"><div class="cc-k"><i></i>BESTIÁRIO DE BUGS · FLOWDESK</div>
          <div class="cc-nm" id="bsCcNome"></div><div class="cc-sub">caça bugs no FlowDesk · ${quando}</div>
          <div class="cc-st"><div><b>${nl}<small>/${L.length}</small></b><span>criaturas</span></div><div><b>${raros.length}<small>/${L.filter((b) => b[3] === 'r').length}</small></b><span>raros</span></div><div><b>${nb}<small>/${C.length}</small></b><span>chefões</span></div><div><b>${pts}</b><span>pontos de caçador</span></div></div>
          ${fotos.length ? `<div class="cc-pv"><span>A PROVA</span>${fotos.map((b) => `<figure><img src="${e.cap[b[0]].foto}" alt=""><figcaption>${b[1]}</figcaption></figure>`).join('')}</div>` : ''}
        </div>
        <div class="cc-r"><div class="cc-g">${ordem.map((b) => `<div class="cc-t" style="--r:${RAR[b[3]][1]}">${corpo(b[0])}</div>`).join('')}</div></div>
        <div class="cc-sig"><img src="img/icon.png" alt=""><b>FlowDesk</b><div class="cc-av"><img src="img/av_rafael.png" alt=""><img src="img/av_gabriela.png" alt=""><img src="img/av_lucas.png" alt=""><img src="img/av_beatriz.png" alt=""></div><span>assinado pelo time · curso <b>Vida de QA</b></span></div>
      </div></div></div>
      <div class="bs-ccc"><label class="campo"><span>Nome no cartão</span><input class="in" id="bsCcIn" maxlength="26" data-test="cartao-cacador-nome"></label>
        <button type="button" class="btn" id="bsCcBaixa" data-test="baixar-cartao-cacador">Baixar cartão (PNG)</button>
        <label class="campo"><span>Poste no LinkedIn também</span><textarea class="in" id="bsCcTx" rows="7" data-test="cartao-cacador-texto"></textarea></label>
        <div class="bs-ccbt"><button type="button" class="btn sec" id="bsCcCopia">Copiar texto</button><a class="btn sec" id="bsCcLi" target="_blank" rel="noopener">Abrir o LinkedIn</a></div>
        <small>No LinkedIn, cole o texto e anexe a imagem que você baixou.</small></div></div>`;
    document.body.appendChild(o);
    const inp = q('#bsCcIn', o), tx = q('#bsCcTx', o);
    inp.value = e.cartao.nome;
    const texto = () => `Montei meu bestiário de bugs no FlowDesk 🐞\n\n${nl} de ${L.length} criaturas, ${raros.length} ${raros.length === 1 ? 'raro caçado' : 'raros caçados'} com a câmera e ${nb} de ${C.length} chefões dos desafios. Cada criatura é um tipo de bug, e a foto do bug acontecendo é a prova\n\nO FlowDesk é o sistema de prática do curso Vida de QA, do Vinícius Torales\n\n` + (typeof CURSO_URL !== 'undefined' && CURSO_URL ? `${CURSO_URL}\n\n` : '') + '#QA #testedesoftware #bugs';
    const pinta = () => { q('#bsCcNome', o).textContent = e.cartao.nome || 'Você'; if (!e.cartao.txtEditado) tx.value = texto(); q('#bsCcLi', o).href = 'https://www.linkedin.com/feed/?shareActive=true&text=' + encodeURIComponent(tx.value); };
    const ajusta = () => { const w = q('.bs-ccp', o).clientWidth, k = Math.min(1, w / 1200); q('.bs-ccw', o).style.transform = `scale(${k})`; q('.bs-ccp', o).style.height = (627 * k) + 'px'; };
    if (e.cartao.txt) tx.value = e.cartao.txt;
    inp.oninput = () => { e.cartao.nome = inp.value; guarda(e); pinta(); };
    tx.oninput = () => { e.cartao.txt = tx.value; e.cartao.txtEditado = true; guarda(e); pinta(); };
    q('#bsCcCopia', o).onclick = async () => { try { await navigator.clipboard.writeText(tx.value); } catch (err) { tx.select(); document.execCommand('copy'); } toast('Texto copiado'); };
    q('#bsCcBaixa', o).onclick = async () => {
      const bt = q('#bsCcBaixa', o); bt.disabled = true; bt.textContent = 'Gerando…';
      try {
        if (!window.htmlToImage) await new Promise((ok, erro) => { const sc = document.createElement('script'); sc.src = 'js/vendor/html-to-image.js'; sc.onload = ok; sc.onerror = erro; document.head.appendChild(sc); });
        await document.fonts.ready;
        const url = await window.htmlToImage.toPng(q('#bsCard', o), { pixelRatio: 2, width: 1200, height: 627, cacheBust: true });
        const a2 = document.createElement('a'); a2.href = url; a2.download = 'cartao-de-cacador-flowdesk.png'; a2.click();
        toast('Cartão baixado. Agora é só postar!');
      } catch (err) { toast('Não deu pra gerar a imagem. Tenta de novo.', true); }
      bt.disabled = false; bt.textContent = 'Baixar cartão (PNG)';
    };
    o.addEventListener('click', (ev) => { if (ev.target === o || ev.target.closest('.bs-fx')) o.remove(); });
    addEventListener('resize', ajusta); ajusta(); pinta(); q('.bs-fx', o).focus();
  }
  function grande(src, t = 0) {
    const o = document.createElement('div'); o.className = 'bs-gr'; o.id = 'bsGr'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'O bug em ação');
    o.innerHTML = `<div class="bs-grb"><button type="button" class="bs-fx" aria-label="Fechar">✕</button><video src="${src}" autoplay muted loop playsinline></video></div>`;
    o.onclick = (ev) => { if (ev.target === o || ev.target.closest('.bs-fx')) o.remove(); };
    document.body.appendChild(o); const v = q('video', o); v.currentTime = t; v.play().catch(() => {}); q('.bs-fx', o).focus();
  }
  function abre(slug) {
    atual = slug; const e = estado();
    if (slug && slug[0] !== '?' && e.cap[slug] && !e.cap[slug].visto) { e.cap[slug].visto = true; guarda(e); }
    pintaTudo(); q('#bsDet').classList.add('on');
  }
  function pintaTudo() {
    if (q('#bsAbas')) q('#bsAbas').innerHTML = abas();
    if (aba === 'boss') return pintaBoss();
    if (!q('#bsGrid')) return;
    pintaLend(); pintaMit();
    const e = estado(), v = (b) => !!e.cap[b[0]], L = lista(), LL = (LD && LD.lend) || [], nL = LL.filter((x) => x.cap).length;
    const tot = (t) => L.filter((b) => b[3] === t).length, peg = (t) => L.filter((b) => b[3] === t && v(b)).length;
    const pts = L.reduce((s, b) => s + (v(b) ? RAR[b[3]][2] : 0), 0) + nL * RAR.l[2] + (e.mitCap ? RAR.m[2] : 0), pegAll = L.filter(v).length, C = 2 * Math.PI * 38;
    q('#bsProg').innerHTML = `<div class="bs-anel" aria-label="${pegAll} de ${L.length} criaturas"><svg viewBox="0 0 92 92"><defs><linearGradient id="bsGp" x1="0" x2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#c4b5fd"/></linearGradient></defs><circle class="bs-fd" cx="46" cy="46" r="38"/><circle class="bs-vl" cx="46" cy="46" r="38" stroke-dasharray="${C * pegAll / L.length} ${C}"/></svg><b>${pegAll}<small>de ${L.length}</small></b></div>
      <div class="bs-barras">${['c', 'r', 'l'].map((t) => { const T = t === 'l' ? 3 : tot(t), P = t === 'l' ? nL : peg(t); return `<div class="bs-br" style="--c:${RAR[t][1]}"><span class="bs-gm"></span><span>${RAR[t][0]}s</span><span class="bs-tr"><i style="width:${T ? 100 * P / T : 0}%"></i></span><em>${P}/${T}</em></div>`; }).join('')}</div>
      <div class="bs-pts"><b data-test="bestiario-pontos">${pts}</b><small>pontos de caçador</small></div>`;
    const cont = {}, ach = {}; L.forEach((b) => { cont[b[2]] = (cont[b[2]] || 0) + 1; if (v(b)) ach[b[2]] = (ach[b[2]] || 0) + 1; });
    const fb = (k, nome, a, c) => `<button type="button" class="bs-fb ${a === c ? 'bs-cheia' : ''}" data-f="${k === 'todos' ? '' : k}" aria-pressed="${(k === 'todos' && !filtro) || filtro === k}"><span class="bs-ic">${svg(k)}</span><span class="bs-tx2"><span class="bs-n2">${nome}</span><span class="bs-pg"><i><b style="width:${100 * a / c}%"></b></i><em>${a}/${c}</em></span></span></button>`;
    q('#bsFam').innerHTML = fb('todos', 'Todas', pegAll, L.length) + Object.entries(FAM).map(([k, nm]) => fb(k, nm, ach[k] || 0, cont[k] || 0)).join('');
    const stars = (t) => [0, 1, 2].map((k) => `<i class="${{ c: 1, r: 2, l: 3 }[t] > k ? 'on' : ''}"></i>`).join('');
    const quadro = (b) => { const ok = v(b), nv = ok && !e.cap[b[0]].visto;
      return `<button type="button" class="bs-t ${ok ? '' : 'bs-bloq'} ${nv ? 'bs-novo' : ''} ${b[0] === atual ? 'bs-sel' : ''}" style="--r:${RAR[b[3]][1]}" data-s="${b[0]}" data-test="bestiario-${b[0]}" aria-label="${ok ? b[1] : 'Bloqueado'}, ${RAR[b[3]][0]}, ${FAM[b[2]]}">${corpo(b[0])}<span class="bs-st">${stars(b[3])}</span>${ok ? '' : CAD}<span class="bs-gemc"></span><span class="bs-nm">${ok ? b[1] : '???'}</span></button>`; };
    const lend = [1, 2, 3].map((k) => { const x = LL.find((y) => y.k === k), c = x && x.cap;
      return `<button type="button" class="bs-t ${c ? '' : 'bs-bloq'} bs-leg ${atual === '?' + k ? 'bs-sel' : ''}" style="--r:var(--lend)" data-s="?${k}" data-test="bestiario-lendario-${k}" aria-label="${c ? esc(c.nome) + ', Lendário' : 'Lendário desconhecido'}">${c ? `<img src="${c.arte}" alt="">` : '<span class="bs-q">?</span>'}<span class="bs-st">${stars('l')}</span>${c ? '' : CAD}<span class="bs-gemc"></span><span class="bs-nm">${c ? esc(c.nome) : '???'}</span></button>`; }).join('');
    const idx = L.filter((b) => !filtro || b[2] === filtro), ordem = (a, c) => (a[3] === c[3] ? 0 : a[3] === 'c' ? -1 : 1);
    let grupos = grupo === 'rar'
      ? ['c', 'r'].map((t) => ({ tit: RAR[t][0] + 's', cab: `<span class="bs-gm" style="--c:${RAR[t][1]}"></span>`, itens: idx.filter((b) => b[3] === t) }))
      : Object.keys(FAM).map((k) => ({ tit: FAM[k], cab: svg(k), itens: idx.filter((b) => b[2] === k).sort(ordem) }));
    grupos = grupos.filter((g) => g.itens.length);
    q('#bsGrid').innerHTML = grupos.map((g) => `<section class="bs-sec"><h3>${g.cab}${g.tit} <em>${g.itens.filter(v).length}/${g.itens.length}</em></h3><div class="bs-tiles">${g.itens.map(quadro).join('')}</div></section>`).join('')
      + (filtro ? '' : `<section class="bs-sec"><h3><span class="bs-gm" style="--c:var(--lend)"></span>Lendários do mês <em>${nL}/3</em></h3><div class="bs-tiles">${lend}</div></section>`);
    ficha(e);
  }
  const mesDe = (k) => { const M = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], m = /^(\d{4})-(\d{2})$/.exec(String(k || '')); return m ? `em ${M[+m[2] - 1]} de ${m[1]}` : 'antes'; };
  function ficha(e) {
    const d = q('#bsDet'), on = d.classList.contains('on') ? ' on' : '';
    if (!atual || atual[0] === '?') {
      const k = Number(String(atual || '?1').slice(1)) || 1, x = LD && LD.lend.find((y) => y.k === k), c = x && x.cap, np = x ? x.pistas.length : 0;
      d.className = 'bs-det ' + (c ? '' : 'bs-bloq') + on; d.style.setProperty('--r', 'var(--lend)');
      const pistas = [0, 1, 2].map((i) => (x && x.pistas[i] ? `<li><b>Pista ${i + 1}</b>${esc(x.pistas[i])}</li>` : `<li class="bs-lfalta"><b>Pista ${i + 1}</b>Trancada. Cada raro que você pega abre uma.</li>`)).join('');
      const pode = !!(LD && x && !c && np < 3 && LD.disponiveis > 0);
      const bt = LD && x && !c && np < 3 ? `<button type="button" class="bs-gb ${pode ? 'bs-gb-on' : ''}" id="bsUsaPista" data-k="${k}" data-test="usar-pista"${pode ? '' : ' aria-disabled="true"'}>${pode ? `Usar uma pista aqui · ${LD.disponiveis} pra usar` : 'Pegue um raro pra ganhar uma pista'}</button>` : '';
      d.innerHTML = `<button type="button" class="bs-fx" aria-label="Fechar">✕</button><div class="bs-arte">${c ? `<img src="${c.arte}" alt="">` : '<span class="bs-qd">?</span>'}</div><div class="bs-dc"><span class="bs-rot"><span class="bs-gemi"></span>LENDÁRIO${c ? ' · ' + esc(c.fam) : ''} · ${RAR.l[2]} pontos</span><h2 data-test="lendario-nome">${c ? esc(c.nome) : '???'}</h2><div class="bs-ln">${c ? `Capturado em ${dataBR(new Date(c.quando).toISOString())} · caçador nº ${c.ordem} este mês` : `Lendário ${k} do mês. Onde ele mora, só as pistas dizem.`}</div><div class="bs-stl"><i class="on"></i><i class="on"></i><i class="on"></i></div>`
        + (x && x.volta ? `<div class="bs-est bs-voltou"><h3>Ele voltou</h3><p>Ninguém pegou esse lendário ${esc(mesDe(x.volta))}. Ele voltou pra mais uma chance este mês.</p></div>` : '')
        + (c ? `<div class="bs-est"><h3>O que ele faz</h3><p>${esc(c.oque)}</p></div>` : '')
        + (c && c.codigo ? `<div class="bs-est bs-premio"><h3>Você pegou primeiro</h3><p>Seu código do Vida de QA 2: <b data-test="codigo-premio">${esc(c.codigo)}</b></p></div>` : '')
        + (LD ? `<div class="bs-est bs-pista"><h3>Pistas</h3><ol class="bs-lpis">${pistas}</ol>${bt}</div>` : `<div class="bs-est bs-trava"><h3>Pistas</h3><p>${esc(avisoLend())}</p></div>`) + '</div>';
      return;
    }
    const [slug, nm, f, t, ond, e1, e2, e3] = POR[atual], cap = e.cap[slug], ok = !!cap;
    d.className = 'bs-det ' + (ok ? '' : 'bs-bloq') + on; d.style.setProperty('--r', RAR[t][1]);
    const txt = [['O que ele faz', e1], ['Onde se esconde', e2], ['Como pegar de vez', e3]].map(([h, tx]) => `<div class="bs-est"><h3>${h}</h3><p>${esc(tx)}</p></div>`).join('');
    const blocos = ok
      ? (cap.via === 'aula'
          ? `<div class="bs-est"><h3>O bug em ação</h3>${REPLAY.has(slug) ? `<button type="button" class="bs-vidb" aria-label="Ver o vídeo maior"><video class="bs-vid" src="${IMG}replay/${slug}.mp4?v=3" autoplay muted loop playsinline data-test="bestiario-video"></video></button>` : ''}<span class="bs-quando">Você viu esse bug no ${esc(ond.split(' · ')[0])}</span></div>` + txt
          : txt + `<div class="bs-est"><h3>Sua evidência</h3>${cap.foto ? '<div class="bs-foto" id="bsEvi" data-test="bestiario-evidencia"></div>' : '<p>Capturado sem foto.</p>'}<span class="bs-quando">Capturado em ${dataBR(cap.quando)}</span></div>` + (t === 'b' ? noDesafio(slug) : ''))
      : t === 'c'
        ? `<div class="bs-est bs-trava"><h3>Ainda não apareceu</h3><p>Esse bug aparece no ${esc(ond.split(' · ')[0])}. Ele acende aqui quando você chegar nessa aula.</p></div>`
        : `<div class="bs-est bs-pista"><h3>Pista</h3><p data-test="bestiario-pista">${esc(HABITAT[slug] || 'Ninguém sabe onde ele mora.')}</p></div><div class="bs-est bs-trava"><h3>O que ele faz</h3><p>Abre quando você pegar no flagra.</p></div>`;
    d.innerHTML = `<button type="button" class="bs-fx" aria-label="Fechar">✕</button><div class="bs-arte ${t === 'b' ? 'bb-arte' : ''}">${t === 'b' ? `<img class="bb-portimg" src="${IMG}portal.webp" alt="">` : ''}${!ok && t === 'b' ? sombra(slug) : corpo(slug)}</div>
      <div class="bs-dc"><span class="bs-rot"><span class="bs-gemi"></span>${RAR[t][0].toUpperCase()} · ${FAM[f]} · ${RAR[t][2]} pontos</span>
        <h2 data-test="bestiario-nome">${ok ? nm : '???'}</h2><div class="bs-ln">${t === 'b' ? `Onde: ${COVIL[PORTAL[slug][0]][0]}, portal ${PORTAL[slug][1]}` : ok || t === 'c' ? 'Onde: ' + ond : 'Onde: ninguém mostra. Explore o FlowDesk.'}</div>
        <div class="bs-stl" title="Dificuldade">${[0, 1, 2].map((k) => `<i class="${{ c: 1, r: 2, b: 3, l: 3 }[t] > k ? 'on' : ''}"></i>`).join('')}</div>${blocos}</div>`;
    if (ok && cap.foto) requestAnimationFrame(() => pintaFoto(q('#bsEvi'), cap.foto));
    const br = d.querySelector('.bs-rep'); if (br) br.onclick = () => reporta(br.dataset.s);
  }

  // pro app.js: a página, a captura (missões que provam o bug vão usar) e a câmera
  window.paginaBestiario = paginaBestiario;
  // ---------- página do hall dos míticos (no menu, pra todo mundo: é a vitrine do mítico) ----------
  function paginaHall() {
    const e = estado(), L = lista(), n = L.filter((b) => e.cap[b[0]]).length, nc = L.filter((b) => b[3] === 'c').length, nr = L.filter((b) => b[3] === 'r').length;
    const como = !bestLib() ? `O bestiário abre no EP22. Lá, cada bug que você pega no flagra vira uma criatura. Completar os ${nc} comuns e os ${nr} raros só acorda o mítico. Aí começa a caçada: você recebe pistas e tem que achar e fotografar ele no FlowDesk.`
      : mitLocal(e) ? 'O mítico acordou pra você. Agora é caçada: os versos no card são as pistas, e ele só aparece na foto certa.'
      : `Complete os comuns e os raros do bestiário pra acordar o mítico. Você tem ${n} de ${L.length}. Aí começa a caçada: ele não vem de graça, você ainda tem que achar e fotografar.`;
    casca('hall', `<div class="bs mt-pg"><section class="mt-hall" id="bsMitHall" aria-labelledby="mtHallT"></section>
      <div class="mt-pgtop"><div class="bs-gc bs-mit" id="bsMitCard" style="--g:#e879f9"><span class="bs-gi">${CAD}</span><div id="bsMitTx"></div></div>
        <div class="bs-gc mt-como" style="--g:#fbbf24"><span class="bs-gi"><b class="bs-gim">♛</b></span><div><h3>Como entrar no hall</h3><p id="mtComo">${como}</p>${bossLib() ? `<a class="bs-gb bs-gb-on" href="bestiario.html" data-test="hall-abrir-bestiario">Abrir o ${bestLib() ? 'bestiário' : 'bosstiário'}</a>` : ''}</div></div></div></div>`);
    document.title = 'Hall dos míticos · FlowDesk';
    overlays(); pintaMit();
    q('.mt-pg').addEventListener('click', (ev) => { if (ev.target.closest('[data-mit="dip"]')) diplomaMit(); });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && q('#bsCc')) q('#bsCc').remove(); });
    mitCarrega(() => {
      if (MT && MT.cap && q('#mtComo')) q('#mtComo').textContent = 'Você pegou o mítico e está no hall pra sempre. Coloque sua foto no card do mítico pra aparecer nele.';
      if (location.hash === '#diploma' && MT && MT.cap) diplomaMit();
    });
  }
  window.paginaHall = paginaHall;
  window.bsCapturar = capturar;
  window.bsCamera = poeCamera;
  window.bsCartao = cartaoCacador;
  if (typeof casca === 'function' && document.body.dataset.page !== 'bestiario') poeCamera();
})();
