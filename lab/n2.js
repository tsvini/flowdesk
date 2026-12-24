// Playwright Nível 2: coisas em comum das páginas de missões, caça aos bugs e cartão.
// Tudo roda no navegador do aluno: o progresso fica no localStorage e as provas vêm da API pública do GitHub.
const N2 = (() => {
  const LAB = 'https://tsvini.github.io/flowdesk/lab/';
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = {
    get: (k, padrao) => { try { const v = localStorage.getItem(k); return v == null ? padrao : JSON.parse(v); } catch (e) { return padrao; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* navegador sem armazenamento */ } },
  };
  const perfil = () => LS.get('n2:perfil', { nome: '', repo: '' });
  const b64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
  const brasilia = (d, o) => new Intl.DateTimeFormat('pt-BR', Object.assign({ timeZone: 'America/Sao_Paulo' }, o)).format(new Date(d));

  function topo(pagina) {
    const it = (href, id, tx) => `<a href="${href}" class="${pagina === id ? 'on' : ''}" data-test="n2-nav-${id}">${tx}</a>`;
    document.body.insertAdjacentHTML('afterbegin', `<header class="n2-top"><a class="n2-logo" href="index.html"><img src="../img/icon.png" alt="">FlowDesk<small>Playwright Nível 2</small></a>
      <nav class="n2-nav" aria-label="Playwright Nível 2">${it('index.html', 'clima', 'Clima das filiais')}${it('missoes.html', 'missoes', 'Missões')}${it('caca.html', 'caca', 'Caça aos bugs')}${it('conclusao.html', 'cartao', 'Cartões')}</nav></header>`);
  }

  // Lê o repositório público do aluno: árvore de arquivos, o texto do código e as execuções do GitHub Actions
  async function lerRepo(repo) {
    repo = String(repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$|\/$/g, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return { erro: 'Escreve no formato usuario/repositorio.' };
    const api = async (p) => { const r = await fetch(`https://api.github.com/repos/${repo}${p}`, { headers: { Accept: 'application/vnd.github+json' } }); if (r.status === 403 || r.status === 429) throw new Error('limite'); if (!r.ok) return null; return r.json(); };
    try {
      const info = await api(''); if (!info) return { erro: 'Não achei esse repositório no GitHub. Confere o nome e se ele é público.' };
      const br = info.default_branch;
      const arvore = await api(`/git/trees/${encodeURIComponent(br)}?recursive=1`);
      const paths = ((arvore && arvore.tree) || []).filter((x) => x.type === 'blob' && !/(^|\/)node_modules\//.test(x.path)).map((x) => x.path);
      const raw = async (p) => { try { const r = await fetch(`https://raw.githubusercontent.com/${repo}/${encodeURIComponent(br)}/${p.split('/').map(encodeURIComponent).join('/')}`); return r.ok ? await r.text() : ''; } catch (e) { return ''; } };
      const ignora = /(^|\/)(playwright-report|blob-report|test-results|dist|build|coverage|\.next)\//;
      const cfgPath = paths.find((p) => /(^|\/)playwright\.config\.(ts|js|mjs|cjs)$/.test(p) && !ignora.test(p)) || '';
      const eTeste = (p) => (/\.(spec|test)\.|(^|\/)(tests?|e2e|caca)\//.test(p) ? 0 : 1); // os testes primeiro
      const codigos = paths.filter((p) => /\.(ts|js|mjs|cjs)$/.test(p) && !/\.d\.ts$/.test(p) && !ignora.test(p)).sort((a, b) => eTeste(a) - eTeste(b));
      const ler = [...new Set([cfgPath, ...paths.filter((p) => /(^|\/)(package\.json|tsconfig\.json)$/.test(p) && !ignora.test(p)), ...paths.filter((p) => /^\.github\/workflows\/.+\.ya?ml$/.test(p)).slice(0, 12),
        ...codigos.slice(0, 80), ...paths.filter((p) => /\.feature$/.test(p) && !ignora.test(p)).slice(0, 40)])].filter(Boolean);
      const arquivos = {}; await Promise.all(ler.map(async (p) => { arquivos[p] = await raw(p); }));
      const ag = (await api('/actions/runs?event=schedule&per_page=20')) || {}, runs = ag.workflow_runs || []; // só as agendadas: é o robô
      const fechados = await api('/pulls?state=closed&per_page=30'), prs = (Array.isArray(fechados) ? fechados : []).filter((p) => p.merged_at).map((p) => ({ titulo: p.title || '', texto: p.body || '' })); // módulo 7: o PR com o teste do agente
      return { repo, branch: br, paths, arquivos, cfgPath, prs, runs, runsTotal: ag.total_count || runs.length, url: info.html_url, api, raw };
    } catch (e) {
      return { erro: e.message === 'limite' ? 'O GitHub limita as consultas sem login a 60 por hora. Espera um pouco e tenta de novo.' : 'Não deu pra falar com o GitHub agora. Tenta de novo daqui a pouco.' };
    }
  }
  const texto = (s, re) => Object.entries(s.arquivos).filter(([p]) => re.test(p)).map(([, t]) => t).join('\n');
  const cfg = (s) => (s.cfgPath ? s.arquivos[s.cfgPath] || '' : '');
  const codigo = (s) => texto(s, /\.(ts|js|mjs)$/);
  const workflows = (s) => texto(s, /^\.github\/workflows\//);
  const horas = (d) => (Date.now() - new Date(d).getTime()) / 36e5;

  // ---------- reports que liberam as versões corrigidas ----------
  const REPORTS = [
    { id: 'arredonda', ep: 'EP17', titulo: 'O −2,5 de Reykjavik', re: [/2[,.]5/, /([-−]\s*3|arredond)/i] },
    { id: 'sem-conexao', ep: 'EP18', titulo: 'A API caiu e a tela não avisou', re: [/(api|conex|fora do ar)/i, /(aviso|nota|pequen|salvo|antig|velh)/i] },
    { id: 'carregando', ep: 'EP19', titulo: '"Sem conexão" enquanto carrega', re: [/(carreg|lent|demor)/i, /(sem conex|salvo|velh|antig)/i] },
    { id: 'resumo-vencido', ep: 'EP25', titulo: 'O resumo de três horas dizendo agora', re: [/(resumo|flowbot)/i, /(agora|3 horas|tr[eê]s horas|idade|hora)/i] },
    { id: 'hoje', ep: 'EP26', titulo: 'O "Hoje" que era 27 de novembro', re: [/hoje/i, /(27\/11|27 de novembro|data|salvo|antig|velh)/i] },
    // acessibilidade (módulo 4): os sérios barram o release e ganham versão corrigida; os moderados vão pra fila da sprint, sem correção
    { id: 'contraste', ep: 'EP32', titulo: 'Texto com pouco contraste no mapa', tag: 'barra o release', re: [/(contraste|color-contrast)/i, /(menu|texto|elemento|bot[aã]o|cor|leg[ií]vel|ler|neve)/i] },
    { id: 'nome-falado', ep: 'EP32', titulo: 'O comando de voz não acha a filial', tag: 'barra o release', re: [/(nome falado|leitor de tela|comando de voz|label-content-name-mismatch|nome acess[ií]vel|aria-label)/i, /(texto|tela|bot[aã]o|filial|pin)/i] },
    { id: 'anuncio-flowbot', ep: 'EP32', titulo: 'O leitor de tela não anuncia o resumo do FlowBot', re: [/(flowbot|resumo)/i, /(anunci|leitor de tela|status|aria-live)/i] },
    { id: 'area-principal', ep: 'EP34', titulo: 'Falta a área principal da página', prazo: 'sprint 22', re: [/(principal|main|landmark)/i] },
    { id: 'regioes', ep: 'EP34', titulo: 'Conteúdo fora das regiões', prazo: 'sprint 22', re: [/(regi[aã]o|regi[oõ]es|region|landmark)/i] },
    { id: 'refatoracao', ep: 'EP47', titulo: 'A versão 2.5 voltou a mostrar −2,5 como −2°', re: [/2[,.]5/, /([-−]\s*[23]\b|arredond)/i] },
    { id: 'link-do-dia', ep: 'EP53', titulo: 'O link da previsão abre no dia de hoje', re: [/(link|endere[cç]o|url|recarreg|atualiz|F5)/i, /(hoje|agora)/i, /(previs[aã]o|amanh[aã]|dia escolhido|outro dia)/i] },
    { id: 'sexta', ep: 'EP55', titulo: 'Sexta, 23h: Dubai sem temperatura', re: [/dubai/i, /(nan|sem temperatura|temperatura)/i, /(campo|temperature_2m|2M|nome)/i] },
  ];
  const reports = () => LS.get('n2:reports', {});
  function confereReport(id, r) {
    const def = REPORTS.find((x) => x.id === id), tudo = `${r.titulo} ${r.passos} ${r.esperado} ${r.obtido}`;
    if (!r.titulo.trim() || !r.esperado.trim() || !r.obtido.trim() || r.passos.trim().length < 15) return 'Preenche título, passos, esperado e obtido, como num card de bug de verdade.';
    if (!def.re.every((re) => re.test(tudo))) return 'A Gabriela leu e não conseguiu entender o bug. Descreve o que você viu na tela e o que deveria ter aparecido.';
    return '';
  }
  function urlsCorrigidas() {
    const ok = Object.keys(reports());
    const normais = REPORTS.filter((x) => !['sexta', 'refatoracao'].includes(x.id) && !x.prazo && ok.includes(x.id)).map((x) => x.id);
    const urls = [];
    if (normais.length) urls.push({ rot: 'Versão corrigida', url: `${LAB}?corrigido=${normais.join(',')}` });
    if (ok.includes('refatoracao')) urls.push({ rot: 'Versão 2.5, corrigida', url: `${LAB}?versao=refatoracao&corrigido=${[...normais, 'refatoracao'].join(',')}` });
    if (ok.includes('sexta')) urls.push({ rot: 'Versão de sexta, corrigida', url: `${LAB}?versao=sexta&corrigido=${['sexta', ...normais].join(',')}` });
    return urls;
  }

  // o horário passado pro page.clock tem o fuso escrito (Z ou -03:00), direto na chamada ou numa constante
  const ISO_COM_FUSO = String.raw`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})`;
  function instanteComFuso(s) {
    const c = codigo(s), lit = new RegExp(`^['"\`]${ISO_COM_FUSO}['"\`]$`);
    if (new RegExp(`clock\\.(?:setFixedTime|install|setSystemTime|pauseAt)\\(\\s*(?:\\{\\s*time\\s*:\\s*)?new Date\\(\\s*['"\`]${ISO_COM_FUSO}['"\`]`).test(c)) return true;
    return [...c.matchAll(/clock\.(?:setFixedTime|install|setSystemTime|pauseAt)\(\s*(?:\{\s*time\s*:\s*)?([^,)}\s]+)/g)].some(([, arg]) => lit.test(arg)
      || (/^[A-Za-z_$][\w$]*$/.test(arg) && new RegExp(`(?:const|let)\\s+${arg}\\s*(?::[^=]+)?=\\s*['"\`]${ISO_COM_FUSO}['"\`]`).test(c)));
  }

  // ---------- missões ----------
  const MISSOES = [
    { mod: 0, ep: 'EP05B', titulo: 'De volta ao FlowDesk', itens: [
      ['Projeto Playwright em TypeScript', 'playwright.config.ts e tsconfig.json no repositório', (s) => /\.ts$/.test(s.cfgPath) && s.paths.some((p) => /(^|\/)tsconfig\.json$/.test(p))],
      ["testIdAttribute: 'data-test' no config", 'O getByTestId procura o data-test do /lab', (s) => /testIdAttribute\s*:\s*['"]data-test['"]/.test(cfg(s))],
      ['Script typecheck com tsc --noEmit', 'O Playwright não confere tipos sozinho (EP02B)', (s) => /"[^"]+"\s*:\s*"[^"]*\btsc\b[^"]*--noEmit/.test(texto(s, /(^|\/)package\.json$/))],
      ['Lint com o plugin do Playwright', 'eslint-plugin-playwright no package.json (EP02B)', (s) => /"eslint-plugin-playwright"\s*:/.test(texto(s, /(^|\/)package\.json$/))],
      ['Teste que confere as 8 filiais', 'Seletor pelo começo filial- e toHaveCount(8)', (s) => /filial-/.test(codigo(s)) && /toHaveCount\(\s*(8|[\w.]+\.length)\s*\)/.test(codigo(s))],
      ['Pin de Londres achado pelo papel', "getByRole('button', { name: 'Londres' }) (EP05A)", (s) => /getByRole\(\s*['"]button['"]\s*,\s*\{[^}]*name\s*:\s*((['"]|\/\^?)Londres|nomeDaFilial\()/.test(codigo(s))], // depois do EP10 o nome vem da ClimaPage
    ] },
    { mod: 1, ep: 'EP15', titulo: 'A tela mente', itens: [
      ['Tela conferida contra a API', 'waitForResponse ouvindo a API do clima', (s) => /waitForResponse/.test(codigo(s)) && /(open-meteo|forecast)/i.test(codigo(s))],
      ['Resposta tratada como unknown', 'E uma função que confere o tipo de verdade (x is T)', (s) => /\bunknown\b/.test(codigo(s)) && /\)\s*:\s*\w+\s+is\s+[A-Z]\w*/.test(codigo(s))],
      ['Teste de contrato', 'toMatchObject com expect.any(Number)', (s) => /toMatchObject/.test(codigo(s)) && /expect\.any\(\s*Number\s*\)/.test(codigo(s))],
    ] },
    { mod: 2, ep: 'EP22', titulo: 'A rede na sua mão', itens: [
      ['Mock que mexe na resposta real', 'route.fetch() e fulfill com o JSON alterado', (s) => /route\.fetch\(/.test(codigo(s)) && /fulfill\(/.test(codigo(s))],
      ['Dia de tempestade e neve', 'Códigos de tempestade (95 a 99) e de neve no mock', (s) => /weather_code/.test(codigo(s)) && /\b9[5-9]\b/.test(codigo(s)) && /\b(7[1-7]|8[56])\b/.test(codigo(s))],
      ['Dia gravado com routeFromHAR', 'Um arquivo .har no repositório', (s) => /routeFromHAR/.test(codigo(s)) && s.paths.some((p) => /\.har$/.test(p))],
    ] },
    { mod: 3, ep: 'EP27', titulo: 'O relógio na sua mão', itens: [
      ['Relógio controlado com page.clock', 'setFixedTime ou install', (s) => /clock\.(setFixedTime|install|setSystemTime)\(/.test(codigo(s))],
      ['Instante com o fuso escrito', 'Z ou -03:00 no horário passado pro page.clock', instanteComFuso],
    ] },
    { mod: 4, ep: 'EP34', titulo: 'Ver e usar', itens: [
      ['Foto estável', 'toHaveScreenshot com o relógio fixo ou o dia gravado no mesmo arquivo', (s) => Object.entries(s.arquivos).some(([p, t]) => /\.(ts|js|mjs)$/.test(p) && /toHaveScreenshot\(/.test(t) && /(clock\.(setFixedTime|install|pauseAt)|diaGravado|routeFromHAR)/.test(t))],
      ['Fotos de referência no repositório', 'Os .png da pasta -snapshots', (s) => s.paths.some((p) => /-snapshots\/.+\.png$/.test(p))],
      ['Acessibilidade com axe', '@axe-core/playwright no projeto', (s) => /@axe-core\/playwright/.test(texto(s, /(^|\/)package\.json$/) + codigo(s))],
      ['Teclado e movimento reduzido', 'keyboard.press e emulateMedia', (s) => /keyboard\.press\(/.test(codigo(s)) && /reducedMotion/.test(codigo(s))],
    ] },
    { mod: 5, ep: 'EP42', titulo: 'A IA também mente', itens: [
      ['Caderno carregado com segurança', 'O caderno do FlowBot no repositório e um x is que confere o formato', (s) => s.paths.some((p) => /flowbot\/caderno-[\w-]+\.json$/.test(p)) && /\)\s*:\s*x is \w+/.test(codigo(s))],
      ['Função que confere os fatos', 'fatosConferem usada num teste', (s) => /fatosConferem\(/.test(codigo(s))],
      ['Regra de recusa', 'recusaCerta rodando nos casos fora do assunto', (s) => /recusaCerta\(/.test(codigo(s))],
      ['Regra pra liberar no código', 'Uma constante com o mínimo de 90% e zero erro crítico', (s) => /REGRA_PRA_LIBERAR/.test(codigo(s)) && /0\.9\b/.test(codigo(s))],
      ['Login salvo, senha fora do código', 'storageState no config e a senha em process.env', (s) => /storageState/.test(cfg(s)) && /dependencies/.test(cfg(s)) && /process\.env\.\w+/.test(codigo(s))],
      ['Dado de teste criado pela API e apagado', 'Uma fixture que cria com request e apaga no fim', (s) => /\.post\(/.test(codigo(s)) && /\.delete\(/.test(codigo(s)) && /\[teste\]/.test(codigo(s))],
    ] },
    { mod: 6, ep: 'EP48', titulo: 'O robô das 7h', itens: [
      // qualquer minuto da hora 10 em UTC vale: o curso usa o 17 pra fugir do começo da hora, quando o GitHub mais atrasa o agendamento
      ['Agendado pras 7h de Brasília', "cron: '17 10 * * *' (o cron do GitHub é em UTC)", (s) => /cron:\s*['"][0-5]?\d 10 \* \* \*['"]/.test(workflows(s))],
      ['Botão de rodar agora', 'workflow_dispatch no workflow', (s) => /workflow_dispatch/.test(workflows(s))],
      ['Testes divididos em máquinas', '--shard e merge-reports', (s) => /--shard/.test(workflows(s)) && /merge-reports/.test(workflows(s))],
      ['Teste instável conta como falha', 'failOnFlakyTests no config', (s) => /failOnFlakyTests\s*:/.test(cfg(s))],
      // vale verde ou vermelha: um robô vermelho rodou e fez o trabalho dele (um fato errado do FlowBot ao vivo não tira a missão do aluno)
      ['Rodou agendado nas últimas 48 horas', 'Uma execução agendada que terminou, verde ou vermelha', (s) => s.runs.some((r) => r.event === 'schedule' && ['success', 'failure'].includes(r.conclusion) && horas(r.created_at) <= 48)],
    ] },
    { mod: 7, ep: 'EP54', titulo: 'Seu agente de testes', itens: [
      // vale qualquer --loop: .github/agents, .claude/agents, .codex/agents ou .opencode/prompts
      ['Os agentes do Playwright no projeto', 'npx playwright init-agents, com a ferramenta que você usa', (s) => s.paths.some((p) => /playwright[-_]test[-_]planner/.test(p))],
      ['As regras da casa num arquivo', 'AGENTS.md, CLAUDE.md ou .github/copilot-instructions.md', (s) => s.paths.some((p) => /^(AGENTS|CLAUDE)\.md$|^\.github\/copilot-instructions\.md$/.test(p))],
      ['O plano dos cartões do topo', 'Um plano em specs/, revisado contra o card', (s) => s.paths.some((p) => /(^|\/)specs\/.+\.md$/.test(p) && !/README\.md$/i.test(p) && !/^ia\//.test(p))],
      ['Teste dos cartões do topo', 'Confere o resumo-quente com o clima trocado por você', (s) => /resumo-quente/.test(codigo(s)) && /maisQuente|resumo-quente/.test(texto(s, /\.(spec|test)\.(ts|js|mjs)$/))],
      ['O link da previsão com test.fail', 'Recarrega, ou abre o endereço numa página nova, e cita o card', (s) => /test\.fail\([\s\S]{0,300}(link|endere[cç]o)/i.test(codigo(s)) && /\.reload\(|\.newPage\(/.test(codigo(s))],
      ['Um PR com a prova', 'Um PR aceito que conta que o teste ficou vermelho com ?cartoes=bug', (s) => (s.prs || []).some((p) => /cartoes=bug/.test(p.texto + p.titulo))],
    ] },
    { mod: 8, ep: 'EP56', titulo: 'Desafio final', itens: [
      ['Card do bug de sexta', 'Reportado aqui nesta página', () => !!reports().sexta],
      ['Teste que pega o bug de sexta', 'Um teste que abre ?versao=sexta e confere Dubai', (s) => /dubai/i.test(codigo(s)) && /versao=sexta/.test(codigo(s) + workflows(s))],
    ] },
  ];
  // situação do robô (EP48): quem vigia o vigia. O GitHub atrasa o agendamento em horas, então: atrasado depois de 26h, alarme depois de 48h
  function robo(s) {
    const ag = s.runs.filter((r) => r.event === 'schedule').sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const corDe = (r) => (r.status !== 'completed' ? 'rodando' : r.conclusion === 'success' ? 'verde' : 'vermelho');
    const hist = ag.slice(0, 7).reverse().map((r) => ({ cor: corDe(r), quando: r.created_at, url: r.html_url }));
    if (!ag.length) return { cor: '', titulo: 'O robô ainda não rodou agendado', tx: 'Quando o workflow com schedule rodar pela primeira vez, ele aparece aqui.', hist };
    const u = ag[0], h = horas(u.created_at), quando = brasilia(u.created_at, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), base = { hist, url: u.html_url };
    if (h > 48) return { ...base, cor: 'vermelho', titulo: `Alarme: o robô não roda há ${Math.floor(h)} horas`, tx: `A última execução agendada foi em ${quando}. O GitHub às vezes atrasa o agendamento, mas dois dias sem rodar é problema. Num repositório público, ele desliga o agendamento depois de 60 dias sem atividade. Confere a aba Actions.` };
    if (corDe(u) === 'rodando') return { ...base, cor: 'rodando', titulo: `O robô está rodando agora (começou ${quando})`, tx: 'Confere de novo quando ele terminar.' };
    const ficou = u.conclusion === 'success' ? 'verde' : 'vermelho';
    if (h > 26) return { ...base, cor: 'ambar', titulo: `O robô está atrasado: rodou há ${Math.floor(h)} horas`, tx: `Foi em ${quando} e ficou ${ficou}. O GitHub às vezes atrasa o agendamento em horas. O alarme dispara se passar de 48 horas.` };
    return { ...base, cor: ficou, titulo: `O robô rodou em ${quando} e ficou ${ficou}`, tx: ficou === 'verde' ? 'Tudo certo nas filiais.' : 'Abre a issue que o workflow criou e o relatório publicado.' };
  }

  // números do cartão de conclusão (EP57): só contagens, nada do código do aluno
  function resumo(s) {
    // test('…') do Playwright e, pra quem usa Gherkin, os cenários dos .feature
    const testes = (codigo(s).match(/\btest(?:\.only)?\s*\(\s*['"`]/g) || []).length
      + (texto(s, /\.feature$/).match(/^[ \t]*(Scenario|Scenario Outline|Cenário|Cenario|Esquema do Cenário|Esquema do Cenario|Exemplo)\s*:/gim) || []).length;
    let cron = '', cronArq = '';
    for (const [p, t] of Object.entries(s.arquivos)) {
      if (!/^\.github\/workflows\//.test(p) || !/\bschedule\s*:/.test(t)) continue;
      const m = /cron\s*:\s*["']([^"']+)["']/.exec(t); if (m) { cron = m[1].trim(); cronArq = p; break; }
    }
    return { testes, agendadas: s.runsTotal || 0, cron, cronArq, hist: robo(s).hist, repo: s.repo, em: new Date().toISOString() };
  }
  // "0 10 * * *" -> "7h em Brasília" (o GitHub agenda em UTC; Brasília é UTC-3)
  function cronBrasilia(cron) {
    const f = String(cron || '').trim().split(/\s+/);
    if (f.length !== 5 || !/^\d+$/.test(f[0]) || !/^\d+$/.test(f[1])) return '';
    const h = (+f[1] + 21) % 24, m = +f[0];
    const dias = f[4] === '*' ? '' : f[4] === '1-5' ? ', dias úteis' : '';
    return `${h}h${m ? String(m).padStart(2, '0') : ''} em Brasília${dias}`;
  }
  // missões concluídas (o painel guarda o resultado de cada item em n2:ok)
  function progresso() {
    const ok = LS.get('n2:ok', {}), itens = MISSOES.flatMap((m) => m.itens.map((_, i) => `${m.ep}-${i}`));
    return { feitas: itens.filter((k) => ok[k]).length, total: itens.length };
  }

  // ---------- caça aos bugs (temporada 1) ----------
  const CACA = {
    aberta: false || new URLSearchParams(location.search).has('temporada'),
    temporada: 1,
    repoMural: 'tsvini/flowdesk',
    prefixo: '[Caça N2]',
    bugs: [{ n: 1, t: 'cTdrMg==', r: ['KGNlbHVsYXJ8bW9iaWxlfGlwaG9uZXxhbmRyb2lkfHRlbGEgcGVxdWVuYXx2aWV3cG9ydHxzbWFydHBob25lKQ==', 'c3lkbmV5', 'KGNsaShjfHEpfHRvcXVlfHRvY2FyfGFicmV8YWJyaXIp'] },
      { n: 2, t: 'bTN4OA==', r: ['KG5vdmEgeW9ya3xcYm55XGIp', 'KGhvcmF8aG9yw6FyaW98ZnVzbyk=', 'KHZlcsOjb3xkc3R8anVsaG98anVuaG98YWdvc3RvfG1hcsOnb3xvdXR1YnJvfDEgP2h8dW1hIGhvcmF8YWRpYW50YWR8YXRyYXNhZCk='] },
      { n: 3, t: 'cjV0MQ==', r: ['KFxiOFs1Nl1cYnxwYW5jYWRhKQ==', 'bmV2ZQ==', 'Y2h1dmE='] }],
  };
  const cacaEstado = () => LS.get('n2:caca', {});
  function confereAchado(n, r) {
    const b = CACA.bugs.find((x) => x.n === n), tudo = `${r.titulo} ${r.passos} ${r.esperado} ${r.obtido}`;
    if (!r.titulo.trim() || !r.esperado.trim() || !r.obtido.trim() || r.passos.trim().length < 15) return { erro: 'Preenche título, passos, esperado e obtido.' };
    if (!b.r.every((x) => new RegExp(b64(x), 'i').test(tudo))) return { erro: `Isso não bate com o bug #${n}. Confere se é esse mesmo e descreve onde e como ele aparece.` };
    return { token: b64(b.t) };
  }
  const urlBug = () => `${LAB}${CACA_LAB_ABERTA() ? '' : '?temporada'}`;
  const urlCorrigido = (token) => `${LAB}?${CACA_LAB_ABERTA() ? '' : 'temporada&'}corrigido=${token}`;
  const CACA_LAB_ABERTA = () => false; // espelha o CACA_N2_ABERTA do index.html: troque os dois juntos ao abrir a temporada
  // prova: um workflow do aluno que roda o mesmo teste vermelho na versão com bug e verde na corrigida (regras em caca-prova.js)
  async function confereProva(repo, n, token) {
    const s = await lerRepo(repo); if (s.erro) return s;
    const P = globalThis.CacaProva;
    const wfs = Object.entries(s.arquivos).filter(([p, t]) => /^\.github\/workflows\//.test(p) && /corrigido=/.test(t));
    if (!wfs.length) return { erro: `Não achei no ${s.repo} um workflow que rode o teste na versão corrigida (corrigido=${token}).` };
    let erro = '';
    try {
      for (const [path, yml] of wfs) {
        const w = P.confereWorkflow(yml, n); if (!w.ok) { erro = w.erro; continue; }
        const rel = w.spec.replace(/^\.\//, ''), specPath = s.paths.find((p) => p === rel || p.endsWith('/' + rel));
        const t = P.confereSpec(specPath ? (s.arquivos[specPath] || (await s.raw(specPath))) : '');
        if (!t.ok) return { erro: t.erro };
        const runs = ((await s.api(`/actions/workflows/${encodeURIComponent(path.split('/').pop())}/runs?per_page=10`)) || {}).workflow_runs || [];
        const fim = runs.find((r) => r.status === 'completed');
        if (!fim) return { erro: 'O workflow ainda não rodou até o fim no GitHub. Roda ele pela aba Actions e confere de novo.' };
        if (fim.conclusion !== 'success') return { erro: 'A última execução desse workflow ficou vermelha. Abre ela no Actions pra ver qual passo falhou.' };
        return { ok: true, repo: s.repo, run: fim.html_url, quando: fim.run_started_at || fim.created_at, path };
      }
    } catch (e) { return { erro: e.message === 'limite' ? 'O GitHub limita as consultas sem login a 60 por hora. Espera um pouco e tenta de novo.' : 'Não deu pra falar com o GitHub agora. Tenta de novo daqui a pouco.' }; }
    return { erro };
  }
  function linkIssue(nome, n, prova) {
    const titulo = `${CACA.prefixo} Bug ${n} · ${nome}`; // sem "#": no GitHub, "#2" vira link e menciona a issue 2
    const corpo = `Bug ${n} da caça aos bugs do Playwright Nível 2 (temporada ${CACA.temporada}).\n\nNome no cartão: ${nome}\nRepositório: ${prova.repo}\nExecução verde: ${prova.run}\nWorkflow: ${prova.path}\n\nNão coloque aqui como achou o bug: o mural é público.`;
    return `https://github.com/${CACA.repoMural}/issues/new?title=${encodeURIComponent(titulo)}&body=${encodeURIComponent(corpo)}`;
  }
  // mural: o robô do FlowDesk confere as issues de hora em hora e publica lab/mural.json (.github/workflows/mural-caca.yml)
  async function mural() {
    let pub = null;
    // primeiro a cópia do próprio site (o Pages publica de novo a cada mudança); o raw do GitHub fica de reserva, porque o cache dele demora a soltar
    for (const u of [`mural.json?t=${Math.floor(Date.now() / 6e4)}`, `https://raw.githubusercontent.com/${CACA.repoMural}/main/lab/mural.json`]) {
      try { const r = await fetch(u, { cache: 'no-store' }); if (r.ok) { pub = await r.json(); break; } } catch (e) { /* tenta o próximo */ }
    }
    if (!pub) throw new Error('erro');
    const todas = pub.itens || [], itens = todas.filter((x) => x.status !== 'repetida');
    // issues que o robô ainda não conferiu: uma consulta só; se o GitHub limitar, elas só não aparecem
    try {
      const q = encodeURIComponent(`repo:${CACA.repoMural} is:issue in:title "${CACA.prefixo}"`);
      const r = await fetch(`https://api.github.com/search/issues?q=${q}&sort=created&order=asc&per_page=100`, { headers: { Accept: 'application/vnd.github+json' } });
      if (r.ok) {
        const ja = new Set(todas.map((x) => x.issueN));
        for (const i of (await r.json()).items || []) {
          if (ja.has(i.number)) continue;
          const d = globalThis.CacaProva.leIssue(i.title, i.body); if (!d.n) continue;
          itens.push({ issueN: i.number, issue: i.html_url, usuario: i.user.login, n: d.n, nome: d.nome || i.user.login, repo: d.repo, status: 'aguardando', aberta: i.created_at });
        }
      }
    } catch (e) { /* sem as pendentes */ }
    return { itens, atualizadoEm: pub.atualizadoEm || null };
  }

  return { resumo, cronBrasilia, progresso, LAB, $, esc, LS, perfil, b64, brasilia, topo, lerRepo, REPORTS, reports, confereReport, urlsCorrigidas, MISSOES, robo, CACA, cacaEstado, confereAchado, urlBug, urlCorrigido, confereProva, linkIssue, mural };
})();
