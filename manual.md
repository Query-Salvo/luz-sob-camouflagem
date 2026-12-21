# Luz Sob Camouflagem — Manual das mecânicas

Este manual explica como o jogo funciona hoje: o mapa, a economia, as ordens, o turno, a tecnologia, os exércitos, os personagens e a batalha campal. Os números são os da partida inicial. Onde a regra ainda é proposta (não veio das fichas nem do documento do projeto), o texto avisa.

Versão de 20/12/2026.

---

## 1. Visão geral

- É um jogo de estratégia por turnos, no estilo dos jogos da Paradox (Europa Universalis, Crusader Kings), com um mapa de **1.712 províncias** e **77 milhões de habitantes**.
- Há **90 facções**: as **15 dos jogadores**, com ficha própria, e **75 NPCs**, países menores com ficha gerada. Todas seguem as mesmas regras.
- Cada facção tem um **núcleo** (o território que governa direto) e pode ter **vassalos** (58 no total), que pagam tributo.
- Em cada turno você dá ordens, passa o turno, e o jogo faz as contas: produção, impostos, obras, pesquisa, marcha dos exércitos, crescimento da população e envelhecimento dos personagens.
- A **batalha campal** é um modo separado, por enquanto um campo de testes: ainda não está ligada aos exércitos do mapa.

### Onde se joga
- **Pelo link:** https://query-salvo.github.io/luz-sob-camouflagem/. Cada pessoa joga a própria partida, salva no navegador dela.
- **No computador:** com o Node 24, `iniciar.cmd` abre o jogo em http://localhost:4810. A partida fica em `banco/jogo.db`.

---

## 2. A tela do mapa

| Comando | O que faz |
|---|---|
| Seletor de facção (alto, à esquerda) | Escolhe por qual facção você joga. Qualquer facção pode ser escolhida, inclusive NPC |
| **Passar turno** | Executa as ordens e faz as contas do turno |
| **Automático** | Passa um turno a cada 3 segundos, até clicar de novo |
| **Outras facções agem** | Se marcado, as facções sem ordens recebem ordens simples de teste (explorar, construir, pesquisar, recrutar e marchar). Ainda não é uma inteligência artificial |
| **Voltar turno** | Desfaz o último turno (o jogo guarda os últimos turnos) |
| **Tecnologia** | Abre a árvore de tecnologia da facção |
| **Personagens** | Abre a galeria de retratos e o editor |
| **Batalha** | Abre a batalha campal |
| Busca | Acha uma província pelo nome |
| **Legenda** e **Camadas** | Explicam as cores e ligam ou desligam partes do mapa: visão em 3D, árvores, cidades e estradas em 3D, exércitos em grupo |

**Modos de mapa:** Político, Matéria-prima, Prosperidade, Exploração, População, Cultura, Estradas, Cidades e Relevo.

**Três níveis de clique no mapa:**

| Clique | Seleciona | O painel mostra |
|---|---|---|
| 1º | O **país** inteiro (núcleo e vassalos brilham com borda dourada; o resto do mundo escurece) | Governante, tesouro, contas e a lista de domínios com o tributo de cada vassalo |
| 2º (no mesmo país) | O **domínio**: o núcleo ou o vassalo daquela província | População, províncias, cidades, matérias-primas; num vassalo, o governante da ficha dele, o tributo, o comércio cedido, o custo diplomático e o saldo para o suserano |
| 3º (no mesmo domínio) | A **província** | Os dados dela e as ordens |

Clicar em outro país volta ao 1º nível; clicar em outro domínio do mesmo país fica no 2º. Os botões "Ver" do painel também levam a câmera ao país ou domínio. O painel da sua facção, sem nada selecionado, mostra tesouro, lucro, contas, tecnologia e governante.

**Câmera:** arraste para mover, use a roda do mouse para aproximar. De longe, o mapa é visto de cima; de perto, ele inclina e mostra o relevo, as cidades, as estradas e as tropas em 3D.

---

## 3. O mundo

### Províncias
Cada província tem:
- **População**, tirada das fichas (ou estimada, onde não havia ficha).
- **Bioma**: campos, floresta temperada, taiga, deserto, estepe, montanha etc. O bioma decide a fertilidade e a matéria-prima provável.
- **Uma matéria-prima**, a única que ela extrai.
- **Nível de exploração** (1 a 6): o quanto ela tira dessa matéria-prima.
- **Prosperidade** (1 a 10): riqueza local. Mexe nos impostos e no crescimento.
- **Estrada**: principal, secundária, caminho ou nenhuma. Barateia a marcha.
- **Assentamento**: no máximo um tipo por província (capital, sede de vassalo, cidade grande, média, pequena, vilarejo ou nada).
- **Costa e rio**: ajudam a prosperidade e algumas construções. Atravessar rio sem estrada principal custa mais para os exércitos.

Os **ermos** (blocos de alta montanha e geleira) são intransponíveis e não pertencem a ninguém.

### Cidades
São **703**: 26 capitais, 89 sedes de vassalo, 33 cidades grandes, 92 médias e 463 pequenas. Cada uma tem **vagas de produção** para construções.

| Tipo | Vagas de produção | Nível máximo das construções |
|---|---|---|
| Capital de facção | 4 | 3 (Moinho) |
| Sede de vassalo | 3 | 3 |
| Cidade grande | 3 | 3 |
| Cidade média | 2 | 2 (Manufatura) |
| Cidade pequena | 1 | 1 (Guilda) |

---

## 4. Economia

A economia tem dois tipos de bem, ambos com preço: **matéria-prima** (o que a terra dá) e **manufatura** (o que as cidades fabricam). A lista completa, com preços e receitas, está em `economia/Economia.md`, na pasta do projeto.

### 4.1 Matérias-primas (36)
Cada província extrai uma só. Por turno:

> **Unidades = população ÷ 1.000 × 16 × coeficiente de exploração × volume do bem**

- **16** é `PRODUCAO_POR_MIL`, um primitivo da facção.
- **Volume** = √(2 ÷ preço): bens baratos saem em maior quantidade. Grãos (preço 1) têm volume 1,41; ouro (preço 8) tem 0,5.
- A facção recebe o **valor** dessa produção (unidades × preço) como renda.

### 4.2 Nível de exploração
| Nível | Nome | Coeficiente | Custo base | Turnos de obra |
|---|---|---|---|---|
| 1 | Rudimentar | 1,00 | — | — |
| 2 | Organizada | 1,25 | 100 | 1 |
| 3 | Estabelecida | 1,50 | 250 | 2 |
| 4 | Intensiva | 1,80 | 500 | 3 |
| 5 | Avançada | 2,20 | 900 | 4 |
| 6 | Excelência | 2,70 | 1.500 | 5 |

Custo real = custo base × preço do bem ÷ 2,5. Recurso caro custa mais para melhorar.

### 4.3 Prosperidade
| Nível | Nome | Impostos | Crescimento por turno |
|---|---|---|---|
| 1 | Miserável | −30% | −1,0% |
| 2 | Pobre | −20% | −0,5% |
| 3 | Precária | −10% | 0 |
| 4 | Modesta | −5% | +0,2% |
| 5 | Estável | 0 | +0,4% |
| 6 | Próspera | +5% | +0,6% |
| 7 | Rica | +10% | +0,8% |
| 8 | Opulenta | +15% | +1,0% |
| 9 | Florescente | +20% | +1,2% |
| 10 | Joia do reino | +30% | +1,5% |

A prosperidade ainda **não muda sozinha** durante o jogo.

### 4.4 Manufaturas e construções (32 manufaturas)
Cada construção ocupa uma vaga numa cidade e segue uma **receita**: consome insumos e fabrica um produto. Exemplo: a **Forja** transforma minério de ferro e carvão em **Ferro**.

- **1º estágio:** usa só matéria-prima (Forja, Tecelagem, Curtume, Cervejaria...).
- **2º estágio:** usa pelo menos uma manufatura (Armaria usa Ferro e Couro; Destilaria usa Vinho, Cerâmica e Vidro...). Não há 3º estágio.
- Algumas exigem cidade média ou grande, costa (Cordoaria naval) ou cultura (Ateliê de porcelana, só oriental).

| Nível | Nome | Produção por turno | Consumo de insumo | Manutenção | Custo |
|---|---|---|---|---|---|
| 1 | Guilda | 500 | 100% | 5,0% do valor | 4.000 |
| 2 | Manufatura | 1.200 | 95% | 4,5% do valor | 10.000 |
| 3 | Moinho | 2.500 | 90% | 4,0% do valor | 25.000 |

> **Lucro da construção = valor produzido − custo dos insumos − manutenção**

### 4.5 O mercado
- Cada facção tem **um mercado para o núcleo**: a oferta é a soma do que as províncias do núcleo extraem.
- O 1º estágio é atendido primeiro; o que ele fabrica abastece o 2º estágio.
- **Insumo principal** (o primeiro da receita): se o mercado tem só 80% do necessário, a construção produz 80%.
- **Insumos secundários**: o que faltar é importado **25% mais caro** (`PREMIO_IMPORTACAO`).
- A facção ganha nas duas pontas sem contar em dobro: recebe pela matéria-prima extraída, e a construção paga por ela antes de dar lucro.

### 4.6 Construções fixas (ainda proposta)
Paço do governo, Castelo, Muralhas, Mercado, Templo, Porto e Quartel aparecem nas cidades, com efeito descrito (por exemplo, Mercado: +5% no valor da produção). **Os efeitos ainda não entram nas contas.**

---

## 5. As contas do turno

### Rendimentos
| Fonte | Conta |
|---|---|
| **Impostos** | Para cada província do núcleo: população × (centralização + taxa) ÷ 100 × (1 + bônus de prosperidade) |
| **Matérias-primas** | Valor de tudo que o núcleo extrai |
| **Lucro das construções** | Soma do lucro das construções do núcleo |
| **Tributos dos vassalos** | População do vassalo × 0,38 × nível de vassalagem |
| **Comércio dos vassalos** | 25% do valor das matérias-primas dos vassalos |

- **Centralização** = poder da coroa (16) + aptidão administrativa do governante × 0,5 + império × 0,3 + bônus.
- **Taxa** = imposto base (5,4) + aptidão administrativa × 0,2 + bônus.

### Gastos
| Gasto | Conta |
|---|---|
| **Estabilidade** | População do núcleo × 0,2 × (1 − desconto de estabilidade) × (1 + bônus) |
| **Vassalagem** | População dos vassalos × 0,3 × (1 − reputação) × (1 + bônus diplomáticos) |
| **Exército** | Soldados de cada exército × manutenção do tipo de tropa |

> **Lucro = rendimentos − gastos.** O lucro entra no tesouro a cada turno. Se o tesouro fica negativo, aparece um alerta.

Os valores 16; 5,4; 0,38; 0,2 e 0,3 são **primitivos** e podem variar por facção. A documentação completa está em `primitivos/Primitivos.md`.

---

## 6. Ordens

As ordens são dadas no painel da província, do exército ou da tecnologia. Elas **ficam na fila** e são executadas no começo do próximo turno, na ordem em que foram dadas. O custo sai do tesouro nesse momento. Uma ordem pendente pode ser cancelada.

Ao dar a ordem, o jogo já confere se ela vale, contando o dinheiro das ordens que já estão na fila. Se algo mudou até o turno passar (o tesouro acabou, por exemplo), ela é **recusada** e aparece um aviso.

| Ordem | Onde | Custo | Prazo | Limites |
|---|---|---|---|---|
| **Melhorar exploração** | Província sua (núcleo ou vassalo) | Tabela 4.2 | 1 a 5 turnos | Até o nível 6; uma obra por vez na província |
| **Construir** | Cidade do núcleo com vaga livre | 4.000 | 1 turno | Tipo de cidade, costa e cultura exigidos pela receita |
| **Melhorar construção** | Construção do núcleo | 10.000 (nível 2) ou 25.000 (nível 3) | 1 turno | Nível máximo da cidade |
| **Recrutar exército** | Cidade do núcleo | Custo do tipo × soldados | Na hora | Mínimo 100; não passa das reservas |
| **Mover exército** | Exército seu | Grátis | Vários turnos | Só por terra |
| **Pesquisar** | Árvore de tecnologia | Ver seção 8 | Ver seção 8 | 2 pesquisas ao mesmo tempo |

Os prazos de construção (1 turno) e o limite de pesquisas são proposta.

---

## 7. A ordem do turno

Ao passar o turno, as fases rodam nesta ordem:

1. **Ordens:** executa a fila de cada facção e desconta os custos.
2. **Movimento:** os exércitos andam pela rota.
3. **Obras:** as obras que terminam ficam prontas (exploração, construção, melhoria).
4. **Pesquisa:** as pesquisas que terminam aplicam seus bônus.
5. **Tesouro:** calcula as contas (seção 5) e soma o lucro ao tesouro.
6. **População:** cada província cresce (seção 9).
7. **Idade:** os personagens envelhecem.
8. **Validade:** bônus temporários perdem um turno e somem quando acabam.

Depois disso o turno avança, e o histórico guarda população, tesouro, rendimentos, gastos e lucro de cada facção.

---

## 8. Tecnologia

- São **129 tecnologias** em 7 ramos: Militar, Centralização, Diplomacia, Gabinete e ministros, Naval, Governo provincial e Cortes. Vêm da aba "Árvore de tecnologia" do documento do projeto.
- Cada tecnologia exige a anterior do ramo. A **profundidade** vai de 1 a 10.
- **Custo** = população do núcleo × 0,05 × profundidade.
- **Prazo** = 1 + metade da profundidade, arredondada para cima (de 2 a 6 turnos).
- **Duas pesquisas** ao mesmo tempo.
- Custo, prazo e vagas são proposta.

**Efeitos:**
- **Bônus (182):** entram nas contas assim que a pesquisa termina. Exemplos: taxa, centralização, estabilidade, vassalagem, disciplina, marcha e levies.
- **Liberações (37):** destravam unidades, navios, tratados e casus belli. Podem ser pesquisadas, mas **ainda não destravam nada**, porque esses sistemas não existem.
- **Pendentes (5):** ainda sem regra (por exemplo, o fator de manpower, cuja escala na árvore não bate com a das fichas).

As tecnologias que a facção já tinha no começo não somam bônus de novo, porque já estão nos números da ficha.

---

## 9. População

A cada turno, cada província cresce:

> **população × (1 + crescimento da facção + crescimento da prosperidade)**

O crescimento da facção é um primitivo (normalmente **1% por turno**). A prosperidade soma de −1% a +1,5% (tabela 4.3).

---

## 10. Exércitos no mapa

### Recrutar
- Só em cidade do núcleo, a partir de **100 soldados**.
- **Reservas** = 1% da população do núcleo − soldados já em armas.
- Tipos de tropa de terra nas fichas, com custo e manutenção por soldado (exemplo de Calagion):

| Tropa | Recrutamento | Manutenção por turno |
|---|---|---|
| Infantaria leve | 32 | 20 |
| Infantaria pesada | 44 | 28 |
| Cavalaria leve | 48 | 40 |
| Cavalaria pesada | 64 | 56 |

### Marchar
- **Como mandar:** clique num exército seu. Ele fica "mirando": ao passar o mouse sobre o mapa aparece a rota em linha dourada com o número de turnos. Clique na província de destino e a ordem de marcha entra na fila (a linha fica tracejada). A marcha começa quando o turno passa. Dar outro destino troca a ordem; "Parar de mirar" no painel cancela a mira.
- O jogo escolhe sozinho o **caminho mais barato por terra** até o destino.
- **Pontos de movimento por turno** = 4 × marcha da facção ÷ 100 (marcha 100 → 4 pontos).
- Custo para entrar numa província:

| Estrada da província | Custo |
|---|---|
| Nenhuma | 1 |
| Caminho | 0,85 |
| Secundária | 0,7 |
| Principal | 0,5 |
| Atravessar rio (sem estrada principal) | +0,4 |

- O exército sempre anda pelo menos uma província por turno.
- Esses números são proposta: as fichas não definem movimento.

### Atributos militares
O painel mostra disciplina, logística, marcha, esprit de corps, cerco, fortificações, coesão, choque, fogo, iniciativa, manobra e levies. Eles saem dos primitivos, das aptidões do governante e dos bônus de tecnologia. Exemplo: **disciplina** = base (100) + aptidão militar + bônus.

Hoje só a **marcha** tem efeito no mapa. Os outros vão valer quando houver combate no mapa.

### O que os exércitos ainda não fazem
Não lutam no mapa, não sitiam, não embarcam e não mobilizam levies. Os navios ainda não têm sistema.

---

## 11. Personagens e retratos

- **91 personagens**, entre eles os governantes das 90 facções.
- Cada um tem um **retrato em 3D**, pintado à maneira de Giorgio de Chirico: praça vazia, sol baixo e sombras longas.
- **Aparência (DNA):** espécie, idade, rosto, expressão, cabelo e barba, roupas e adereços, marcas e cenário. Tudo pode ser ajustado no editor (botão Personagens).
- **Da ficha para o retrato:** o jogo lê o texto da ficha. O que a ficha não diz vira palpite e aparece com aviso no editor.
- **Envelhecimento:** a cada turno os personagens envelhecem `ANOS_POR_TURNO` anos (hoje 1; aceita fração). O retrato muda com a idade: cabelo branco, rugas, calvície. Cada espécie tem seu ritmo. "Voltar turno" também desfaz a idade.
- **Idade:** Maenar V (21), Tárjan (23) e Aevianor (16) têm idade em documento. A dos outros 12 governantes de jogador é proposta, lida da ficha: aptidões altas com conceito corporal baixo indicam alguém mais velho; corporal e aptidão militar altos, alguém no auge físico (campo `idade_fonte` em `semente/personagens.json`). Os NPCs têm idade sorteada.
- Há várias espécies além de humanos (elfo, meio-elfo, orc, homem-lagarto, salamandri e outras), cada uma com traços próprios.
- A pintura de retratos por IA é opcional e só funciona no computador, com chave da Anthropic. No site ela fica desligada.

### Fichas em Excel
Cada facção de jogador tem ficha em `fichas/`, cada NPC em `fichas/npcs/` e **cada um dos 58 vassalos em `fichas/vassalos/`**, todas no mesmo modelo. Na ficha do vassalo, o laço de vassalagem aparece como gasto: **Tributo ao suserano** e **Comércio repassado ao suserano**; o custo diplomático volta como receita, o **Subsídio diplomático do suserano**, cheio (população × 0,3, sem o desconto de reputação do suserano). Assim o vassalo paga, em termos líquidos, 0,38 × nível − 0,3 por habitante, como nas planilhas antigas, e a maioria fecha perto do zero; a aba Vassalos do suserano tem a mesma linha como receita e um link para a ficha do vassalo. O governante, o rank e as aptidões de cada vassalo são proposta e aparecem no painel do domínio.

---

## 12. Batalha campal

Modo separado, por turnos alternados, inspirado no Pike and Shot. Usa as unidades da árvore e das fichas. Ainda **não lê nem grava a partida**: só pega nomes, cores e governantes.

### 12.1 Escala
- Cada casa tem **100 m**. O campo tem **300 × 300 casas (30 km de lado)**.
- Cada turno equivale a uns **10 minutos**.
- Cada soldado é desenhado: 500 homens são 500 peças. De longe, pontos dentro do bloco da unidade; de perto, peões em pé, e os que caem ficam deitados.
- **Tecla M** ou "Campo inteiro" mostra os 30 km; **Home** volta ao seu exército.

### 12.2 Montar a batalha
| Opção | Escolhas |
|---|---|
| Facções | Qualquer uma das 90, para cada lado |
| Exército | Pique e Tiro; Unidades da árvore; Tropas das fichas; Infantaria de choque; Cavalaria da estepe; Levas e milícia (fraco) |
| Tamanho | Pequena (620 pontos), Média (950) ou Grande (1.350) |
| Tipo | Campo aberto; Atacar trincheiras (o inimigo tem um quinto a menos de tropas, entrincheirado); Defender trincheiras (o contrário) |
| Campo | Planície, Colinas, Bosques, Rio com pontes ou Pântano |
| Distância | Perto (1,5 km, até 24 turnos), Média (4 km, 32 turnos) ou Longe (10 km, 46 turnos) |

### 12.3 Unidades (26 tipos)
Cada unidade tem homens, **pontos de ação (PA)**, armadura (0 a 100), qualidade e capacidades.

| Família | Exemplos | Homens | PA |
|---|---|---|---|
| Infantaria cerrada | Infantaria pesada, Guarda, Alabardeiros, Piqueiros, Piqueiros pesados, Zweihänders | 400–800 | 8 |
| Infantaria de ordem aberta | Infantaria leve, Rodeleiros, Arqueiros longos, Besteiros, Arcabuzeiros, Mosqueteiros, Sapadores | 300–500 | 8–10 |
| Infantaria dispersa | Arqueiros | 300 | 12 |
| Turba | Levas | 800 | 8 |
| Cavalaria | Levas a cavalo, Hussardos, Reiters | 240 | 16–18 |
| Cavalaria couraçada | Homens de armas, Gendarmes | 240 | 16 |
| Cavalaria ligeira e dragões | Cavalaria leve, Arqueiros a cavalo, Arcabuzeiros a cavalo | 240 | 16–20 |
| Artilharia | Falconete, Colubrina, Bombarda | 60–100 | 4–8 |

**Qualidade:** Recruta, Comum, Veterana ou Elite. Muda os testes de coesão e o combate.

**Capacidades:** Pique, Quadrado de piques, Espada, Arma pesada, Lança curta, Quebra-piques, Choque a pé, Lança pesada, Investida, Pistola, Estacas, Pavês e Sapa. O botão **Regras**, na tela da batalha, explica cada uma.

### 12.4 Mover e virar
- Um passo reto custa **4 PA**; na diagonal, 6.
- **Terreno acidentado:** 6 PA para infantaria cerrada e cavalaria.
- **Bosque, pântano e aldeia:** 4 PA para tropa dispersa, 6 para ordem aberta e turba, 8 para as outras. A artilharia não entra.
- **Rio:** intransponível; só se passa pela ponte ou pelo vau.
- **Estrada:** de uma casa de estrada para outra, o passo custa 3 PA em qualquer terreno.
- **Virar:** até 45° de graça uma vez por turno (a tropa ligeira vira quanto quiser); até 90° custa 8 PA; mais que isso gasta o turno.
- **Zona de controle:** a casa logo à frente de uma unidade inimiga formada. Quem entra nela para.
- **Marcha em coluna:** longe (mais de 1 km) de inimigo visto, uma unidade firme e descansada anda o **triplo**. Gasta o turno, não atira e não pode terminar a menos de 800 m do inimigo.
- Unidade **fragmentada** tem metade dos PA.

### 12.5 Visão
Tropa formada é vista até **3 km**. Bosque e aldeia tapam a visão e escondem a infantaria parada.

### 12.6 Tiro
- Cada arma tem alcance curto e longo, em casas. Exemplo: mosquete, 200 m curto e 400 m longo; colubrina, 800 m e 1,6 km.
- As baixas dependem do número de atiradores, da distância, da armadura (que ajuda pouco contra pólvora) e da cobertura do terreno (bosque e aldeia cortam metade).
- A artilharia só atira se não se moveu e não está atrelada.

### 12.7 Carga e corpo a corpo
- Só se carrega inimigo à frente, ao alcance dos PA.
- Algumas cargas são proibidas: artilharia não carrega; infantaria não carrega cavalaria (só o quadrado de piques); tropa dispersa não carrega tropa formada em campo aberto.
- **Pontos de vantagem (PV):** cada lado soma vantagens. Exemplos: Lança pesada +100 em campo aberto; Piques parados +100 contra cavalo; Armadura melhor até +50; Terreno mais alto +25 ou +100; Trincheira +100; Veteranos +35; Elite +70; Recrutas −50.
- **Carga pelo flanco** dá +200 PV, e pela retaguarda também. A vítima ainda perde um nível de coesão.
- No choque só luta quem encosta: infantaria até 500 homens, cavalaria até 250 (valendo 1,5 cada).
- O dano de cada lado é multiplicado por um fator de sorte entre 0,65 e 1,35. **Vence o choque quem causa 20% a mais.**
- **Pique e Tiro:** piqueiro e atirador amigos em casas vizinhas se protegem. No Pike and Shot eles vinham na mesma unidade; aqui são unidades separadas.

### 12.8 Coesão
Quatro estados: **Firme → Abalada → Fragmentada → Em fuga**.
- **Teste:** 2 dados de 6 faces mais modificadores. Passa com **6 ou mais**; se falhar, cai um nível (com resultado muito baixo, pode cair dois).
- Infantaria cerrada ganha +1. Perde 1 ponto: por nível de coesão já perdido; abaixo de 75% do efetivo; de novo abaixo de 50%; com o flanco ameaçado.
- **Qualidade:** a tropa veterana rola de novo os 1, e a elite rola de novo os 1 e 2. A recruta rola de novo os 6.
- A unidade se desfaz sozinha abaixo de uma parte do efetivo: recruta 58%, comum 50%, veterana 42%, elite 36%. Abaixo de 8% ela é dispersada.
- Quem foge faz os amigos ao lado testarem a coesão. O vencedor pode sair em perseguição; a cavalaria couraçada quase sempre persegue.

### 12.9 Vitória
As perdas de cada lado são pesadas pelo valor (pontos) das unidades em fuga ou destruídas.
- Perde quem passa de **60% de perdas**, ou de **40%** com 25 pontos a mais que o adversário.
- No limite de turnos, vence quem perdeu menos; se a diferença for menor que 10 pontos, é empate.

---

## 13. O que ainda não existe

- **Partida compartilhada e login:** cada pessoa joga sozinha, por qualquer facção.
- **Guerra no mapa:** os exércitos marcham, mas não lutam, não sitiam e não embarcam. A batalha campal ainda não está ligada ao mapa.
- **Diplomacia, eventos, marinha e levies.**
- **Efeitos das construções fixas.**
- **Prosperidade dinâmica.**
- **Inteligência artificial:** "Outras facções agem" só dá ordens simples de teste.
- **Comércio entre facções:** a importação usa preço fixo com 25% a mais.

---

## 14. Onde mudar cada número

Para quem edita o jogo (pasta `jogo/`):

| O quê | Onde |
|---|---|
| Movimento, custos de estrada, prazo de obra, pesquisa, anos por turno | `banco/semear.mjs`, lista `REGRA` (tabela `regra`) |
| Primitivos de cada facção | Fichas e `dados/primitivos_fichas.py`; depois `npm run importar` |
| Matérias-primas, manufaturas, receitas e preços | `dados/materias_primas.py`, `dados/manufaturas.py` |
| Contas da economia | `motor/economia.mjs` |
| Ordens | `motor/ordens/` (um arquivo por ordem) |
| Fases do turno | `motor/fases/` e a lista em `motor/turno.mjs` |
| Tecnologia (custo e prazo) | `motor/tecnologia.mjs`; a árvore em `arvore/arvore_tecnologia.json` |
| Unidades da batalha | `motor/batalha/tropas.mjs` |
| Terrenos e campo da batalha | `motor/batalha/campo.mjs` |
| Tiro e corpo a corpo | `motor/batalha/combate.mjs` |
| Ordens, coesão, fuga e vitória da batalha | `motor/batalha/regras.mjs` |
| Exércitos prontos, tamanhos e distâncias | `motor/batalha/montar.mjs` |
