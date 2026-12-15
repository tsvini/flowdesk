// Confere as issues da caça aos bugs do Playwright Nível 2 e publica lab/mural.json.
// Roda no workflow .github/workflows/mural-caca.yml. As páginas do /lab só leem o arquivo pronto.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { confereWorkflow, confereSpec, leIssue } = require(path.join(RAIZ, 'lab/caca-prova.js'));
const PREFIXO = '[Caça N2]';

export async function atualizaMural({ repoMural, token, fetchFn = fetch, anterior = { itens: [] }, agora = new Date(), max = 30, pausa = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  const cab = { Accept: 'application/vnd.github+json', 'User-Agent': 'flowdesk-mural-caca', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  // O GitHub às vezes fica fora do ar por alguns segundos (503, 502, 429 ou a conexão cai): tenta de novo antes de desistir.
  const busca = async (url, opcoes) => {
    for (let tentativa = 1; ; tentativa++) {
      try {
        const r = await fetchFn(url, opcoes);
        if ((r.status >= 500 || r.status === 429) && tentativa < 4) { await pausa(tentativa * 5000); continue; }
        return r;
      } catch (e) {
        if (tentativa >= 4) throw e;
        await pausa(tentativa * 5000);
      }
    }
  };
  const gh = async (p) => {
    const r = await busca(`https://api.github.com${p}`, { headers: cab });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`GitHub respondeu ${r.status} em ${p}`);
    return r.json();
  };
  const raw = async (repo, ref, p) => {
    const r = await busca(`https://raw.githubusercontent.com/${repo}/${ref}/${p.split('/').map(encodeURIComponent).join('/')}`);
    return r.ok ? r.text() : '';
  };

  const issues = [];
  for (let pg = 1; pg <= 10; pg++) {
    const lote = (await gh(`/repos/${repoMural}/issues?state=all&per_page=100&page=${pg}&sort=created&direction=asc`)) || [];
    issues.push(...lote);
    if (lote.length < 100) break;
  }
  const daCaca = issues.filter((i) => !i.pull_request && String(i.title || '').startsWith(PREFIXO));

  async function confere(i, d) {
    const nao = (motivo) => ({ status: 'nao-confere', motivo });
    if (!d.n) return nao('O título precisa ter "Bug 1", "Bug 2" ou "Bug 3".');
    if (!d.repo) return nao('Faltou a linha "Repositório: usuario/repositorio".');
    if (d.repo.split('/')[0].toLowerCase() !== String(i.user.login).toLowerCase()) return nao('O repositório precisa ser de quem abriu a issue.');
    if (!d.runId || d.runRepo.toLowerCase() !== d.repo.toLowerCase()) return nao('Faltou o link da execução verde, do mesmo repositório.');
    const run = await gh(`/repos/${d.repo}/actions/runs/${d.runId}`);
    if (!run) return nao('Não achei essa execução no GitHub.');
    if (String(run.repository?.full_name || '').toLowerCase() !== d.repo.toLowerCase()) return nao('A execução não é desse repositório.');
    if (run.status !== 'completed' || run.conclusion !== 'success') return nao('A execução não terminou verde.');
    if (!/^\.github\/workflows\/[^/]+\.ya?ml$/.test(run.path || '')) return nao('A execução não veio de um workflow do repositório.');
    const w = confereWorkflow(await raw(d.repo, run.head_sha, run.path), d.n);
    if (!w.ok) return nao(w.erro);
    // o teste, do jeito que estava na execução (pode estar numa subpasta do repositório)
    const rel = w.spec.replace(/^\.\//, '');
    let spec = await raw(d.repo, run.head_sha, rel);
    if (!spec) {
      const arvore = await gh(`/repos/${d.repo}/git/trees/${run.head_sha}?recursive=1`);
      const achado = ((arvore && arvore.tree) || []).find((x) => x.type === 'blob' && x.path.endsWith('/' + rel));
      if (achado) spec = await raw(d.repo, run.head_sha, achado.path);
    }
    const s = confereSpec(spec);
    if (!s.ok) return nao(s.erro);
    return { status: 'conferida', quando: run.run_started_at || run.created_at, run: run.html_url, workflow: run.path };
  }

  const antes = new Map((anterior.itens || []).map((x) => [x.issueN, x]));
  const itens = [];
  let feitas = 0;
  for (const i of daCaca) {
    const d = leIssue(i.title, i.body);
    const base = { issueN: i.number, issue: i.html_url, usuario: i.user.login, n: d.n, nome: d.nome || i.user.login, repo: d.repo, aberta: i.created_at };
    const velho = antes.get(i.number);
    if ((i.labels || []).some((l) => (l.name || l) === 'invalida')) { itens.push({ ...base, status: 'invalida', motivo: 'Invalidada pelo FlowDesk.' }); continue; }
    // já conferida e sem edição desde então: fica como está
    if (velho && velho.conferidoEm && velho.status !== 'invalida' && new Date(i.updated_at) <= new Date(velho.conferidoEm)) { itens.push(velho.status === 'repetida' ? { ...velho, status: velho.statusOriginal, motivo: velho.motivoOriginal } : velho); continue; }
    if (feitas >= max) { if (velho) itens.push(velho); continue; } // o resto fica pra próxima rodada
    feitas++;
    try { itens.push({ ...base, ...(await confere(i, d)), conferidoEm: agora.toISOString() }); }
    catch (e) { console.log(`Issue #${i.number}: ${e.message} (fica pra próxima rodada)`); if (velho) itens.push(velho); }
  }

  // uma entrada por pessoa e bug: vale a primeira prova conferida; as outras ficam como "repetida" (a página não mostra)
  const vistos = new Set(), finais = [];
  const ordem = (x) => (x.status === 'conferida' ? new Date(x.quando).getTime() : Infinity);
  for (const x of [...itens].sort((a, b) => ordem(a) - ordem(b) || a.issueN - b.issueN)) {
    const k = `${String(x.usuario).toLowerCase()}#${x.n}`;
    if (vistos.has(k)) { finais.push({ ...x, status: 'repetida', statusOriginal: x.status, motivoOriginal: x.motivo, motivo: 'Essa pessoa já tem uma entrada pra esse bug.' }); continue; }
    vistos.add(k); finais.push(x);
  }
  finais.sort((a, b) => a.n - b.n || ordem(a) - ordem(b) || a.issueN - b.issueN);
  return { temporada: 1, itens: finais };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arq = path.join(RAIZ, 'lab/mural.json');
  const anterior = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, 'utf8')) : { itens: [] };
  const novo = await atualizaMural({ repoMural: process.env.REPO || 'tsvini/flowdesk', token: process.env.GITHUB_TOKEN, anterior });
  const semData = (m) => JSON.stringify({ temporada: m.temporada, itens: m.itens });
  const ok = novo.itens.filter((x) => x.status === 'conferida').length;
  if (semData(novo) === semData(anterior)) console.log(`Mural sem mudança (${ok} provas conferidas).`);
  else {
    fs.writeFileSync(arq, JSON.stringify({ ...novo, atualizadoEm: new Date().toISOString() }, null, 2) + '\n');
    console.log(`Mural atualizado: ${novo.itens.length} issues, ${ok} provas conferidas.`);
  }
}
