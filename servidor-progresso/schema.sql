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
