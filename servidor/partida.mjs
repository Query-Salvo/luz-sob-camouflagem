// Liga a partida (motor/partida.mjs) ao banco SQLite e à leitura de fichas por IA.
import * as B from '../banco/banco.mjs';
import { abrirPartida as abrir } from '../motor/partida.mjs';
import { readFileSync, statSync } from 'node:fs';
import { CATALOGOS } from '../motor/retrato/dna.mjs';
import { lerFicha, temIA } from './ia.mjs';

// opção nova em catalogos.json vale na hora, sem reiniciar: o arquivo é relido quando muda
const ARQ = new URL('../motor/retrato/catalogos.json', import.meta.url); let lido = statSync(ARQ).mtimeMs;
function catalogosEmDia() { const m = statSync(ARQ).mtimeMs; if (m === lido) return; try { Object.assign(CATALOGOS, JSON.parse(readFileSync(ARQ, 'utf8'))); lido = m; } catch (e) { console.error('catalogos.json com erro; sigo com o anterior:', e.message); } }

export const abrirPartida = (db, avisar) => abrir(db, avisar, { B, catalogosEmDia, ia: { temIA, lerFicha } });
