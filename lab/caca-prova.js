// Caça aos bugs do Playwright Nível 2: regras da prova.
// O mesmo arquivo roda no navegador (caca.html) e no workflow que confere o mural (.github/scripts/mural-caca.mjs).
(function (raiz) {
  const HASH = [9887252, 9764653, 9915399]; // códigos dos bugs #1, #2 e #3 (mesmo hash do index.html)
  const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const LAB_RE = /tsvini\.github\.io\/flowdesk\/lab\/?[^\s"'`]*/g;

  // O workflow: roda o MESMO teste duas vezes, esperando vermelho na versão com bug ("! npx playwright test")
  // e verde na versão corrigida (corrigido=<código do bug>).
  function confereWorkflow(yml, n) {
    yml = String(yml || '');
    const tokens = [...yml.matchAll(/corrigido=([\w,-]+)/g)].flatMap((m) => m[1].split(','));
    if (!tokens.some((t) => hash(t) === HASH[n - 1])) return { erro: `O workflow não roda o teste na versão corrigida do bug #${n} (o endereço com o código que a caça liberou).` };
    const enderecos = [...yml.matchAll(LAB_RE)].map((m) => m[0]);
    if (!enderecos.some((u) => !/corrigido=/.test(u))) return { erro: 'O workflow também precisa rodar o teste na versão com bug (o endereço sem "corrigido").' };
    const passos = [...yml.matchAll(/(!\s*)?npx\s+playwright\s+test\b([^\n"'`|]*)/g)].map((m) => ({ neg: !!m[1], args: m[2].trim().replace(/\s+/g, ' ') }));
    const neg = passos.filter((p) => p.neg), pos = passos.filter((p) => !p.neg);
    if (!neg.length) return { erro: 'Falta o passo que espera vermelho na versão com bug: "! npx playwright test …".' };
    const par = neg.find((a) => pos.some((b) => b.args === a.args));
    if (!par) return { erro: 'Os dois passos precisam rodar o mesmo teste: o "!" na versão com bug e o normal na corrigida.' };
    const spec = par.args.split(' ').find((a) => /\.(spec|test)\.(ts|js|mjs)$/.test(a));
    if (!spec) return { erro: 'Aponte o arquivo do teste nos dois passos (por exemplo, caca/bug-2.spec.ts).' };
    return { ok: true, spec };
  }

  // O teste: abre o endereço que o workflow passa e confere a tela. Não pode decidir pelo endereço.
  function confereSpec(src) {
    src = String(src || '');
    if (!src.trim()) return { erro: 'Não achei o arquivo do teste no repositório.' };
    if (!/goto\(\s*process\.env\.BASE_URL/.test(src)) return { erro: 'O teste precisa abrir o endereço que o workflow passa: await page.goto(process.env.BASE_URL!).' };
    if (!/expect\s*\(/.test(src) || !/(getBy\w+|locator)\s*\(/.test(src)) return { erro: 'O teste precisa conferir alguma coisa na tela, com expect e um localizador.' };
    if (/corrigido/i.test(src) || /expect\s*\([^)]*(process\.env|BASE_URL|page\.url)/.test(src) || /\bif\s*\([^)]*(BASE_URL|process\.env|page\.url)/.test(src) || /test\.(fail|fixme|skip)\b/.test(src))
      return { erro: 'O teste não pode decidir pelo endereço nem ser marcado pra falhar ou pular: ele tem que pegar o bug olhando a tela.' };
    return { ok: true };
  }

  // Lê a issue do mural (o texto que a página da caça monta)
  function leIssue(titulo, corpo) {
    const n = +((/Bug #?([1-3])\b/.exec(titulo || '') || [])[1] || 0); // "Bug 2" (e o formato antigo, "Bug #2")
    const nome = ((/Nome no cartão:\s*(.+)/.exec(corpo || '') || [])[1] || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
    const repo = (/Repositório:\s*([\w.-]+\/[\w.-]+)/.exec(corpo || '') || [])[1] || '';
    const run = /github\.com\/([\w.-]+\/[\w.-]+)\/actions\/runs\/(\d+)/.exec(corpo || '');
    return { n, nome, repo, runRepo: run ? run[1] : '', runId: run ? run[2] : '' };
  }

  const api = { HASH, hash, confereWorkflow, confereSpec, leIssue };
  if (typeof module === 'object' && module.exports) module.exports = api; else raiz.CacaProva = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
