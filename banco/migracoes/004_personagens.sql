-- Personagens e seus retratos. "aparencia" é o DNA em JSON (motor/retrato/dna.mjs); o histórico por turno sai das fotos dos turnos.
-- faccao_id não é chave estrangeira de propósito: um governante pode sobreviver à sua facção.
CREATE TABLE personagem (
  id INTEGER PRIMARY KEY,
  faccao_id INTEGER,
  nome TEXT NOT NULL,
  papel TEXT NOT NULL DEFAULT 'personagem' CHECK (papel IN ('governante', 'personagem')),
  estado TEXT NOT NULL DEFAULT 'vivo' CHECK (estado IN ('vivo', 'morto', 'prisioneiro')),
  fonte TEXT NOT NULL DEFAULT 'proposta',
  ficha TEXT NOT NULL,
  aparencia TEXT NOT NULL,
  palpites TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX personagem_faccao ON personagem (faccao_id);
