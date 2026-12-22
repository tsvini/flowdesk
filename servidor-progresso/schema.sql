-- Progresso dos alunos do FlowDesk (Vida de QA). Cada aluno é um código de progresso, guardado só como hash.
CREATE TABLE IF NOT EXISTS progresso (
  chave TEXT PRIMARY KEY,          -- SHA-256 do código (o código mesmo nunca fica salvo)
  dados TEXT NOT NULL,             -- JSON: conta (nome, e-mail de mentira), dados do FlowDesk e bestiário
  tamanho INTEGER NOT NULL,
  criado INTEGER NOT NULL,
  atualizado INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS limite (
  quem TEXT NOT NULL,              -- hash do IP + dia
  vezes INTEGER NOT NULL,
  PRIMARY KEY (quem)
);
-- Contas de aluno (e-mail e senha). O e-mail fica só como hash, e a senha chega já derivada no navegador (PBKDF2) e ganha sal aqui.
CREATE TABLE IF NOT EXISTS contas (
  email_h TEXT PRIMARY KEY,        -- SHA-256 do e-mail em minúsculas
  sal TEXT NOT NULL,
  senha_h TEXT NOT NULL,           -- SHA-256(sal + chave derivada no navegador)
  criado INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessoes (
  token_h TEXT PRIMARY KEY,        -- SHA-256 do token da sessão (o token mesmo fica só no navegador do aluno)
  email_h TEXT NOT NULL,
  criado INTEGER NOT NULL
);
-- Lendários do mês: pistas que o aluno usou (cada raro vale uma) e as capturas. O primeiro de cada lendário ganha um código.
CREATE TABLE IF NOT EXISTS lend_pista (
  email_h TEXT NOT NULL,
  mes TEXT NOT NULL,               -- os lendários de qual mês (ex.: 2026-12)
  l TEXT NOT NULL,                 -- qual lendário
  n INTEGER NOT NULL,              -- quantas charadas ele já abriu nesse lendário (até 3)
  PRIMARY KEY (email_h, mes, l)
);
CREATE TABLE IF NOT EXISTS lend_cap (
  mes TEXT NOT NULL,
  l TEXT NOT NULL,
  email_h TEXT NOT NULL,
  nome TEXT NOT NULL,              -- o nome que aparece no hall
  quando INTEGER NOT NULL,
  ordem INTEGER NOT NULL,          -- 1 = pegou primeiro
  codigo TEXT,                     -- só do primeiro: o código do prêmio
  PRIMARY KEY (mes, l, email_h)
);
-- O mítico: quando o aluno liberou (todos os comuns e raros) e quando pegou. Hall dos míticos pra sempre, na ordem de captura.
CREATE TABLE IF NOT EXISTS mit (
  email_h TEXT PRIMARY KEY,
  liberado INTEGER NOT NULL,       -- quando liberou (os versos contam daqui: 1 na hora, mais 1 a cada 7 dias)
  quando INTEGER,                  -- quando pegou (vazio = ainda caçando)
  ordem INTEGER,                   -- nº no hall dos míticos
  nome TEXT                        -- o nome que aparece no hall
);

-- foto do caçador no hall dos míticos (192px, webp/jpeg em base64)
CREATE TABLE IF NOT EXISTS mit_foto (email_h TEXT PRIMARY KEY, img TEXT NOT NULL, quando INTEGER NOT NULL);

-- erros que os alunos encontraram no site (sem dado pessoal); erros iguais viram uma linha com a contagem
CREATE TABLE IF NOT EXISTS erros (h TEXT PRIMARY KEY, msg TEXT, fonte TEXT, linha INTEGER, pg TEXT, v TEXT, nav TEXT, n INTEGER NOT NULL, primeiro INTEGER NOT NULL, ultimo INTEGER NOT NULL);

-- Quem voltou em cada mês: 1 lendário de um mês anterior que ninguém pegou (escolhido no primeiro pedido do mês e guardado)
CREATE TABLE IF NOT EXISTS lend_mes (mes TEXT PRIMARY KEY, volta TEXT NOT NULL DEFAULT '', quando INTEGER NOT NULL);

-- Sala de Prova do CTFL: as provas sorteadas (com o gabarito, que nunca vai pra página antes do fim), quem ativou o cartão e a prova grátis do dia
CREATE TABLE IF NOT EXISTS ctfl_provas (id TEXT PRIMARY KEY, dados TEXT NOT NULL, criado INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ctfl_acesso (email_h TEXT PRIMARY KEY, codigo TEXT NOT NULL, quando INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ctfl_gratis (quem TEXT PRIMARY KEY, quando INTEGER NOT NULL);
-- as questões que cada pessoa já viu (só os ids, da mais antiga pra mais recente), pra próxima prova sortear primeiro as novas
CREATE TABLE IF NOT EXISTS ctfl_vistas (dono TEXT PRIMARY KEY, ids TEXT NOT NULL, quando INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ctfl_premio (email_h TEXT PRIMARY KEY, premio TEXT NOT NULL, prova TEXT, quando INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ctfl_hall (email_h TEXT PRIMARY KEY, nome TEXT NOT NULL, quando INTEGER NOT NULL);
-- a coleção de artes da roleta: cada giro gasta uma chave da prova (prova#1, prova#2), a arte sorteada vai pra coleção da conta
CREATE TABLE IF NOT EXISTS ctfl_giro (chave TEXT PRIMARY KEY, quando INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ctfl_colecao (id INTEGER PRIMARY KEY AUTOINCREMENT, email_h TEXT NOT NULL, arte INTEGER NOT NULL, prova TEXT, quando INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ctfl_colecao_quem ON ctfl_colecao (email_h, quando);
-- quem achou a lendária (um curso grátis por pessoa)
CREATE TABLE IF NOT EXISTS ctfl_lendaria (email_h TEXT PRIMARY KEY, quando INTEGER NOT NULL);
-- as imagens das artes, em pedaços de base64 (o ctfl_artes.sql, que não vai pro GitHub, enche esta tabela)
CREATE TABLE IF NOT EXISTS ctfl_arte (n INTEGER NOT NULL, tam TEXT NOT NULL, parte INTEGER NOT NULL, dados TEXT NOT NULL, PRIMARY KEY (n, tam, parte));
-- a inscrição da Sala de Prova: só o hash do número (VINI-XXXX-XXXX), sem e-mail nem nome
CREATE TABLE IF NOT EXISTS ctfl_inscricao (num_h TEXT PRIMARY KEY, quando INTEGER NOT NULL);
-- de quem é cada prova aprovada (os giros guardados aparecem em qualquer navegador)
CREATE TABLE IF NOT EXISTS ctfl_aprovada (prova TEXT PRIMARY KEY, dono TEXT NOT NULL, quando INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ctfl_aprovada_dono ON ctfl_aprovada (dono, quando);
-- os giros por internet (o limite da semana)
CREATE TABLE IF NOT EXISTS ctfl_giro_rede (id INTEGER PRIMARY KEY AUTOINCREMENT, ip_h TEXT NOT NULL, quando INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ctfl_giro_rede_ip ON ctfl_giro_rede (ip_h, quando);
-- quem completou as 11 artes
CREATE TABLE IF NOT EXISTS ctfl_album (email_h TEXT PRIMARY KEY, quando INTEGER NOT NULL);
-- o curso de graça de quem achou a lendária: o cupom entra pelo dar-curso.ps1
CREATE TABLE IF NOT EXISTS ctfl_pedido (id INTEGER PRIMARY KEY AUTOINCREMENT, email_h TEXT NOT NULL, curso TEXT NOT NULL, codigo TEXT, ate TEXT, ip_h TEXT, quando INTEGER NOT NULL);
