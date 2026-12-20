// Câmera inclinada sobre o mapa. x, y = px do mapa; z = altura. Longe, quase de cima; perto, inclina para mostrar o relevo.
// Ela gira em volta do chão, não do nível do mar: o zoom vale o mesmo na planície e na montanha.
const CAMPO = 34 * Math.PI / 180, suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const criarCamera = () => ({
  cx: 0, cy: 0, zoom: 1, l: 1, a: 1, dpr: 1, tres: true, altura: () => 0, media: () => 0, altMax: 0,   // altura = do terreno no ponto; media = a da região em volta
  // D = distância do olho, F = foco em px, s/c = seno e cosseno da inclinação, H = altura do chão no meio da tela
  conta(cx, cy, zoom) {
    const p = this.tres ? .22 + .62 * suave(0, 1, Math.log(zoom / .9) / Math.log(7)) : 0, F = this.a / 2 / Math.tan(CAMPO / 2), D = F / zoom, s = Math.sin(p), c = Math.cos(p); let H = this.media(cx, cy) * suave(1, 4, zoom);
    for (const t of [.15, .3, .45, .6, .8, 1]) H = Math.max(H, this.media(cx, cy + D * s * t) + .6 - D * c * t * .92);          // montanha entre o olho e o alvo: sobe para passar por cima
    return { D, F, s, c, H };
  },
  get k() {
    if (this._x === this.cx && this._y === this.cy && this._z === this.zoom && this._a === this.a && this._t === this.tres) return this._k;
    this._x = this.cx; this._y = this.cy; this._z = this.zoom; this._a = this.a; this._t = this.tres; return this._k = this.conta(this.cx, this.cy, this.zoom);
  },
  // mapa -> tela: [x, y, escala ali em px por px do mapa]
  tela(x, y, h = this.altura(x, y)) { const { D, F, s, c, H } = this.k, Y = y - this.cy, Z = h - H, w = Math.max(D - Y * s - Z * c, D * .05), e = F / w; return [this.l / 2 + (x - this.cx) * e, this.a / 2 + (Y * c - Z * s) * e, e]; },
  // onde pôr a câmera para o ponto (x, y) do terreno aparecer no meio da tela com o zoom z
  mira(x, y, z = this.zoom) { const h = this.altura(x, y); let cy = y; for (let i = 0; i < 12; i++) { const { s, c, H } = this.conta(x, cy, z); cy = (cy + y - (h - H) * s / c) / 2; } return [x, cy]; },
  // tela -> ponto do mapa na altura h
  plano(x, y, h = this.k.H) { const { D, F, s, c, H } = this.k, sx = (x - this.l / 2) / F, sy = (this.a / 2 - y) / F, w = Math.max(D * c - h + H, 0) / Math.max(c - sy * s, .05); return [this.cx + w * sx, this.cy + D * s - w * (s + sy * c)]; },
  // tela -> ponto do terreno que aparece ali (desce pelo raio até tocar o chão)
  mundo(x, y) {
    const { D, c, H } = this.k, topo = Math.min(this.altMax, H + D * c * .95); let a = topo, p = this.plano(x, y, a);
    for (let i = 40; i >= 0; i--) { const h = topo * i / 40; p = this.plano(x, y, h); if (this.altura(...p) >= h) { let b = h; for (let j = 0; j < 6; j++) { const m = (a + b) / 2, q = this.plano(x, y, m); if (this.altura(...q) >= m) { b = m; p = q; } else a = m; } return p; } a = h; }
    return p;
  },
  // anda até o ponto (x, y, h) do mapa ficar debaixo do ponto (tx, ty) da tela
  gruda(x, y, h, tx, ty) { for (let i = 0; i < 3; i++) { const [a, b] = this.plano(tx, ty, h); this.cx += x - a; this.cy += y - b; } }
});
