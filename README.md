# Luz Sob Camouflagem — Mapa interativo

Mapa do mundo do wargame *Luz Sob Camouflagem*, com as províncias de cada facção e seus vassalos.

Abra o `index.html` no navegador (ou o link do GitHub Pages deste repositório). Fronteiras, biblioteca d3 e dados estão embutidos no `index.html`; o relevo fica na pasta `tiles/` (blocos em 4 níveis de zoom, até 8000 px) e a máscara de costa em `terra_mascara.png`; os dois precisam ficar junto do `index.html`.

## O que dá para fazer

- Arrastar e dar zoom (roda do mouse depois de clicar no mapa, duplo clique, botões + e −, tela cheia).
- Alternar entre três visualizações: facções e vassalos, só facções soberanas, cores originais.
- Buscar província ou facção e destacar o território de uma facção pela legenda.
- Clicar numa província para ver o dono e os números da facção.
- Camada de relevo e biomas (botão "Relevo"), com rios em vetor, lagos e montanhas; os blocos de maior resolução carregam conforme o zoom.
- Camada de cidades e estradas (botão "Cidades e estradas"): 1.131 assentamentos com população, estradas em três níveis, vaus, pontes e nascentes. Os nomes aparecem conforme o zoom; passar o mouse mostra a população, e clicar abre o território.

## Cidades

A população urbana de cada território é 5% da população documentada nas planilhas, distribuída pela regra rank-size. Os nomes seguem o grupo linguístico de cada facção. Vilarejos são rurais e não entram nos 5%.

## Dados

Os números são uma cópia das planilhas das facções em 07/12/2026. Para atualizar, gere o arquivo de novo e substitua o `index.html`.
