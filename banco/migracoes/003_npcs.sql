-- NPCs: facções que nenhum jogador comanda. Têm ficha, tesouro e exército como as outras.
ALTER TABLE faccao ADD COLUMN npc INTEGER NOT NULL DEFAULT 0;
