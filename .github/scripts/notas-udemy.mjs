// Busca a nota, o número de avaliações e de alunos dos cursos na Udemy e grava vida-de-qa/notas.json.
// A landing só lê esse arquivo: quem visita não consulta a Udemy.
// Se a Udemy não responder, o curso fica com os últimos números que deram certo.
import { readFile, writeFile } from 'node:fs/promises';

const ARQ = 'vida-de-qa/notas.json';
const CURSOS = {
  'vida-de-qa': 'vida-de-qa',
  'cypress': 'cypress-para-leigos-testes-automatizados-do-zero',
  'playwright': 'playwright-para-leigos-testes-automatizados-do-zero',
};
const CAB = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
};
const num = (v) => (v === undefined || v === null || v === '' || Number.isNaN(+v) ? null : +v);

// 1) API pública do curso (pelo slug ou pelo id)
async function pelaApi(chave) {
  const campos = 'title,rating,avg_rating,num_reviews,num_subscribers,image_480x270';
  const r = await fetch(`https://www.udemy.com/api-2.0/courses/${chave}/?fields[course]=${campos}`, { headers: { ...CAB, Accept: 'application/json, text/plain, */*' } });
  if (!r.ok) throw new Error(`api ${r.status}`);
  const j = await r.json();
  const nota = num(j.rating ?? j.avg_rating);
  if (nota === null) throw new Error('api sem nota');
  return { nota, avaliacoes: num(j.num_reviews), alunos: num(j.num_subscribers), imagem: j.image_480x270 || null, fonte: 'api' };
}

// 2) Página do curso: os dados estruturados (JSON-LD) e o id do curso
async function pelaPagina(slug) {
  const r = await fetch(`https://www.udemy.com/course/${slug}/`, { headers: { ...CAB, Accept: 'text/html,application/xhtml+xml' } });
  if (!r.ok) throw new Error(`pagina ${r.status}`);
  const h = await r.text();
  const id = (h.match(/data-clp-course-id="(\d+)"/) || h.match(/"course_id"\s*:\s*(\d+)/) || [])[1];
  if (id) { try { return { ...(await pelaApi(id)), id: +id }; } catch (_) { /* segue pro JSON-LD */ } }
  const ag = h.match(/"aggregateRating"\s*:\s*\{([^}]*)\}/);
  if (ag) {
    const nota = num((ag[1].match(/"ratingValue"\s*:\s*"?([\d.]+)/) || [])[1]);
    const avaliacoes = num((ag[1].match(/"ratingCount"\s*:\s*"?(\d+)/) || [])[1]);
    const alunos = num(((h.match(/([\d.,]+)\s*(?:students|alunos|estudantes)/i) || [])[1] || '').replace(/[.,]/g, ''));
    if (nota !== null) return { nota, avaliacoes, alunos, fonte: 'pagina' };
  }
  throw new Error('pagina sem nota');
}

let atual = { cursos: {} };
try { atual = JSON.parse(await readFile(ARQ, 'utf8')); } catch (_) { /* primeira vez */ }
atual.cursos = atual.cursos || {};

const agora = new Date().toISOString();
let mudou = false;
for (const [k, slug] of Object.entries(CURSOS)) {
  const antes = atual.cursos[k] || {};
  let novo = null; const erros = [];
  for (const tenta of [() => pelaApi(slug), () => pelaPagina(slug)]) {
    try { novo = await tenta(); break; } catch (e) { erros.push(e.message); }
  }
  if (novo) {
    const c = { slug, nota: Math.round(novo.nota * 10) / 10, avaliacoes: novo.avaliacoes ?? antes.avaliacoes ?? null, alunos: novo.alunos ?? antes.alunos ?? null, imagem: novo.imagem ?? antes.imagem ?? null, fonte: novo.fonte, conferido: agora };
    const igual = c.nota === antes.nota && c.avaliacoes === antes.avaliacoes && c.alunos === antes.alunos && c.imagem === antes.imagem && !antes.erro;
    atual.cursos[k] = igual ? { ...antes, conferido: antes.conferido } : c;
    if (!igual) mudou = true;
    console.log(`${k}: ${c.nota} (${c.avaliacoes} avaliações, ${c.alunos} alunos) via ${c.fonte}`);
  } else {
    console.log(`${k}: não deu (${erros.join(' / ')}). Fica o último número bom.`);
    const erro = erros.join(' / ');
    if (antes.erro !== erro) { atual.cursos[k] = { ...antes, slug, erro }; mudou = true; }
  }
}
if (mudou) { atual.atualizado = agora; await writeFile(ARQ, JSON.stringify(atual, null, 2) + '\n'); }
else console.log('Nada mudou.');
