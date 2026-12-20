// Letreiro: escreve cada texto uma vez só, numa folha, e depois apenas carimba a imagem. Escrever letra com contorno a cada quadro travava o zoom.
export function criarLetreiro(lado = 2048, folhas = 3) {
  let pag = [], guardados = new Map();
  const folha = () => { const c = document.createElement('canvas'); c.width = c.height = lado; const p = { c, g: c.getContext('2d'), x: 0, y: 0, h: 0 }; pag.push(p); return p; };
  return {
    // antes de cada tela: se as folhas encheram, apaga tudo e recomeça
    revisar() { if (pag.length < folhas || pag.at(-1).y < lado * .6) return; pag = [pag[0]]; pag[0].g.clearRect(0, 0, lado, lado); pag[0].x = pag[0].y = pag[0].h = 0; guardados = new Map(); },
    // devolve { c, x, y, l, a }: onde está o desenho. l e a em px de verdade; pinta(g) desenha a partir do canto
    pega(k, l, a, pinta) {
      let s = guardados.get(k); if (s) return s; l = Math.min(lado, Math.ceil(l)); a = Math.ceil(a); let p = pag.at(-1) ?? folha();
      if (p.x + l > lado) { p.x = 0; p.y += p.h + 1; p.h = 0; }
      if (p.y + a > lado) { p = folha(); }
      s = { c: p.c, x: p.x, y: p.y, l, a }; p.g.save(); p.g.translate(p.x, p.y); p.g.beginPath(); p.g.rect(0, 0, l, a); p.g.clip(); pinta(p.g); p.g.restore(); p.x += l + 1; p.h = Math.max(p.h, a); guardados.set(k, s); return s;
    }
  };
}
