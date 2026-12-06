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
