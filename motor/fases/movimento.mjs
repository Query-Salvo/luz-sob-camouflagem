import { custoEntrar } from '../caminho.mjs';
import { emGuerra } from '../diplomacia.mjs';
// quem entra numa província com exército inimigo para ali: a batalha vem na fase seguinte
export default function movimento(c) {
  const eco = c.economia(), inimigo = e => Object.values(c.T.exercito).some(y => y.provincia_id === e.provincia_id && y.faccao_id !== e.faccao_id && emGuerra(c.T, e.faccao_id, y.faccao_id));
  for (const e of Object.values(c.T.exercito)) {
    const rota = JSON.parse(e.rota); if (!rota.length) continue;
    let pontos = c.base.regra.MOVIMENTO_BASE * eco[e.faccao_id].marcha / 100; const passos = [e.provincia_id];
    while (rota.length) {
      const rio = c.base.viz[e.provincia_id].find(v => v[0] === rota[0])[1], custo = custoEntrar(c.base, rota[0], rio);
      if (custo > pontos && passos.length > 1) break;        // sempre anda pelo menos uma província
      pontos -= custo; e.provincia_id = rota.shift(); passos.push(e.provincia_id);
      if (pontos <= 0 || inimigo(e)) break;
    }
    e.rota = JSON.stringify(rota);
    c.evento('marcha', e.faccao_id, `${e.nome} ${rota.length ? 'marcha por' : 'chegou a'} ${c.nome(e.provincia_id)}`, { exercito: e.id, passos, provincia: e.provincia_id });
  }
}
