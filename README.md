# Luz Sob Camouflagem — Mapa interativo

Mapa do mundo do wargame *Luz Sob Camouflagem*, com as províncias de cada facção e seus vassalos.

Abra o `index.html` no navegador (ou o link do GitHub Pages deste repositório). Fronteiras, biblioteca d3 e dados estão embutidos no `index.html`; o relevo fica na pasta `tiles/` (blocos em 4 níveis de zoom, até 8000 px) e o fundo do mar em `mar.webp`; os dois precisam ficar junto do `index.html`.

## O que dá para fazer

- Arrastar e dar zoom de 1× a 12× (roda do mouse, pinça no celular, botões + e −, setas do teclado, tela cheia). O minimapa pode ser clicado ou arrastado.
- Alternar entre três visualizações: facções e vassalos, só facções soberanas, cores originais.
- Buscar província, facção ou cidade e voar até o resultado; destacar o território de uma facção pela legenda.
- Clicar numa província ou cidade para abrir a ficha da facção; duplo clique numa cidade aproxima nela. A trilha no canto (Soberana › Vassalo › Província › Cidade) leva de volta a cada nível.
- No celular: toque seleciona, toque longo mostra a dica, a ficha abre por baixo do mapa.
- Camada de relevo e biomas (botão "Relevo"), com costa, rios e lagos em vetor; os blocos de maior resolução carregam conforme o zoom.
- Camada de cidades e estradas (botão "Cidades e estradas"): 1.131 assentamentos com população, estradas principais, secundárias e trilhas, vaus, pontes e nascentes.
- Nomes sem sobreposição, por prioridade: capital > sede > facção > vassalo > cidade grande > média > pequena > vilarejo.
- Botão "Legenda" com biomas, água, travessias, estradas, povoações e fronteiras; escala e rosa dos ventos.
- O endereço guarda modo, camadas, zoom, centro e seleção: é só copiar o link para compartilhar a vista exata.

A escala supõe 1 unidade do mapa ≈ 2 km (cerca de 14 hab/km² nas terras). Para mudar, altere `KM_UNIDADE` no código.

## Cidades

A população urbana de cada território é 5% da população documentada nas planilhas, distribuída pela regra rank-size. Os nomes seguem o grupo linguístico de cada facção. Vilarejos são rurais e não entram nos 5%.

## Dados

Os números são uma cópia das planilhas das facções em 07/12/2026. Para atualizar, gere o arquivo de novo e substitua o `index.html`.
