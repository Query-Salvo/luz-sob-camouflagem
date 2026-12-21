// Família e sucessão. Cada governante tem cônjuge, filhos e irmãos (gerados uma vez, coerentes com idade e espécie);
// a cada ano nascem e morrem pessoas; quando o governante morre, o herdeiro assume e as aptidões da facção passam a ser as dele.
// Herdeiro menor de idade governa sob regência; sem herdeiro nenhum, um parente distante assume em crise e vassalos se separam.
// Sorteios pela semente (turno e id): voltar e repetir o turno dá a mesma história. Todos os números são proposta.
import { idadeVisual, sorte, REGRAS } from './retrato/dna.mjs';
import { aparenciaDaFicha } from './retrato/ficha.mjs';
import VASSALOS from './vassalos.json' with { type: 'json' };   // nome e aptidões do governante de cada vassalo, das fichas (scripts/26_vassalos_no_jogo.py)

export const FAM = { CONJUGE: 0.85, CASA: 0.3, FILHOS_MAX: 3, IRMAOS_MAX: 2, FERTIL: [18, 42], NASCE: 0.25, FILHOS_TETO: 6, MAIORIDADE: 16,
  MORTE: v => 0.003 + 0.0003 * Math.exp((v - 30) / 8.5), CRISE_VASSALO: 0.25, VARIA: 2 };
export const ATRIBUTOS = ['apt_mil', 'apt_dip', 'apt_adm', 'logica', 'retorica', 'escolastica', 'elan', 'magonia', 'imperio', 'corporal'];
export const NOMES_ATR = { apt_mil: 'Militar', apt_dip: 'Diplomacia', apt_adm: 'Administração' };

const NOMES = {
  grego: [['Alexios', 'Demetrios', 'Nikandros', 'Theodoros', 'Leon', 'Stefanos', 'Kyros', 'Andronikos', 'Iason', 'Petros'], ['Eudokia', 'Theodora', 'Zoe', 'Irene', 'Anna', 'Helena', 'Sofia', 'Kassandra', 'Daphne', 'Thalia']],
  germanico: [['Friedrich', 'Otto', 'Konrad', 'Ludwig', 'Albrecht', 'Ulrich', 'Dietrich', 'Ernst', 'Lothar', 'Rupert'], ['Adelheid', 'Mathilde', 'Hedwig', 'Kunigunde', 'Gisela', 'Irmgard', 'Brunhilde', 'Sophia', 'Elisabeth', 'Agnes']],
  latino: [['Marco', 'Lúcio', 'Caio', 'Tibério', 'Aurélio', 'Valério', 'Cássio', 'Sérvio', 'Fábio', 'Druso'], ['Lívia', 'Júlia', 'Cornélia', 'Aurélia', 'Valéria', 'Cláudia', 'Otávia', 'Faustina', 'Domícia', 'Flávia']],
  persa: [['Darius', 'Kourosh', 'Bahram', 'Khosrow', 'Farhad', 'Mehrdad', 'Arash', 'Kambiz', 'Rostam', 'Peroz'], ['Atossa', 'Parisa', 'Shirin', 'Mandana', 'Azadeh', 'Roxana', 'Parvaneh', 'Soraya', 'Laleh', 'Nasrin']],
  ikariano: [['Danilo', 'Bojan', 'Goran', 'Radovan', 'Milan', 'Vuk', 'Zoran', 'Petar', 'Branko', 'Stanko'], ['Jelena', 'Vesna', 'Dragana', 'Milica', 'Zorana', 'Ivana', 'Ljuba', 'Mira', 'Desa', 'Nada']],
  franco: [['Louis', 'Charles', 'Philippe', 'Henri', 'Thibault', 'Guillaume', 'Raoul', 'Bertrand', 'Hugues', 'Étienne'], ['Isabeau', 'Blanche', 'Margot', 'Aliénor', 'Clémence', 'Jeanne', 'Mahaut', 'Yolande', 'Héloïse', 'Agnès']],
  nordico: [['Erik', 'Harald', 'Olaf', 'Bjorn', 'Leif', 'Ragnar', 'Sven', 'Thorvald', 'Ivar', 'Gunnar'], ['Astrid', 'Sigrid', 'Ingrid', 'Freydis', 'Helga', 'Thyra', 'Gudrun', 'Ragnhild', 'Solveig', 'Ylva']],
  eslavo: [['Vladimir', 'Yaroslav', 'Svyatoslav', 'Boris', 'Mstislav', 'Igor', 'Oleg', 'Rurik', 'Vsevolod', 'Dmitri'], ['Olga', 'Ludmila', 'Anastasia', 'Yelena', 'Rogneda', 'Svetlana', 'Vera', 'Zlata', 'Dobrava', 'Marina']],
  celta: [['Brennan', 'Cormac', 'Donal', 'Fergus', 'Niall', 'Ronan', 'Aedan', 'Cathal', 'Eoin', 'Lorcan'], ['Aisling', 'Brigid', 'Deirdre', 'Fionnuala', 'Gráinne', 'Niamh', 'Orla', 'Siobhan', 'Maeve', 'Eithne']],
  oriental: [['Jun', 'Wei', 'Hao', 'Long', 'Ming', 'Zhen', 'Kang', 'Tian', 'Bo', 'Yong'], ['Mei', 'Lan', 'Xiu', 'Hua', 'Ying', 'Lian', 'Jing', 'Yue', 'Ning', 'Qing']],
  orc: [['Grom', 'Thrak', 'Urzog', 'Mogk', 'Durgash', 'Kragg', 'Gorbag', 'Snaga', 'Rukh', 'Varok'], ['Ghora', 'Murza', 'Shagra', 'Yazga', 'Grisha', 'Ulka', 'Borra', 'Zugha', 'Raksha', 'Dorga']],
  selvagem: [['Taru', 'Kawe', 'Ubira', 'Iraí', 'Pora', 'Jaguar', 'Tupã', 'Anhan', 'Coaraci', 'Itaci'], ['Jaci', 'Iara', 'Moema', 'Potira', 'Yara', 'Anahí', 'Ceci', 'Jurema', 'Araci', 'Ubiratã']]
};
const TITULO = /^(rei|rainha|mestre|anci[ãa]|arquivista|grande|imperador|imperatriz|lorde|dama)\s+/i, NUMERAL = /\s+(I|II|III|IV|V|VI|VII|VIII|IX|X)\b/g;
// "casa" do governante: o que vem depois do primeiro nome; nome de um só termo ou com epíteto vira "filho de X"
export function casaDe(nome) {
  const limpo = nome.replace(TITULO, '').replace(NUMERAL, '').trim();
  if (/,|\bo\b|\ba\b/.test(limpo.split(' ').slice(1, 2).join(' ')) || /,/.test(limpo) || limpo.split(' ').length < 2) return { primeiro: limpo.split(/[ ,]/)[0], casa: null };
  const [primeiro, ...resto] = limpo.split(' '); return { primeiro, casa: resto.join(' ') };
}
const idade = p => JSON.parse(p.aparencia).age, especie = p => JSON.parse(p.aparencia).species, sexo = p => JSON.parse(p.aparencia).sex;
export const visual = p => idadeVisual(especie(p), idade(p));
const real = (esp, v) => { const e = REGRAS.especies[esp] ?? REGRAS.especies.humano; return v <= e.madura ? v : Math.round(e.madura + (v - e.madura) / e.ritmo); };
const ficha = p => JSON.parse(p.ficha);
const vivos = (T, f) => Object.values(T.personagem).filter(p => p.faccao_id === f && p.estado === 'vivo');
export const governante = (T, f) => Object.values(T.personagem).find(p => p.faccao_id === f && p.papel === 'governante' && p.estado === 'vivo');
export const atributosDe = (T, p) => ficha(p).atributos ?? (p.papel === 'governante' ? Object.fromEntries(ATRIBUTOS.map(k => [k, T.faccao[p.faccao_id]?.[k] ?? 5])) : null);
const filhosDe = (T, p) => Object.values(T.personagem).filter(x => x.pai === p.id || x.mae === p.id);
const clamp = x => Math.max(0, Math.min(10, Math.round(x)));

// cria um membro: ficha com o que a família passa adiante (pele, cabelo, olhos), aparência pelo gerador de retratos
function membro(c, f, { nome, sex, anos, esp, cultura, pai = null, mae = null, conjuge = null, atributos, cargo, herdados = {}, semente, extra = {} }) {
  const F = c.T.faccao[f], fi = { nome, idade: anos, sexo: sex, especie: esp, cultura, cargo, rank: F.rank, cor: F.cor, sugestao: herdados, atributos, familia: true, ...extra };
  const { appearance } = aparenciaDaFicha(fi, { seed: Math.floor(sorte(semente, 'retrato') * 2 ** 31), turno: c.estado.turno });
  return c.novo('personagem', { faccao_id: f, nome, papel: 'personagem', estado: 'vivo', fonte: 'família', ficha: JSON.stringify(fi), aparencia: JSON.stringify(appearance), palpites: '[]', pai, mae, conjuge });
}
const nomeNovo = (c, f, cultura, sex, semente, usados) => {
  const l = (NOMES[cultura] ?? NOMES.selvagem)[sex === 'feminino' ? 1 : 0]; let i = Math.floor(sorte(semente, 'nome') * l.length);
  for (let k = 0; k < l.length && usados.has(l[i]); k++) i = (i + 1) % l.length; usados.add(l[i]); return l[i];
};
const herda = (a, b, s) => { const A = a && JSON.parse(a.aparencia), B = b && JSON.parse(b.aparencia), um = (k, ch) => (sorte(s, ch) < .5 ? A : B ?? A)?.[k] ?? (A ?? B)?.[k];
  return { skin_tone: um('skin_tone', 'pele'), hair_color: um('hair_color', 'cabelo'), eye_color: um('eye_color', 'olhos') }; };
const filhoAtr = (a, b, s) => Object.fromEntries(ATRIBUTOS.map(k => [k, clamp(((a?.[k] ?? 5) + (b?.[k] ?? a?.[k] ?? 5)) / 2 + (sorte(s, k) * 2 - 1) * FAM.VARIA)]));
const aleatAtr = s => Object.fromEntries(ATRIBUTOS.map(k => [k, clamp(2 + sorte(s, k) * 5)]));

function nascer(c, f, pai, mae, anos, semente, usados) {
  const g = pai.papel === 'governante' ? pai : mae, outro = g === pai ? mae : pai, cult = ficha(g).cultura, esp = especie(g), sex = sorte(semente, 'sexo') < .5 ? 'masculino' : 'feminino';
  const { primeiro } = casaDe(g.nome), nome = nomeNovo(c, f, cult, sex, semente, usados) + (casaDe(g.nome).casa ? ` ${casaDe(g.nome).casa}` : `, ${sex === 'feminino' ? 'filha' : 'filho'} de ${primeiro}`);
  return membro(c, f, { nome, sex, anos, esp, cultura: cult, pai: pai.id, mae: mae.id, atributos: filhoAtr(atributosDe(c.T, g), atributosDe(c.T, outro), semente), cargo: `${sex === 'feminino' ? 'Filha' : 'Filho'} de ${g.nome}`, herdados: herda(pai, mae, semente), semente });
}

// Família inicial de quem ainda não tem: cônjuge (se adulto), filhos nascidos enquanto a mãe era fértil, irmãos
export const semFamilia = T => Object.values(T.personagem ?? {}).filter(p => p.papel === 'governante' && p.estado === 'vivo' && T.faccao[p.faccao_id] && !ficha(p).familia_gerada).sort((a, b) => a.id - b.id);
export const faltaGerar = T => semFamilia(T).length > 0 || Object.values(T.entidade).some(e => e.tipo === 'vassalo' && T.faccao[e.faccao_id] && !senhorDe(T, e.id));
export function familiaInicial(c) {
  const T = c.T; let n = 0;
  for (const g of semFamilia(T)) {
    const f = g.faccao_id, fi = ficha(g), s = `fam/${g.id}`, v = visual(g), esp = especie(g), cult = fi.cultura, usados = new Set([casaDe(g.nome).primeiro]);
    g.ficha = JSON.stringify({ ...fi, familia_gerada: true, atributos: atributosDe(T, g) });
    let conj = null;
    if (v >= 20 && sorte(s, 'casado') < FAM.CONJUGE) {
      const sx = sexo(g) === 'feminino' ? 'masculino' : 'feminino', vc = Math.max(18, v + Math.round((sorte(s, 'difc') * 10 - 6) * (sx === 'feminino' ? 1 : -1)));
      conj = membro(c, f, { nome: nomeNovo(c, f, cult, sx, s + 'c', usados) + (casaDe(g.nome).casa ? ` ${casaDe(g.nome).casa}` : ''), sex: sx, anos: real(esp, vc), esp, cultura: cult, conjuge: g.id, atributos: aleatAtr(s + 'c'), cargo: `${sx === 'feminino' ? 'Consorte' : 'Consorte'} de ${g.nome}`, semente: s + 'c' });
      g.conjuge = conj.id; n++;
      const mae = sexo(g) === 'feminino' ? g : conj, vm = visual(mae), ate = Math.min(vm, FAM.FERTIL[1]), k = Math.floor(sorte(s, 'filhos') * (FAM.FILHOS_MAX + 1));
      for (let i = 0; i < k && ate > FAM.FERTIL[0]; i++) {
        const vf = Math.floor(vm - (FAM.FERTIL[0] + sorte(s, 'nasc' + i) * (ate - FAM.FERTIL[0]))); if (vf < 0) continue;
        nascer(c, f, sexo(g) === 'feminino' ? conj : g, mae, vf, `${s}/f${i}`, usados); n++;
      }
    }
    const ki = Math.floor(sorte(s, 'irmaos') * (FAM.IRMAOS_MAX + 1));
    for (let i = 0; i < ki; i++) {
      const sx = sorte(s, 'sxi' + i) < .5 ? 'masculino' : 'feminino', vi = Math.max(0, v + Math.round(sorte(s, 'idi' + i) * 16 - 8)), { primeiro, casa } = casaDe(g.nome);
      membro(c, f, { nome: nomeNovo(c, f, cult, sx, `${s}/i${i}`, usados) + (casa ? ` ${casa}` : ''), sex: sx, anos: real(esp, vi), esp, cultura: cult, atributos: filhoAtr(atributosDe(T, g), null, `${s}/i${i}`), cargo: `${sx === 'feminino' ? 'Irmã' : 'Irmão'} de ${g.nome}`, herdados: herda(g, null, `${s}/i${i}`), semente: `${s}/i${i}`, extra: { irmao_de: g.id } }); n++;
    }
  }
  return n;
}

// linha de sucessão: filhos (mais velho primeiro), depois irmãos, depois o cônjuge
export function linhaSucessao(T, g) {
  const ordem = l => l.filter(p => p.estado === 'vivo' && p.id !== g.id).sort((a, b) => idade(b) - idade(a) || a.id - b.id);
  const filhos = ordem(filhosDe(T, g)), irmaos = ordem(Object.values(T.personagem).filter(p => ficha(p).irmao_de === g.id || (g.pai && p.pai === g.pai) || (g.mae && p.mae === g.mae)));
  const conj = T.personagem[g.conjuge]; return [...filhos, ...irmaos, ...(conj?.estado === 'vivo' ? [conj] : [])];
}
// quem efetivamente governa: o governante adulto, ou o regente (genitor vivo e adulto) de um governante menor
export function regenteDe(T, g) {
  if (!g || visual(g) >= FAM.MAIORIDADE) return null;
  return [T.personagem[g.mae], T.personagem[g.pai]].find(p => p && p.estado === 'vivo' && visual(p) >= FAM.MAIORIDADE && p.id !== g.id) ?? null;
}
// aptidões da facção = as de quem governa; sem regente, o menor governa com −2 em tudo
function aplicarAtributos(c, f) {
  const T = c.T, g = governante(T, f); if (!g) return; const r = ficha(g).sucedeu ? regenteDe(T, g) : null, base = atributosDe(T, r ?? g), menor = visual(g) < FAM.MAIORIDADE && !r;
  const F = T.faccao[f]; for (const k of ATRIBUTOS) F[k] = clamp((base?.[k] ?? 5) - (menor && ficha(g).sucedeu ? 2 : 0)); F.governante = g.nome;   // menor da ficha original já governava: sem penalidade
}

function suceder(c, f, morto) {
  const T = c.T, F = T.faccao[f], linha = linhaSucessao(T, morto); morto.papel = 'personagem';
  let h = linha[0], crise = false;
  if (!h) {                                             // ninguém: um parente distante, adulto e mediano
    crise = true; const s = `crise/${f}/${c.estado.turno}`, cult = ficha(morto).cultura, esp = especie(morto), sx = sorte(s, 'sexo') < .5 ? 'masculino' : 'feminino', { casa } = casaDe(morto.nome);
    h = membro(c, f, { nome: nomeNovo(c, f, cult, sx, s, new Set()) + (casa ? ` ${casa}` : ''), sex: sx, anos: real(esp, 25 + Math.floor(sorte(s, 'id') * 25)), esp, cultura: cult, atributos: aleatAtr(s), cargo: `Parente distante de ${morto.nome}`, semente: s });
  }
  h.papel = 'governante'; const fh = ficha(h); h.ficha = JSON.stringify({ ...fh, cargo: ficha(morto).cargo ?? fh.cargo, familia_gerada: true, sucedeu: c.estado.turno, atributos: fh.atributos ?? atributosDe(T, morto) });
  aplicarAtributos(c, f); const r = regenteDe(T, h), anos = idade(h);
  const rel = filhosDe(T, morto).includes(h) ? (sexo(h) === 'feminino' ? 'sua filha' : 'seu filho') : h.id === morto.conjuge ? 'o cônjuge' : crise ? 'um parente distante' : (sexo(h) === 'feminino' ? 'sua irmã' : 'seu irmão');
  const tipo = F.npc ? 'familia' : 'sucessao';
  c.evento(tipo, f, `Morreu ${morto.nome}, governante de ${F.nome}, aos ${idade(morto)} anos. ${h.nome}, ${rel}, de ${anos} anos, assume${r ? `, sob a regência de ${r.nome} até a maioridade` : visual(h) < FAM.MAIORIDADE ? ', menor e sem regente' : ''}${crise ? '. Crise de sucessão' : ''}`, { faccoes: [f], personagem: h.id, morto: morto.id });
  if (crise) {                                          // vassalos de domínio aproveitam para se separar
    const s = `crise/${f}/${c.estado.turno}`, vas = Object.values(T.entidade).filter(e => e.faccao_id === f && e.tipo === 'vassalo').sort((a, b) => a.id - b.id), foram = [];
    for (const e of vas) if (sorte(s, 'vas' + e.id) < FAM.CRISE_VASSALO) { e.faccao_id = null; e.tipo = 'livre'; foram.push(e.nome); }
    if (foram.length) c.evento('sucessao', f, `Na crise de sucessão, ${foram.join(', ')} ${foram.length > 1 ? 'deixaram' : 'deixou'} de ser ${foram.length > 1 ? 'vassalos' : 'vassalo'} de ${F.nome}`, { faccoes: [f] });
  }
}

// ---------- senhores dos vassalos: um personagem por domínio vassalo (ficha.entidade_id); o primeiro vem da ficha do vassalo
export const senhorDe = (T, eid) => Object.values(T.personagem).find(p => p.estado === 'vivo' && ficha(p).entidade_id === eid);
const FEM = /^(duquesa|condessa|baronesa|rainha|princesa|marquesa|senhora|dama|imperatriz|matriarca|sacerdotisa|chefe guerreira)\b/i, MASC = /^(duque|conde|bar[ãa]o|rei|pr[íi]ncipe|marqu[êe]s|senhor|lorde|imperador|patriarca|chefe|cacique|sacerdote|kh?an|emir|xeique)\b/i;
export function senhores(c) {
  const T = c.T, t = c.estado.turno, eventos = [];
  for (const p of Object.values(T.personagem).filter(p => p.estado === 'vivo' && ficha(p).entidade_id)) {   // domínio anexado ou que se libertou
    const e = T.entidade[ficha(p).entidade_id], fi = ficha(p);
    if (!e) { p.ficha = JSON.stringify({ ...fi, entidade_id: undefined, cargo: `Antigo senhor de ${fi.dominio ?? 'um domínio'}` }); continue; }
    if (e.tipo !== 'vassalo' || !e.faccao_id) p.faccao_id = e.faccao_id ?? null; else p.faccao_id = e.faccao_id;
  }
  for (const e of Object.values(T.entidade).filter(e => e.tipo === 'vassalo' && T.faccao[e.faccao_id]).sort((a, b) => a.id - b.id)) {
    if (senhorDe(T, e.id)) continue;
    const F = T.faccao[e.faccao_id], g = governante(T, F.id), cult = g ? ficha(g).cultura : null, esp = g ? especie(g) : 'humano', s = `senhor/${e.id}/${t}`;
    const antes = Object.values(T.personagem).filter(p => ficha(p).entidade_id === e.id).sort((a, b) => b.id - a.id)[0], fv = !antes && VASSALOS[e.nome];
    let nome, cargo, sex, anos, atributos;
    if (fv) {
      const [n, ...tit] = fv.governante.split(','); nome = `${n.trim()} de ${e.nome}`;   /* fichas repetem primeiros nomes; o domínio vira o nome da casa */ cargo = tit.join(',').trim() || `Senhor de ${e.nome}`; sex = FEM.test(cargo) ? 'feminino' : MASC.test(cargo) ? 'masculino' : undefined;
      anos = real(esp, 25 + Math.floor(sorte(s, 'idade') * 35)); atributos = { ...aleatAtr(s), apt_mil: fv.apt_mil, apt_dip: fv.apt_dip, apt_adm: fv.apt_adm };
    } else {
      sex = sorte(s, 'sexo') < .5 ? 'masculino' : 'feminino'; const { casa } = antes ? casaDe(antes.nome) : { casa: null };
      nome = nomeNovo(c, F.id, cult, sex, s, new Set()) + (casa ? ` ${casa}` : ''); cargo = `${sex === 'feminino' ? 'Senhora' : 'Senhor'} de ${e.nome}`;
      anos = real(esp, 18 + Math.floor(sorte(s, 'idade') * 25)); atributos = antes ? filhoAtr(ficha(antes).atributos, null, s) : aleatAtr(s);
    }
    const p = membro(c, F.id, { nome, sex, anos, esp, cultura: cult, atributos, cargo, semente: s, extra: { entidade_id: e.id, dominio: e.nome, ...(fv?.rank && { rank: fv.rank }) } });
    if (antes && !F.npc) eventos.push([F.id, `${p.nome} sucede ${antes.nome} como ${sex === 'feminino' ? 'senhora' : 'senhor'} de ${e.nome}`, p.id]);
  }
  for (const [f, txt, id] of eventos) c.evento('familia', f, txt, { faccoes: [f], personagem: id });
}

// ---------- casamento real: dois solteiros adultos de facções diferentes; quem não governa vai para a corte do outro
export const solteiro = (T, p) => p && p.estado === 'vivo' && visual(p) >= FAM.MAIORIDADE && !(T.personagem[p.conjuge]?.estado === 'vivo') && !ficha(p).entidade_id;
export const casaveis = (T, f) => Object.values(T.personagem).filter(p => p.faccao_id === f && solteiro(T, p)).sort((a, b) => (b.papel === 'governante') - (a.papel === 'governante') || a.id - b.id);
// quem muda de corte: o governante nunca muda; entre dois que não governam, vai o da facção que recebeu a proposta
export const quemMuda = (T, a, b) => b.papel === 'governante' ? a : b;
export function casar(c, a, b) {
  const T = c.T, vai = quemMuda(T, a, b), fica = vai === a ? b : a, de = T.faccao[vai.faccao_id], para = T.faccao[fica.faccao_id];
  a.conjuge = b.id; b.conjuge = a.id; const fi = ficha(vai);
  vai.ficha = JSON.stringify({ ...fi, cargo: `Consorte de ${fica.nome}`, casa_de: vai.faccao_id }); vai.faccao_id = fica.faccao_id;
  return { vai, fica, de, para };
}
// laço de sangue: alguém vivo nascido numa facção vive casado na outra
export const lacoDeSangue = (T, x, y) => Object.values(T.personagem).some(p => p.estado === 'vivo' && ((p.faccao_id === x && ficha(p).casa_de === y) || (p.faccao_id === y && ficha(p).casa_de === x)));

// Fase anual (chamada pela fase idade, depois do envelhecimento): mortes, sucessões, maioridades e nascimentos
export function anoDaFamilia(c, anos) {
  const T = c.T, t = c.estado.turno, nome = f => T.faccao[f]?.nome;
  if (semFamilia(T).length) familiaInicial(c);
  senhores(c);
  for (const p of Object.values(T.personagem).filter(p => p.estado === 'vivo' && T.faccao[p.faccao_id]).sort((a, b) => a.id - b.id)) {
    const q = 1 - (1 - FAM.MORTE(visual(p))) ** anos; if (sorte(`morte/${t}`, p.id) >= q) continue;
    p.estado = 'morto'; const F = T.faccao[p.faccao_id];
    if (p.papel === 'governante') suceder(c, p.faccao_id, p);
    else if (F && !F.npc) c.evento('familia', p.faccao_id, `Morreu ${p.nome} (${ficha(p).cargo ?? 'da família'}), aos ${idade(p)} anos`, { personagem: p.id });
  }
  for (const F of Object.values(T.faccao)) {
    const g = governante(T, F.id); if (!g) continue; const antes = ATRIBUTOS.map(k => F[k]).join(); aplicarAtributos(c, F.id);
    if (visual(g) >= FAM.MAIORIDADE && visual(g) - anos < FAM.MAIORIDADE && antes !== ATRIBUTOS.map(k => F[k]).join()) c.evento('sucessao', F.id, `${g.nome} atinge a maioridade e governa ${F.nome} sem regente`, { faccoes: [F.id], personagem: g.id });
    let cj = T.personagem[g.conjuge];
    if ((!cj || cj.estado !== 'vivo') && visual(g) >= 18 && sorte(`casa/${t}`, g.id) < 1 - (1 - FAM.CASA) ** anos) {   // governante adulto sem cônjuge vivo casa-se
      const sx = sexo(g) === 'feminino' ? 'masculino' : 'feminino', s = `casa/${t}/${g.id}`, cult = ficha(g).cultura, esp = especie(g), { casa } = casaDe(g.nome), vc = Math.max(18, Math.min(visual(g), 40) + Math.round(sorte(s, 'dif') * 10 - 7));
      cj = membro(c, F.id, { nome: nomeNovo(c, F.id, cult, sx, s, new Set(vivos(T, F.id).map(p => p.nome.split(/[ ,]/)[0]))) + (casa ? ` ${casa}` : ''), sex: sx, anos: real(esp, vc), esp, cultura: cult, conjuge: g.id, atributos: aleatAtr(s), cargo: `Consorte de ${g.nome}`, semente: s });
      g.conjuge = cj.id; if (!F.npc) c.evento('familia', F.id, `${g.nome} casou-se com ${cj.nome}`, { faccoes: [F.id], personagem: cj.id }); continue;
    }
    if (!cj || cj.estado !== 'vivo') continue;
    const mae = sexo(g) === 'feminino' ? g : sexo(cj) === 'feminino' ? cj : null, vm = mae && visual(mae);
    if (!mae || vm < FAM.FERTIL[0] || vm > FAM.FERTIL[1] || filhosDe(T, g).filter(x => x.estado === 'vivo').length >= FAM.FILHOS_TETO) continue;
    if (sorte(`nasce/${t}`, g.id) >= 1 - (1 - FAM.NASCE) ** anos) continue;
    const pai = mae === g ? cj : g, usados = new Set(vivos(T, F.id).map(p => p.nome.split(/[ ,]/)[0])), b = nascer(c, F.id, pai, mae, 0, `nasce/${t}/${g.id}`, usados);
    if (!F.npc) c.evento('familia', F.id, `Nasceu ${b.nome}${/, filh[oa] de /.test(b.nome) ? '' : `, ${sexo(b) === 'feminino' ? 'filha' : 'filho'} de ${g.nome}`}`, { faccoes: [F.id], personagem: b.id });
  }
  senhores(c);   // quem morreu este ano já tem sucessor
  for (const r of Object.values(T.relacao ?? {}).filter(r => r.tipo === 'casamento' && r.situacao === 'ativa')) {   // o laço acaba com a morte de um dos cônjuges
    const { de, para } = JSON.parse(r.termos ?? '{}'); if (T.personagem[de]?.estado === 'vivo' && T.personagem[para]?.estado === 'vivo') continue;
    delete T.relacao[r.id]; c.evento('diplomacia', r.a, `Acabou o laço de casamento entre ${T.faccao[r.a]?.nome} e ${T.faccao[r.b]?.nome}: um dos cônjuges morreu`, { faccoes: [r.a, r.b] });
  }
}
