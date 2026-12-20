// Retratos em 3D na página: fila de pedidos, memória e disco. Quem desenha é o worker retrato3d/oficina.js.
// Nada carrega antes do primeiro retrato aparecer na tela. Sem WebGL2, entra o desenho vetorial.
import { PortraitRenderer } from '../motor/retrato/renderizador.mjs';
import { completar } from '../motor/retrato/dna.mjs';
import { sobreposicao } from '../motor/retrato/svg.mjs';

export const VERSAO = 3;                                     // some 1 quando o desenho mudar: os retratos guardados no navegador são refeitos
const TAM = [160, 260, 400, 600, 800], PED = new Map(), MEM = new Map(), FILA = new Map(); let worker = null, ocupado = null, serie = 0, vetor = false, quedas = 0;
export const medidas = { feitos: 0, ms: [] };
const resumo = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36); };
const visual = ({ locked_traits, birth_turn, ...v }) => resumo(JSON.stringify(v)), chaveDe = (p, op) => `${VERSAO}|${op.vista}|${op.largura}x${op.altura}|${op.amostras}|${visual(p.ap)}`;
// Painel e galeria: a idade anda de 5 em 5 anos, para o retrato não ser refeito a cada turno. Os que já vêm prontos estão em web/retrato3d/prontos/.
export const PRONTO = { vista: 'busto', largura: 400, altura: 500, amostras: 26, fios: 1 };
export const estavel = ap => { const d = v => Math.round((v ?? 0) * 5) / 5; return completar({ ...ap, locked_traits: [], birth_turn: 0, age: ap.age < 8 ? ap.age : Math.round(ap.age / 5) * 5, grey: d(ap.grey), wrinkles: d(ap.wrinkles), stoop: d(ap.stoop) }); };
export const nomePronto = ap => `${VERSAO}-${visual(ap)}`;
let prontos; const temPronto = async n => (prontos ??= fetch('retrato3d/prontos.json').then(r => r.ok ? r.json() : []).then(l => new Set(l)).catch(() => new Set())).then(s => s.has(n));

// ---------- disco: guarda os retratos prontos entre uma visita e outra
const disco = { db: null, abrir() { return this.db ??= new Promise(ok => { const r = indexedDB.open('retratos3d', 1); r.onupgradeneeded = () => r.result.createObjectStore('q'); r.onsuccess = () => { const db = r.result; ok(db); const q = db.transaction('q').objectStore('q').getAllKeys(); q.onsuccess = () => { const velhas = q.result.filter(k => !k.startsWith(VERSAO + '|')), s = db.transaction('q', 'readwrite').objectStore('q'); if (q.result.length > 900) s.clear(); else velhas.forEach(k => s.delete(k)); }; }; r.onerror = () => ok(null); }); },
  async le(k) { const db = await this.abrir(); return db && new Promise(ok => { const r = db.transaction('q').objectStore('q').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); }); },
  async grava(k, b) { const db = await this.abrir(); try { db?.transaction('q', 'readwrite').objectStore('q').put(b, k); } catch { /* disco cheio: segue só com a memória */ } } };

const lembra = (k, blob) => { const u = URL.createObjectURL(blob); MEM.set(k, u); if (MEM.size > 420) { const [v, x] = MEM.entries().next().value; MEM.delete(v); setTimeout(() => URL.revokeObjectURL(x), 5000); } return u; };
function ligar() {
  if (worker || vetor) return; worker = new Worker(new URL('./retrato3d/oficina.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: d }) => {
    if (d.fatal) return cair(d.fatal === 'sem WebGL2' ? 9 : 1); if (!ocupado || d.id !== ocupado.id) return; const t = ocupado; ocupado = null;
    if (d.erro) { console.error('retrato 3D:', d.erro); t.alvos.forEach(a => a.desenhoVetorial()); } else { medidas.feitos++; medidas.ms.push(d.ms); const u = lembra(t.chave, d.blob); if (t.guarda) disco.grava(t.chave, d.blob); t.alvos.forEach(a => a.recebe(t.chave, u)); }
    proximo();
  };
  worker.onerror = e => { console.error('retrato 3D:', e.message); cair(9); };
}
function cair(n) { quedas += n; worker?.terminate(); worker = null; if (ocupado) { FILA.set(ocupado.chave, ocupado); ocupado = null; } if (quedas > 3) { vetor = true; const l = [...FILA.values()]; FILA.clear(); l.forEach(t => t.alvos.forEach(a => a.desenhoVetorial())); } else proximo(); }
function proximo() {
  if (ocupado) return; let m = null; for (const t of FILA.values()) { for (const a of t.alvos) if (!a.isConnected || a.espera !== t.chave) t.alvos.delete(a); if (!t.alvos.size) { FILA.delete(t.chave); continue; } if (!m || t.prio > m.prio) m = t; }
  if (!m) return; FILA.delete(m.chave); ligar(); if (!worker) return m.alvos.forEach(a => a.desenhoVetorial()); ocupado = m; worker.postMessage({ id: m.id, ap: m.ap, op: m.op });
}
async function pedir(alvo, p, op, prio) {
  if (op === PRONTO) { const n = nomePronto(p.ap); alvo.espera = n; if (await temPronto(n)) return alvo.espera === n && alvo.recebe(n, `retrato3d/prontos/${n}.webp`); if (alvo.espera !== n) return; }
  const chave = alvo.espera = chaveDe(p, op), u = MEM.get(chave); if (u) return alvo.recebe(chave, u); if (vetor) return alvo.desenhoVetorial(); const guarda = op.largura >= 160 && op.altura > op.largura && !p.passageiro;
  if (guarda) { const b = await disco.le(chave); if (alvo.espera !== chave) return; if (b) return alvo.recebe(chave, MEM.get(chave) ?? lembra(chave, b)); }
  if (ocupado?.chave === chave) return ocupado.alvos.add(alvo); const t = FILA.get(chave) ?? { chave, id: ++serie, ap: p.ap, op, prio, guarda, alvos: new Set() }; t.alvos.add(alvo); t.prio = Math.max(t.prio, prio); FILA.set(chave, t); proximo();
}

const vigia = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { vigia.unobserve(e.target); e.target.comecar(); } }, { rootMargin: '250px' });
class Quadro extends HTMLElement {
  connectedCallback() { this.p = PED.get(this.dataset.k) ?? this.p; if (this.p && !this.querySelector('img')) vigia.observe(this); }
  disconnectedCallback() { vigia.unobserve(this); this.espera = null; }
  comecar() {
    if (this.p.leve) return pedir(this, this.p = { ...this.p, ap: estavel(this.p.ap), leve: false, firme: true }, PRONTO, this.p.prio ?? 1); if (this.p.firme) return pedir(this, this.p, PRONTO, this.p.prio ?? 1);
    const p = this.p, w = this.clientWidth * Math.min(2, devicePixelRatio || 1), q = p.quadrado; if (!w) return vigia.observe(this); if (p.inicio) { p.inicio = false; const n = nomePronto(estavel(p.ap)); temPronto(n).then(s => { if (s && !this.querySelector('img') && this.isConnected) { const i = new Image(); i.alt = ''; i.src = `retrato3d/prontos/${n}.webp`; this.prepend(i); } }); } const largura = p.rapido ? 260 : TAM.find(x => x >= w * .92) ?? 800, altura = q ? largura : largura * 1.25;
    pedir(this, p, { vista: p.vista ?? 'busto', largura, altura, amostras: p.rapido || q ? 8 : largura < 300 ? 14 : 26, fios: q ? .25 : p.rapido ? .35 : 1 }, p.prio ?? 1);
  }
  // troca o pedido sem apagar o quadro atual: usado pelo editor enquanto os controles mexem
  trocar(p) { this.p = p; this.querySelector('.sobre')?.remove(); this.insertAdjacentHTML('beforeend', sobre(p)); this.setAttribute('aria-label', p.rotulo ?? ''); this.dataset.estado = p.estado ?? 'vivo'; this.comecar(); }
  recebe(chave, u) {
    if (this.espera !== chave) return; let i = this.querySelector('img'); const novo = !i; if (novo) { this.querySelector('.vetor')?.remove(); i = new Image(); i.alt = ''; i.decoding = 'async'; this.prepend(i); } i.src = u; this.classList.add('pronto');
    if (this.p.rapido) { clearTimeout(this.fina); this.fina = setTimeout(() => { if (this.isConnected) { this.p = { ...this.p, rapido: false }; this.comecar(); } }, 260); }
  }
  async desenhoVetorial() { const p = this.p, { desenhar } = await import('../motor/retrato/svg.mjs'); this.querySelector('img,.vetor')?.remove(); this.insertAdjacentHTML('afterbegin', `<span class="vetor">${desenhar(p.ap, { simples: p.quadrado, vista: p.vista, rotulo: '' })}</span>`); }
}
customElements.define('retrato-3d', Quadro);
const limpa = s => String(s ?? '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), sobre = p => p.moldura || (p.estado && p.estado !== 'vivo') ? `<span class="sobre">${sobreposicao(p)}</span>` : '';
// HTML de um retrato. p: { ap, vista, quadrado, moldura, estado, rotulo, prio, passageiro }
export function retrato3d(p) { const k = String(++serie); PED.set(k, p); if (PED.size > 3000) PED.delete(PED.keys().next().value); return `<retrato-3d data-k="${k}" data-estado="${p.estado ?? 'vivo'}" class="${p.quadrado ? 'quadrado' : ''}" ${p.rotulo ? `role="img" aria-label="${limpa(p.rotulo)}"` : 'aria-hidden="true"'}>${sobre(p)}</retrato-3d>`; }
export class RetratoTridimensional extends PortraitRenderer { async render(appearance, op = {}) { return retrato3d({ ap: appearance, ...op }); } }
