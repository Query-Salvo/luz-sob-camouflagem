# Jogo: mapa interativo e banco de dados

Protótipo local do Luz Sob Camouflagem. Só precisa do Node 24; não instala nenhum pacote.

**Como o jogo funciona:** [`web/manual.md`](web/manual.md) explica todas as mecânicas (mapa, economia, ordens, turno, tecnologia, exércitos, personagens e batalha campal). No jogo, o botão **Manual** abre o mesmo texto.

## Jogar pelo link (site)
https://query-salvo.github.io/luz-sob-camouflagem/ abre o jogo direto no navegador, sem instalar nada. Cada pessoa joga a própria partida, que fica salva no navegador dela (some se ela limpar os dados do site). A pintura de retratos por IA só funciona no computador.

Para atualizar o site depois de mudar o jogo: `npm run publicar -- --enviar`. O script monta uma partida nova no turno 1 (a sua `banco/jogo.db` não vai junto) e manda tudo para o ramo `gh-pages`. Em um ou dois minutos o link mostra a versão nova. Se a partida inicial mudou, quem já jogava começa de novo.

Como funciona: as páginas falam com a partida por `web/js/api.js`. No computador ele pede ao servidor; no site (`web/js/modo.js` com `LOCAL = true`) roda `motor/partida.mjs` no próprio navegador, com o banco de `web/js/local/banco.js` (IndexedDB).

## Para testar no computador (primeira vez)
1. Instale o **Node.js 24 ou mais novo** em https://nodejs.org (a versão "LTS" serve; é só avançar no instalador).
2. Baixe este projeto: no GitHub, botão verde **Code** → **Download ZIP**, e descompacte numa pasta. Quem usa git pode fazer `git clone`.
3. Dê dois cliques em `iniciar.cmd`. Na primeira vez ele cria a partida no turno 1; depois abre o jogo no navegador em http://localhost:4810.
4. A janela preta é o servidor do jogo: deixe aberta enquanto joga e feche para parar.

Cada pessoa joga a própria partida, salva no próprio computador (`banco/jogo.db`). No Mac ou Linux, rode `node banco/semear.mjs` uma vez e depois `node servidor/index.mjs`.

## Abrir
Dê dois cliques em `iniciar.cmd` (ou rode `npm run jogo`) e acesse http://localhost:4810. Feche a janela preta para parar.

| Comando | O que faz |
|---|---|
| `npm run jogo` | Abre o servidor |
| `npm run semear` | Começa uma partida nova no turno 1. A anterior vira uma cópia `.bak.db`. Feche o servidor antes |
| `npm run importar` | Relê o projeto do mapa (`provincias.csv`, `fichas/`, `dados/`) e refaz a semente e as camadas. Depois rode `semear` |
| `npm run teste` | Confere o motor com as 90 fichas (15 de jogadores e 75 de NPCs) e testa ordens, turnos e "voltar turno" |

## Como as peças se ligam

```
projeto do mapa ──importar──▶ semente/ + web/mapa/ ──semear──▶ banco/jogo.db
                                                                    │
navegador ──ordem──▶ servidor/ ──▶ motor/ (contas do turno) ──grava──┘
    ▲                    │
    └── só o que mudou ──┘   (aviso ao vivo)
```

| Pasta | Papel |
|---|---|
| `banco/` | Tabelas (`migracoes/*.sql`) e o único arquivo que fala com o banco (`banco.mjs`) |
| `motor/` | Regras em funções puras, sem banco nem tela. O navegador usa os mesmos arquivos para prever lucros |
| `motor/ordens/` | Uma ordem por arquivo: explorar, construir, melhorar, recrutar, mover, pesquisar |
| `motor/fases/` | O turno em fases: ordens → movimento → obras → pesquisa → tesouro → população → idade dos personagens → validade de bônus |
| `servidor/` | Páginas, API e aviso ao vivo |
| `web/` | O mapa: `desenho.js` (terreno 3D na placa de vídeo), `camera.js` (inclinação e conversão tela ↔ mapa), `camadas.js` (nomes, exércitos, caravanas), `modos.js`, `painel.js` |

O banco separa **regras** (preços, receitas, níveis), **geografia** (não muda) e **estado** (muda todo turno). `foto_turno` guarda o estado antes de cada turno; é o que permite voltar.

## Mapa 3D
- O terreno é uma malha com altura, em blocos que ficam mais finos conforme o zoom. A câmera vê quase de cima de longe e inclina de perto. "Visão em 3D" e "Árvores" ligam e desligam em Camadas.
- As bordas não dependem de pixels: `importar/camadas3d.py` grava a distância de cada ponto até a divisa, a costa e o rio, e a placa de vídeo desenha a linha na hora.
- A altura é gerada: segue a rugosidade do mapa de relevo e as terras negras, mas o formato exato de cada montanha é inventado. Para usar um mapa de alturas próprio, troque o cálculo de `alt` em `camadas3d.py`.
- As camadas somam cerca de 10 MB comprimidas, baixadas uma vez e guardadas pelo navegador. Na memória da placa de vídeo ocupam perto de 120 MB.

## Desempenho
- O jogo abre só com o chão e uma versão leve das camadas (cerca de 3 MB, feita por `importar/leves.py`). As camadas cheias chegam depois, em segundo plano (`operario.js`).
- Cidades, estradas, árvores e tropas em 3D só são montadas no primeiro zoom (`montar`, em `desenho.js`).
- Abaixo do zoom 2,4 cada exército é um losango (`PERTO`, em `camadas.js`). O tamanho das tropas está em `tamanho`, em `tropas3d.js`.
- Os nomes são desenhados uma vez e depois carimbados (`letreiro.js`).
- Em placa lenta, só o fundo perde resolução, e só enquanto o mapa se move. Parado, o mapa anda a 30 quadros por segundo.

## Cidades e estradas em 3D
- Ligam e desligam em Camadas: "Cidades em 3D" e "Estradas em 3D".
- `importar/tracado.py` escolhe o lugar de cada cidade e traça estradas e pontes; o resultado vai para `web/mapa/mapa.json`.
- `montagem.js` monta cada cidade por rank, cultura, construções e terreno; `pecas3d.js` tem as formas, `cidades3d.js` desenha. `estradas3d.js` cuida das estradas e pontes, `glsl.js` do código comum da placa de vídeo.
- O tamanho de cada rank está em `RAIO`, em `montagem.js` e em `tracado.py`: mude nos dois e rode `importar`.

## Unidades em 3D

Cada exército é uma peça 3D no lugar da antiga bandeira. São 35 modelos: 23 já existem na árvore ou nas fichas e 12 são proposta (ver `origem` em `unidades.js`). A vitrine fica em `/unidades.html`, com link em Camadas.

- **Soldado ou grupo:** a caixa "Exércitos em grupo", em Camadas, troca entre uma peça sobre base e uma formação com porta-bandeira. De longe o grupo aparece resumido.
- **Arquivos:** `malha.js` (construtor de peças), `figuras.js` (pessoa, cavalo, armas, navios), `unidades.js` (catálogo e formações), `tropas3d.js` (desenho no mapa), `galeria.js` (vitrine).
- **Unidade nova:** uma linha em `UNIDADES`. `modeloDe` escolhe o modelo pelo nome do tipo da tropa do exército.
- **Limites:** o banco só tem quatro tipos de tropa de terra, então só aparecem no mapa Infantaria leve, Cavalaria leve e Guarda Branca. Os navios ainda não têm sistema próprio. A marcha vai em linha reta de província a província, sem procurar ponte.

## Tecnologia
- As 129 tecnologias vêm de `arvore/arvore_tecnologia.json`. `importar/tecnologias.py` traduz cada efeito escrito para um alvo que o motor soma.
- Uma tecnologia concluída cria linhas em `modificador`, com a fonte `tecnologia XXX-00`. As que a facção já tem no começo não criam, porque o bônus já está nos números da ficha.
- Tipos de efeito: `bonus` (vale nas contas), `libera` (espera o sistema que ele destrava) e `pendente` (fator de manpower, em que a escala da árvore não bate com a das fichas, e o bônus condicional da Aberração Monstruosa).
- Custo, prazo e vagas são proposta minha. Custo = população do núcleo × `PESQUISA_CUSTO` × profundidade. Prazo = 1 + metade da profundidade, arredondada para cima (em `motor/tecnologia.mjs`).
- Mudou a árvore? Rode `importar` e depois `semear`. Partidas em andamento guardam a árvore com que começaram.

## Acrescentar coisas

- **Ordem nova:** crie um arquivo em `motor/ordens/` e some à lista do `index.mjs`.
- **Sistema novo (guerra, diplomacia, eventos):** escreva uma fase em `motor/fases/` e ponha na lista de `motor/turno.mjs`.
- **Tabela nova:** crie `banco/migracoes/005_nome.sql` (nunca edite as anteriores depois de começar a jogar) e some o nome a `ESTADO` em `banco.mjs`. Gravação, aviso ao vivo e "voltar turno" passam a valer para ela.
- **Bônus de tecnologia ou evento:** insira linhas em `modificador` (facção, alvo, valor, fonte, turnos). As contas já somam.
- **Modo de mapa novo:** some um objeto à lista de `web/js/modos.js`.

## O que é proposta minha (tabela `regra`)
As fichas não definem movimento nem tempo de construção. Usei 4 pontos de movimento por turno (× marcha), estradas que barateiam o passo, rio que encarece, e 1 turno por construção. Os valores estão em `banco/semear.mjs`.

## O que ainda não existe
- **Login.** Qualquer pessoa neste computador joga por qualquer facção. O servidor só aceita acesso local; não abra para a internet assim.
- **Combate no mapa.** Exércitos marcham por qualquer terra e não lutam. Não embarcam. As batalhas campais existem como teste separado (veja "Batalha campal").
- **Mobilização de levies, marinha e efeitos das construções fixas.** Tecnologias que liberam unidades, navios, tratados e casus belli podem ser pesquisadas, mas ainda não destravam nada.
- **Prosperidade não muda sozinha**, porque ainda não há regra para isso.
- "Outras facções agem" dá ordens simples de teste. Não é uma inteligência artificial.

## Para jogar online
Troque `banco/banco.mjs` por uma versão PostgreSQL (as funções passam a ser assíncronas), ligue o login e as permissões por facção, e valide a facção pelo login em vez de aceitar a que o navegador manda. O motor e o mapa continuam iguais.

A pasta está no OneDrive. Se aparecer erro de arquivo em uso, guarde o banco fora dela com a variável `JOGO_DB`.

## Retratos
Cada governante tem um retrato em 3D, modelado a partir de atributos e pintado à maneira de Giorgio de Chirico: praça vazia, sol baixo, sombras longas. Aparece no painel da facção e das províncias; o botão "Personagens" abre a galeria e o editor.

- **Aparência (DNA):** `motor/retrato/dna.mjs` define os campos; `catalogos.json` tem todas as opções. Cor, penteado ou cenário novo é uma linha nesse arquivo e já aparece no editor (recarregue a página).
- **Idade:** `motor/retrato/idade.json` tem as curvas de cabelo branco, rugas e calvície, o ritmo de cada espécie e os acontecimentos. A semente do personagem decide quando cada mudança chega, então o resultado é sempre o mesmo. `ANOS_POR_TURNO` (tabela `regra`) muda na galeria e aceita fração.
- **Da ficha para o retrato:** `motor/retrato/ficha.mjs` lê o texto por regras. O que a ficha não diz vira palpite e aparece com aviso no editor. Os padrões por cultura estão em `culturas.json`; as fichas iniciais, em `semente/personagens.json`.
- **Leitura por IA (opcional):** defina a variável de ambiente `ANTHROPIC_API_KEY` antes de abrir o servidor e "Gerar a partir da ficha" passa a usar o Claude (`servidor/ia.mjs`). O texto da ficha é enviado à Anthropic e a chamada é cobrada na sua conta. Sem a chave, ou se a chamada falhar, valem as regras. A chamada real ainda não foi testada.
- **Desenho em 3D:** `web/js/retrato3d/`. `corpo.js` deforma a cabeça e o busto pelos atributos, `pelos.js` faz cabelo, barba e pelagem fio a fio, `trajes.js` as roupas, armaduras, coroas e partes das espécies, `modelos.js` os outros cortes de roupa e adornos de cabeça de cada cultura, `praca.js` os 15 cenários e os adornos da praça (estátuas, manequim, torre, chaminé), `materiais.js` e `luz.js` a luz e a pincelada, `obra.js` junta tudo. Roda num worker (`oficina.js`), sem travar o mapa. `web/js/retrato3d.js` cuida da fila e do que já foi pintado. Sem WebGL2, entra o desenho vetorial antigo (`motor/retrato/svg.mjs`).
- **Expressão e modelos:** os campos `expression`, `clothing_model` e `headgear_model` ficam em "Da pessoa" por padrão, e aí a semente do personagem escolhe. No editor dá para fixar uma das 11 expressões, o corte da roupa ou o modelo do adorno. As expressões estão na tabela `EXPRESSAO` de `corpo.js`; um corte novo é mais uma função na lista da cultura em `modelos.js`.
- **Retratos prontos:** painel e galeria usam as imagens de `web/retrato3d/prontos/`, feitas por `node importar/retratos_prontos.mjs` (uns 90 s, precisa do Edge ou do Chrome). Quando um personagem muda ou passa de faixa de 5 anos, o jogo pinta o novo sozinho e guarda no navegador. Rodar de novo é opcional. Se mudar o desenho, some 1 em `VERSAO` (`web/js/retrato3d.js`) e rode.
- **Base do corpo:** malha, formas de rosto e texturas de pele do MakeHuman, licença CC0 (https://github.com/makehumancommunity/makehuman). `importar/cabecas3d.py` converte para `web/retrato3d/`; só é preciso rodar se quiser refazer a conversão.
- **Pintura por fora:** `renderizador.mjs` define a interface `PortraitRenderer`. `RetratoPintado` usa uma imagem sua, se houver, em `web/retratos/<chave>.png`; a aba "Ficha" mostra o pedido pronto e o nome do arquivo. O estilo de arte do pedido está em `estilo.json`.
- **Pintura automática (opcional):** crie `servidor/pintor.mjs` com `export async function pintar({ pedido, semente })` devolvendo os bytes do PNG.
- **Histórico:** as aparências antigas saem de `foto_turno`, por isso "Voltar turno" também desfaz a idade.

## NPCs

As 75 facções NPC têm `faccao.npc = 1` e usam as mesmas regras dos jogadores. Uma partida antiga ganha os NPCs sozinha quando o servidor abre (`completar`, em `banco/semear.mjs`), inclusive nos turnos guardados para "voltar turno". De longe, o exército de NPC aparece como um losango na cor do país; de perto, como tropa 3D. Elas só agem com "Outras facções agem", que ainda não é uma inteligência artificial.

## Batalha campal (teste)
Botão "Batalha" no alto do mapa, ou http://localhost:4810/batalha.html. Turnos alternados num campo isométrico, com regras no espírito do Pike and Shot e as unidades do jogo. Não lê nem grava a partida, só pega nomes, cores e governantes.

- **Números de cada unidade:** `motor/batalha/tropas.mjs` (homens, pontos de ação, armadura, qualidade, custo, arma e capacidades). Mudar ali já vale na próxima batalha.
- **Terrenos e geração do campo:** `motor/batalha/campo.mjs`. **Contas de tiro e combate:** `combate.mjs`. **Ordens, coesão, fuga e vitória:** `regras.mjs`. **Exércitos prontos e posicionamento:** `montar.mjs`. **Adversário:** `ia.mjs`.
- **Escala:** cada casa tem 100 m e o campo tem 300 × 300 casas (30 km de lado). Cada turno equivale a uns 10 minutos. A batalha começa no meio. A opção "Distância" põe as linhas a 1,5 km, 4 km ou 10 km uma da outra, e o limite de turnos acompanha (24, 32 ou 46). Tropa formada só é vista até 3 km.
- **Marcha e estradas:** longe (mais de 1 km) de inimigo visto, uma unidade firme e descansada pode marchar em coluna e andar o triplo. Isso gasta o turno, não deixa atirar e não pode terminar a menos de 800 m do inimigo. Entre duas casas de estrada o passo custa 3 pontos em vez de 4.
- **Desenho:** abstrato, como um mapa: cores chapadas com bordas lisas em qualquer aproximação, curvas de nível a cada 25 m, símbolos de lavoura, pântano, pedra e bosque. Cada soldado é uma peça: 500 homens são 500 peças. De longe cada um é um ponto dentro do bloco da unidade; de perto (`PERTO` em `cena.js`) viram peões em pé, e os que caem ficam deitados no chão. Tecla M ou "Campo inteiro" mostra os 30 km; Home volta ao seu exército.
- **Tela:** `web/js/batalha/`. `cena.js` desenha o campo e os soldados, `cenario.js` tem as peças (peões, cavalos, canhões, árvores, casas) e a formação de cada tipo, `teatro.js` encena o que as regras devolvem, `main.js` cuida de ordens e painéis, `montagem.js` das janelas.
- **Adaptação minha:** no Pike and Shot pique e tiro vêm na mesma unidade. Aqui são unidades separadas, então um piqueiro e um atirador em casas vizinhas se protegem.
- **Ainda fora:** tecnologias, generais, ligação com os exércitos do mapa e cerco.
