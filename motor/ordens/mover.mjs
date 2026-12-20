import { caminho } from '../caminho.mjs';
export default {
  tipo: 'mover', nome: 'Mover exército',
  validar(c, { exercito, destino }, f) {
    const e = c.T.exercito[exercito]; if (!e || e.faccao_id !== f) return 'Esse exército não é seu.';
    if (!c.base.prov[destino]) return 'Destino inexistente.';
    if (e.provincia_id === destino) return 'O exército já está aí.';
    if (!caminho(c.base, e.provincia_id, destino)) return 'Não há caminho por terra até lá.';
  },
  custo: () => 0,
  descrever: (c, { exercito, destino }) => `Mover ${c.T.exercito[exercito].nome} para ${c.nome(destino)}`,
  aplicar(c, { exercito, destino }) { const e = c.T.exercito[exercito]; e.rota = JSON.stringify(caminho(c.base, e.provincia_id, destino).rota); }
};
