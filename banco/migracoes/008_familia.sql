-- Família: pai, mãe e cônjuge de cada personagem (motor/familia.mjs)
ALTER TABLE personagem ADD COLUMN pai INTEGER;
ALTER TABLE personagem ADD COLUMN mae INTEGER;
ALTER TABLE personagem ADD COLUMN conjuge INTEGER;
-- Casamento real: proposta (termos = { de: personagem de quem propõe, para: personagem do alvo }) e, aceita, laço ativo entre as facções
CREATE TABLE relacao_nova (
  id INTEGER PRIMARY KEY,
  a INTEGER NOT NULL REFERENCES faccao (id),
  b INTEGER NOT NULL REFERENCES faccao (id),
  tipo TEXT NOT NULL CHECK (tipo IN ('vassalagem', 'guerra', 'alianca', 'defensiva', 'rival', 'comercio', 'paz', 'casamento')),
  situacao TEXT NOT NULL DEFAULT 'ativa' CHECK (situacao IN ('proposta', 'ativa')),
  proposta_por INTEGER,
  desde INTEGER NOT NULL,
  termos TEXT
);
INSERT INTO relacao_nova (id, a, b, tipo, situacao, proposta_por, desde, termos) SELECT id, a, b, tipo, situacao, proposta_por, desde, termos FROM relacao;
DROP TABLE relacao;
ALTER TABLE relacao_nova RENAME TO relacao;
CREATE INDEX relacao_a ON relacao (a);
CREATE INDEX relacao_b ON relacao (b);
