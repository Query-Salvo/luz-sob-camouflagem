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
| **Comparar** | Tabela de todas as facções, como o "ledger" dos jogos da Paradox. Mostra províncias, população, rendimentos, lucro, tesouro, homens em armas, reputação, tecnologias e a relação com você. Clique no título da coluna para ordenar e no nome para ver o país. Tem busca e filtros (jogadores, NPCs, com relação com você) |
| **?** | Lista os atalhos do teclado |
| **Batalha** | Abre a batalha campal (em telas menores, fica em Camadas) |
| Números do alto | Tesouro, lucro, ordens do turno, reputação, homens em armas e população. Passe o mouse para ver a conta; clique para abrir a aba do painel onde ela está |
| **Alertas** (abaixo do alto) | O que pede atenção, do mais urgente (vermelho) ao menos (amarelo, claro): propostas esperando resposta, guerras com placar, exércitos inimigos nas suas terras, províncias ocupadas, cercos, tesouro negativo ou prejuízo, falta de herdeiro, regência, reputação baixa, nenhuma pesquisa em curso, levas por convocar em guerra e cidades com vagas para construir. Clique para ir até lá; o × oculta aquele tipo de alerta (o botão "ocultos" traz todos de volta) |
| **Resumo** (lateral) | Seus exércitos (tamanho, onde estão, se marcham ou sitiam), obras, pesquisa, governante e herdeiro, e as ordens do turno. Clique para ir até cada um. As caixas da lateral lembram se estavam abertas |
| Busca | Acha uma província pelo nome |
| **Legenda** e **Camadas** | Explicam as cores e ligam ou desligam partes do mapa: visão em 3D, árvores, cidades e estradas em 3D, exércitos em grupo |
| **Relações entre facções** | Lista todas as guerras, vassalagens, alianças, rivalidades, acordos comerciais e propostas. Clicar num nome leva ao país |

**Modos de mapa:** Político (província ocupada aparece misturada com a cor de quem ocupa), Diplomacia (cada país pintado pela relação com a sua facção), Guerra (seu território, o que perdeu, o que tomou, o inimigo e o que está sob cerco), Matéria-prima, Prosperidade, Exploração, População, Cultura, Estradas, Cidades e Relevo.

**Três níveis de clique no mapa:**

| Clique | Seleciona | O painel mostra |
|---|---|---|
| 1º | O **país** inteiro (núcleo e vassalos brilham com borda dourada; o resto do mundo escurece) | Governante, tesouro, contas e a lista de domínios com o tributo de cada vassalo |
| 2º (no mesmo país) | O **domínio**: o núcleo ou o vassalo daquela província | População, províncias, cidades, matérias-primas; num vassalo, o governante da ficha dele, o tributo, o comércio cedido, o custo diplomático e o saldo para o suserano |
| 3º (no mesmo domínio) | A **província** | Os dados dela e as ordens |

Clicar em outro país volta ao 1º nível; clicar em outro domínio do mesmo país fica no 2º. Os botões "Ver" do painel também levam a câmera ao país ou domínio. O painel da sua facção, sem nada selecionado, mostra tesouro, lucro, contas, tecnologia e governante.

**Painel do país em abas:** Resumo (ordens, estado, tesouro, contas e pesquisa), Domínios (núcleo, vassalos e obras), Diplomacia, Militar (atributos, levas e exércitos) e Corte (família, árvore e personagens). O número na aba conta o que pede atenção ali; "!" é urgente. A aba escolhida vale para todos os países. O botão **←** volta ao painel anterior. Termos sublinhados com pontinhos têm explicação ao passar o mouse.

**Diário:** filtros Tudo, Meus, Guerra, Diplomacia, Corte e Economia; o botão ⤢ amplia. Clicar num acontecimento leva à província, ao país, ao retrato ou à tecnologia.

**Atalhos do teclado:** 1 a 9 e 0 trocam o modo de mapa; F ou Home, a sua facção; T, tecnologia; P, personagens; C, comparar; Backspace, painel anterior; Esc fecha; setas movem o mapa; + e − aproximam; Shift + Enter passa o turno; ? mostra a lista.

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

### 4.6 Construções fixas (proposta)
Vêm prontas com a cidade, conforme o rank (não se constroem). Só valem em cidade do **núcleo** que **não esteja ocupada**.

| Construção | Efeito | Manutenção |
|---|---|---|
| Paço do governo | +3 de centralização; −10% no custo de estabilidade da facção (vale uma vez) | 30 |
| Castelo | Cerco 50% mais longo; +5 de Fortificações contra quem sitia ali | 20 |
| Muralhas | Cerco 25% mais longo | 10 |
| Mercado | +5% no valor das matérias-primas da província | 5 |
| Templo | −5% no custo de estabilidade da população da província | 10 |
| Quartel | +10% nas reservas da facção (vale uma vez); recrutar ali custa 10% menos | 20 |
| Porto | Ainda sem efeito: não há exportação nem estaleiro | 10 |

O "+1% de acesso a mercado" do Mercado também espera o sistema de comércio. As fichas das facções não incluem esses efeitos; por isso os números do jogo ficam um pouco acima dos da ficha.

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
| **Acordos comerciais** | Para cada acordo: 50% do valor das matérias-primas do parceiro (seção 10A) |
| **Tributo de facções vassalas** | Para cada facção vassala: população do núcleo dela × 0,38 |
| **Subsídio do suserano** | Se a facção é vassala de outra: população do núcleo × 0,3, cheio |

- **Centralização** = poder da coroa (16) + aptidão administrativa do governante × 0,5 + império × 0,3 + bônus.
- **Taxa** = imposto base (5,4) + aptidão administrativa × 0,2 + bônus.

### Gastos
| Gasto | Conta |
|---|---|
| **Estabilidade** | População do núcleo × 0,2 × (1 − desconto de estabilidade) × (1 + bônus) |
| **Vassalagem** | População dos vassalos × 0,3 × (1 − reputação) × (1 + bônus diplomáticos) |
| **Construções fixas** | Soma da manutenção das fixas das cidades livres do núcleo (seção 4.6) |
| **Diplomacia com facções** | Soma do custo de cada relação (seção 10A) e, para cada facção vassala, população dela × 0,3 × (1 − reputação) × (1 + bônus diplomáticos) |
| **Tributo ao suserano** | Se a facção é vassala de outra: população do núcleo × 0,38 |
| **Exércitos e levas** | Soldados de cada exército × manutenção do tipo de tropa; levas convocadas × manutenção de milícia (16 por infante, 32 por cavaleiro) |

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
| **Diplomacia** | Painel de outro país (1º clique) | Grátis; a relação custa por turno | No próximo turno | Seção 10A |
| **Convocar as levas** | Painel da sua facção, seção Levas | Grátis; manutenção por turno | No próximo turno | Seção 10 |
| **Desmobilizar levas** | Painel de um exército de levas | Grátis | No próximo turno | Só levas |

Os prazos de construção (1 turno) e o limite de pesquisas são proposta.

---

## 7. A ordem do turno

Ao passar o turno, as fases rodam nesta ordem:

1. **Ordens:** executa a fila de cada facção e desconta os custos.
2. **Diplomacia:** as facções NPC respondem às propostas; propostas sem resposta há 3 turnos caducam.
3. **Estratégia dos NPCs:** os NPCs em guerra decidem convocar, defender ou atacar (seção 10B).
4. **Movimento:** os exércitos andam pela rota. Quem entra numa província com exército inimigo para ali.
5. **Combate:** exércitos de facções em guerra na mesma província lutam (seção 10B).
6. **Cerco:** exército parado em terra inimiga sem defensores avança o cerco e, ao completar, ocupa a província.
7. **Obras:** as obras que terminam ficam prontas (exploração, construção, melhoria).
8. **Pesquisa:** as pesquisas que terminam aplicam seus bônus.
9. **Tesouro:** calcula as contas (seção 5) e soma o lucro ao tesouro.
10. **População:** cada província cresce (seção 9).
11. **Idade:** os personagens envelhecem.
12. **Validade:** bônus temporários perdem um turno e somem quando acabam.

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
- **Liberações (37):** só **acrescentam** coisas novas; nada do que já existe fica travado. Já funcionam:
  - **Tropas especiais** (Militar): Alabardeiros, Rodeleiros, Zweihänders, Piqueiros, Piqueiros pesados, Arqueiros, Arqueiros longos, Besteiros, Homens de armas e Gendarmes aparecem em "Recrutar" quando a tecnologia é concluída. Custo, manutenção e força = os da tropa-base da ficha (infantaria leve ou pesada, cavalaria pesada) × o valor da unidade na batalha campal por homem, dividido pelo da tropa-base (por exemplo, Gendarmes ×1,61 da cavalaria pesada). Proposta, em `motor/unidades.mjs`.
  - **Casus belli** (Diplomacia): Disputa fronteiriça (fazem fronteira), Diferença cultural (capitais de culturas diferentes) e Direito de conquista (qualquer alvo). Com casus belli, declarar guerra custa 1 ponto de reputação em vez de 5. O painel da outra facção diz qual vale.
  - **Presentes diplomáticos:** ouro do seu tesouro para outra facção; cada 5% da renda de um turno dela vale 1 ponto de reputação, até 3 por presente.
  - **Anexatio:** anexa um vassalo de domínio ao núcleo por população × 0,5. As províncias deixam de pagar tributo e custo de vassalagem e passam a pagar imposto e contar nas levas.
  - **Demanda por submissão:** novo termo de paz, que faz o derrotado virar vassalo da sua facção. Pede vantagem 4 (província ocupada vale 1, capital 3) e custa 3 pontos de reputação. O NPC aceita com essa desvantagem.
  - **Ainda sem efeito**, porque o sistema não existe: navios (Naval), Embargo, Carta de corso, Estado pirata, Tratados, Estados clientes, Ligas defensivas, Tratado de livre comércio, casus belli religioso e de purificação (não há religião no jogo), Feiticeiro, Aberração monstruosa e Astrólogo. "Cavalaria leve" e "Sargentaria" liberam o que todos já têm.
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

### Levas (milícia)
- **Quantas:** infantaria = população do núcleo × 0,0122 × (1 + bônus de levies) + população dos vassalos × 0,01; cavalaria = núcleo × 0,0018 × (1 + bônus de levies e de cavalaria) + vassalos × 0,003. São os primitivos MIL_INF_HAB, MIL_CAV_HAB, LEVY_INF_VASSALO e LEVY_CAV_VASSALO, os mesmos da aba Levies das fichas.
- **Convocar as levas** (seção Levas do painel da sua facção): você escolhe quantos homens de infantaria e de cavalaria convocar, até o que resta, no mínimo 100 no total ("Tudo" preenche o máximo). O painel mostra a manutenção enquanto você digita. No próximo turno eles se reúnem na capital como "Levas de infantaria" (infantaria leve) e "Levas de cavalaria" (cavalaria leve). Se já houver levas paradas na capital, os homens novos se juntam a elas. Dá para convocar aos poucos, várias vezes.
- **Custo:** nada na hora; enquanto estiverem convocadas, 16 por infante e 32 por cavaleiro por turno (MANUT_MIL_INF e MANUT_MIL_CAV). É caro: todas as levas de Calagion juntas custariam cerca de 2,7 milhões por turno.
- Levas **não gastam as reservas** do exército regular e marcham como qualquer exército.
- **Desmobilizar:** no painel do exército de levas. Os homens voltam para casa e podem ser convocados de novo.

### Atributos militares
O painel mostra disciplina, logística, marcha, esprit de corps, cerco, fortificações, coesão, choque, fogo, iniciativa e manobra. Eles saem dos primitivos, das aptidões do governante e dos bônus de tecnologia. Exemplo: **disciplina** = base (100) + aptidão militar + bônus.

No mapa, a **marcha** dá a velocidade; **disciplina**, **esprit de corps** e a média de **choque, fogo e manobra** multiplicam a força nas batalhas; **cerco** e **fortificações** decidem a duração dos cercos. Logística, coesão e iniciativa ainda não pesam no mapa.

### O que os exércitos ainda não fazem
Ainda não embarcam e não têm general. Os navios ainda não têm sistema. Combate e cerco estão na seção 10B.

---

## 10A. Diplomacia

Cada par de facções pode ter estas relações. Todas aparecem no painel do país (seção **Diplomacia**), no modo de mapa **Diplomacia** e na caixa **Relações entre facções**.

| Relação | Como começa | Como acaba | Custo por turno |
|---|---|---|---|
| **Vassalagem** (uma facção vassala de outra) | Uma propõe: "Exigir vassalagem" ou "Oferecer-se como vassalo"; a outra aceita | O suserano liberta; o vassalo só sai declarando guerra | Mesma conta dos vassalos de domínio: o suserano recebe 0,38 por habitante do núcleo do vassalo e paga 0,3 × (1 − reputação); o vassalo paga o tributo e recebe o subsídio cheio |
| **Guerra** | Declarada, vale sozinha | Paz proposta e aceita | 0,04 por habitante do núcleo, para os dois lados |
| **Aliança** | Proposta e aceita | Qualquer lado rompe | 0,03 por habitante, cada lado |
| **Aliança defensiva** | Proposta e aceita | Qualquer lado rompe | 0,015 por habitante, cada lado |
| **Rivalidade** | Declarada, vale sozinha | Quem declarou desfaz | 0,01 por habitante, só quem declarou |
| **Acordo comercial** | Proposto e aceito | Qualquer lado rompe; a guerra também rompe | 0,005 por habitante, cada lado; rende 50% do valor das matérias-primas do parceiro. Compensa mais para quem é menor que o parceiro |
| **Casamento real** | Proposto (um solteiro adulto de cada corte) e aceito | Morte de um dos cônjuges | Nenhum |

- "Por habitante" é a população do **núcleo** de quem paga, com o mesmo desconto da vassalagem: × (1 − reputação) × (1 + bônus diplomáticos). O painel mostra quanto cada relação custaria antes de você agir.
- **Ordens:** clique no país da outra facção (1º clique). A seção "Sua diplomacia com…" tem os botões. A ordem vale quando o turno passa e pode ser cancelada antes.
- **Propostas:** a facção que recebe aceita ou recusa no painel dela. Uma **NPC** responde no mesmo turno: aceita comércio, alianças e paz de quem não é seu rival, aceita vassalos e nunca vira vassala. Proposta sem resposta caduca em 3 turnos.
- **Reputação (dinâmica, proposta):** a da ficha é a base. Ela barateia toda a diplomacia (× (1 − reputação)) e, abaixo de −10%, os NPCs recusam aliança, aliança defensiva e comércio.
  - Declarar guerra: −5 pontos (−2 contra um rival; −10 a mais se o alvo é o seu suserano).
  - Romper aliança −5, aliança defensiva −3, acordo comercial −1.
  - Tomar províncias na paz: −1 por província.
  - Libertar um vassalo: +2. Firmar aliança, defensiva ou comércio: +0,5 para cada lado.
  - A cada turno, volta 5% do caminho até a base. Fica entre −50% e +50%. Os números ficam em `motor/reputacao.mjs`.
- **Casamento real (proposta):** fica em "Sua diplomacia com…".
  - Escolha um solteiro adulto (16 anos ou mais) de cada corte.
  - Quem não governa vai viver na corte do outro. Se nenhum dos dois governa, vai o da corte que recebeu a proposta. Dois governantes não se casam.
  - Cada lado ganha +1 ponto de reputação.
  - O laço aparece nas relações. Declarar guerra a uma facção com quem há laço de sangue custa −3 pontos a mais.
  - Um NPC não entrega o próprio herdeiro, e o diário diz por que recusou.
- **Paz:** três termos. **Branca:** cada um fica com o que é seu. **Exigindo:** quem propõe leva as províncias do outro que ocupa. **Cedendo:** quem propõe entrega as suas que o outro ocupa. Capitais nunca se cedem. Na paz, todas as outras ocupações entre os dois voltam ao dono. Um NPC aceita a paz branca se não estiver ganhando por mais de 1, aceita ceder sempre e só aceita entregar províncias se estiver perdendo por 2 ou mais. Nessa conta, a capital ocupada vale 3 províncias.
- **Chamado às armas:** quem declara guerra puxa os próprios aliados plenos e vassalos; do outro lado entram os aliados (plenos e defensivos), o suserano e os vassalos de quem foi atacado. Ninguém entra contra um aliado seu nem contra o próprio suserano ou vassalo. Cada par em guerra é uma relação separada, e cada um custa.
- **Regras:** não se declara guerra a um aliado (rompa antes) nem ao próprio vassalo (liberte antes). Rivais não se aliam. Guerra rompe acordos comerciais e propostas pendentes entre os dois. Um vassalo que declara guerra ao suserano sai da vassalagem.
- Os vassalos de domínio (seção 5) continuam como antes; a vassalagem entre facções é outra coisa, para quando um jogador ou NPC inteiro se submete a outro.
- Os custos e a renda do comércio são **proposta**: ficam na tabela `regra` (DIP_ALIANCA, DIP_DEFENSIVA, DIP_COMERCIO, RENDA_COMERCIO, DIP_RIVAL, DIP_GUERRA, TURNOS_PROPOSTA).

---

## 10B. Guerra no mapa

- **Encontro:** um exército que entra numa província com exército de facção em guerra com a sua para ali, mesmo que a rota continue.
- **Batalha:** cada lado soma a força dos seus exércitos: homens × qualidade da tropa × disciplina/100 × (choque + fogo + manobra)/300 × esprit/100. Qualidade: infantaria leve 1; infantaria pesada 1,35; cavalaria leve 1,4; cavalaria pesada 1,8; **levas valem 60%** do mesmo tipo regular. Quem luta na própria terra tem +15%. Cada lado tira um fator de sorte entre 0,8 e 1,2, repetível: voltar e repetir o turno dá o mesmo resultado.
- **Lados:** a facção mais forte presente contra todas as que estão em guerra com ela; quem é inimigo dos inimigos dela, e não dela, luta junto.
- **Baixas:** o vencido perde de 22% a 42% (mais quanto maior a diferença de força), o vencedor de 3% a 12%. Os mortos saem da população do núcleo da facção, então levas mortas não voltam a ser convocáveis.
- **Recuo:** o vencido recua para um vizinho sem inimigo, de preferência sob seu controle. Sem para onde ir, o exército é destruído. Exércitos com menos de 50 homens se dissolvem.
- **Cerco:** um exército de pelo menos 500 homens, **parado** (sem rota) numa província controlada por quem está em guerra com ele, e sem defensores, avança o cerco a cada turno: Cerco de quem ataca ÷ Fortificações de quem defende (cerca de 1 por turno). Precisa de: 1 sem cidade; 2 em cidade pequena ou média; 3 em cidade grande ou sede de vassalo; 4 numa capital; × 1,25 com muralhas; × 1,5 com castelo. Se o exército sai, o cerco volta a zero.
- **Ocupação:** completo o cerco, a província passa a ser controlada por quem a tomou. **Ocupada não paga imposto, não produz e não manda tributo ao dono.** O dono (ou um aliado dele) a retoma da mesma forma, com outro cerco.
- O painel da província mostra a ocupação, o cerco em curso e a defesa; o da facção mostra o placar de cada guerra e os botões de paz.
- **NPCs:** a cada turno de guerra, um NPC:
  - convoca levas até onde o caixa aguenta: 80% do lucro sem as levas mais um sexto do tesouro. Se o dinheiro aperta, dispensa parte delas;
  - defende primeiro: vai à província própria ocupada, sitiada ou invadida (a capital antes das outras) se tiver 10% mais força que os inimigos ali e ao redor; senão, junta tudo na capital;
  - sem ameaça, ataca: marcha com todos os exércitos para a província inimiga mais próxima onde tenha 30% mais força, e fica ali sitiando;
  - não convoca levas com a capital ocupada, sitiada ou invadida;
  - em paz, desmobiliza as levas e traz os regulares para casa.
- **Paz proposta pelo NPC:** a partir do 4º turno de guerra e a cada 3 turnos, contra cada inimigo. O NPC compara as províncias ocupadas de cada lado, com a capital valendo 3:
  - perdendo por 2 ou mais, propõe ceder o que perdeu (ou paz branca, se só perdeu a capital);
  - ganhando por 2 ou mais, continua a guerra até o 8º turno e então exige as províncias que ocupa;
  - empatado (diferença de até 1), propõe paz branca a partir do 12º turno;
  - com o tesouro negativo, propõe logo o que o placar permitir.
  A proposta aparece no seu painel de diplomacia e caduca em 3 turnos. Os NPCs não declaram guerra.
- Os números desta seção são **proposta**. Ficam em `motor/guerra.mjs` e `motor/npc.mjs`.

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

### 11.1 Família e sucessão (proposta)
Números em `FAM` (`motor/familia.mjs`).
- **Família inicial:** cada governante ganha uma família coerente com a idade e a espécie:
  - cônjuge, com 85% de chance se tiver 20 anos ou mais;
  - de 0 a 3 filhos, nascidos enquanto a mãe tinha de 18 a 42 anos;
  - de 0 a 2 irmãos.
- **De onde vêm os traços:**
  - nomes da cultura e sobrenome da casa;
  - pele, cabelo e olhos herdados dos pais;
  - aptidões dos filhos: média dos pais ± 2.
- **A cada ano:**
  - **morte:** a chance anual é 0,3% + 0,03% × e^((idade aparente − 30) ÷ 8,5). Isso dá cerca de 1% aos 50 anos, 4% aos 60 e 13% aos 70. Elfos e outras espécies lentas usam a idade aparente;
  - **nascimento:** 25% de chance por ano enquanto a mãe tiver de 18 a 42 anos, com no máximo 6 filhos vivos;
  - **casamento:** governante adulto sem cônjuge vivo casa-se com 30% de chance por ano.
- **Sucessão:** quando o governante morre, assume o primeiro desta ordem:
  - o filho ou a filha mais velhos;
  - depois os irmãos;
  - depois o cônjuge.

  Quem assume passa à facção as suas próprias aptidões: militar, diplomacia, administração, lógica, retórica, escolástica, élan, magonia, império e corporal.
- **Regência:** um herdeiro com menos de 16 anos governa sob regência do pai ou da mãe. Enquanto isso valem as aptidões do regente. Se não há regente, o menor governa com −2 em tudo.
- **Crise de sucessão:** sem nenhum herdeiro, assume um parente distante com aptidões medianas, e cada vassalo de domínio tem 25% de chance de se separar.
- **Senhores dos vassalos:**
  - cada um dos 58 domínios vassalos tem um senhor com retrato;
  - o primeiro vem da ficha do vassalo: nome, título e aptidões. Como as fichas repetem primeiros nomes, o domínio vira o nome da casa, por exemplo Lothar de Margra;
  - quando o senhor morre, um parente da mesma casa assume;
  - o retrato aparece no painel do domínio.
- **Painel da facção:**
  - Família: governante, regente, cônjuge e linha de sucessão;
  - Árvore da família;
  - Personagens da facção: governante, família, senhores dos vassalos e outros.
- **Diário:** os jogadores veem mortes, nascimentos, casamentos e sucessões; dos NPCs aparecem só as sucessões.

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
- **Guerra:** a batalha no mapa é automática; a batalha campal ainda não está ligada a ela. Não há generais, embarque, cansaço de guerra nem indenização em dinheiro. Os NPCs movem exércitos e propõem a paz, mas não declaram guerra.
- **Eventos e marinha.**
- **Porto e acesso a mercado** das construções fixas.
- **Liberações da árvore** que dependem de navios, religião, pirataria ou ministros (seção 8).
- **Prosperidade dinâmica.**
- **Inteligência artificial:** "Outras facções agem" só dá ordens simples de teste.
- **Comércio entre facções:** a importação usa preço fixo com 25% a mais.

---

## 14. Onde mudar cada número

Para quem edita o jogo (pasta `jogo/`):

| O quê | Onde |
|---|---|
| Movimento, custos de estrada, prazo de obra, pesquisa, anos por turno, custos da diplomacia | `banco/semear.mjs`, lista `REGRA` (tabela `regra`) |
| Primitivos de cada facção | Fichas e `dados/primitivos_fichas.py`; depois `npm run importar` |
| Matérias-primas, manufaturas, receitas e preços | `dados/materias_primas.py`, `dados/manufaturas.py` |
| Contas da economia | `motor/economia.mjs` |
| Regras da diplomacia (chamado às armas, resposta dos NPCs) | `motor/diplomacia.mjs` |
| Combate, cerco e ocupação | `motor/guerra.mjs` |
| Construções fixas | `motor/economia.mjs`, constante `FIXA` |
| Reputação dinâmica | `motor/reputacao.mjs` |
| Tropas especiais da árvore | `motor/unidades.mjs` |
| Casus belli e submissão | `motor/diplomacia.mjs` |
| Estratégia militar dos NPCs | `motor/npc.mjs` |
| Ordens | `motor/ordens/` (um arquivo por ordem) |
| Fases do turno | `motor/fases/` e a lista em `motor/turno.mjs` |
| Tecnologia (custo e prazo) | `motor/tecnologia.mjs`; a árvore em `arvore/arvore_tecnologia.json` |
| Unidades da batalha | `motor/batalha/tropas.mjs` |
| Terrenos e campo da batalha | `motor/batalha/campo.mjs` |
| Tiro e corpo a corpo | `motor/batalha/combate.mjs` |
| Ordens, coesão, fuga e vitória da batalha | `motor/batalha/regras.mjs` |
| Exércitos prontos, tamanhos e distâncias | `motor/batalha/montar.mjs` |
