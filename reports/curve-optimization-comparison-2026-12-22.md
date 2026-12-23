# Araçatexas: comparação antes e depois das curvas

**Data:** 22/12/2026\
**GPU:** AMD Radeon Graphics (0x000015E7), ANGLE / Direct3D 11\
**Navegador:** Chrome 159, WebGLRenderer\
**Viewport:** 1346 × 501 CSS px\
**Câmera:** centro mundial (-3218, -684)\
**Amostragem:** 6 segundos por execução, duas repetições por versão e zoom, 32 medições no total.

## Versões comparadas

- **Pré-curvas, d01f444:** pai imediato do commit que introduziu a geometria curva.
- **Curvas, 645dab2:** primeiro commit de curvas identificado no histórico.
- **Main, 1a2219e:** inclui otimizações posteriores de culling.
- **Trabalho atual:** main mais o piloto local de cache estático de ruas, ainda sem commit.

As quatro versões carregaram a mesma base: **150 quadras, 2.178 lotes e 210 vias**. A partir do commit 645dab2, o índice reconhece cinco rotatórias e o renderer ajusta os pontos para formar um anel circular.

## FPS médio (duas repetições)

| Zoom | Pré-curvas | Curvas | Main + culling | Trabalho atual + cache |
|---:|---:|---:|---:|---:|
| 1,12 | 60,0 | 31,0 | 59,7 | 59,9 |
| 0,42 | 60,0 | 30,8 | 58,2 | 59,8 |
| 0,25 | 60,0 | 28,1 | 35,3 | 40,2 |
| 0,20 | 60,0 | 24,8 | 30,0 | 34,1 |

## Regularidade e quantidade de trabalho gráfico

| Zoom | Versão | p95 (ms) | Quadros >33,3 ms | Objetos visíveis | Graphics | Cache (MiB) |
|---:|---|---:|---:|---:|---:|---:|
| 1,12 | Pré-curvas (d01f444) | 17,0 | 0,0% | 599 | 235 | 0,0 |
| 1,12 | Curvas recém-implementadas (645dab2) | 41,7 | 59,5% | 597 | 269 | 0,0 |
| 1,12 | Main com culling (1a2219e) | 16,9 | 0,1% | 322 | 135 | 0,0 |
| 1,12 | Trabalho atual + cache experimental | 16,8 | 0,1% | 322 | 117 | 25,7 |
| 0,42 | Pré-curvas (d01f444) | 16,9 | 0,0% | 849 | 358 | 0,0 |
| 0,42 | Curvas recém-implementadas (645dab2) | 33,6 | 48,5% | 826 | 393 | 0,0 |
| 0,42 | Main com culling (1a2219e) | 25,0 | 1,3% | 493 | 227 | 0,0 |
| 0,42 | Trabalho atual + cache experimental | 16,8 | 0,3% | 493 | 193 | 39,9 |
| 0,25 | Pré-curvas (d01f444) | 16,9 | 0,0% | 1034 | 587 | 0,0 |
| 0,25 | Curvas recém-implementadas (645dab2) | 50,0 | 71,2% | 1022 | 654 | 0,0 |
| 0,25 | Main com culling (1a2219e) | 33,5 | 35,8% | 569 | 420 | 0,0 |
| 0,25 | Trabalho atual + cache experimental | 33,4 | 25,1% | 569 | 386 | 39,9 |
| 0,20 | Pré-curvas (d01f444) | 16,8 | 0,0% | 1427 | 864 | 0,0 |
| 0,20 | Curvas recém-implementadas (645dab2) | 50,1 | 82,3% | 1426 | 955 | 0,0 |
| 0,20 | Main com culling (1a2219e) | 49,9 | 68,7% | 723 | 533 | 0,0 |
| 0,20 | Trabalho atual + cache experimental | 33,5 | 52,7% | 723 | 499 | 39,9 |

## Variação de desempenho entre as etapas

| Zoom | Curvas vs. pré-curvas | Main vs. curvas | Cache vs. main | Atual vs. pré-curvas |
|---:|---:|---:|---:|---:|
| 1,12 | -48,3% | +92,2% | +0,4% | -0,1% |
| 0,42 | -48,6% | +88,9% | +2,7% | -0,3% |
| 0,25 | -53,2% | +25,8% | +13,7% | -33,1% |
| 0,20 | -58,6% | +20,7% | +13,6% | -43,2% |

## O que mudou no código

O commit 645dab2 não altera apenas uma curva. Ele adiciona agrupamento e ajuste circular das rotatórias, interpolação de pontos para suavizar os anéis, preenchimento das junções entre segmentos, máscara geométrica de calçadas e uma camada separada de contorno das vias. O teste A/B mede o impacto deste pacote inteiro, não o custo isolado de uma única chamada ou de uma curva individual.

O commit 1a2219e acrescenta culling com limites visuais dos chunks, reduzindo objetos que ficam ativos fora da área visível. O piloto de trabalho atual acrescenta cache estático de camadas das ruas: borda, asfalto e meio-fio. Esse cache custa memória, chegando perto de 40 MiB nas visões afastadas.
### Efeito mensurável da implementação das curvas

Na passagem de d01f444 para 645dab2, a quantidade de objetos visíveis praticamente não muda, mas o número de objetos Graphics aumenta entre 10% e 15%. Isso é compatível com mais trabalho de geometria: novas junções preenchidas, máscara de calçada e contornos separados. Não prova que toda a perda vem somente da curva em si, porque o commit introduz o pacote inteiro.

| Zoom | Graphics pré-curvas | Graphics após curvas | Aumento de Graphics | Objetos visíveis: variação |
|---:|---:|---:|---:|---:|
| 1,12 | 235 | 269 | 14,5% | -0,3% |
| 0,42 | 358 | 392,5 | 9,6% | -2,8% |
| 0,25 | 587 | 654 | 11,4% | -1,2% |
| 0,2 | 864 | 955 | 10,5% | -0,1% |
### Efeito mensurável do culling e do cache

O culling da main reduziu os objetos visíveis em aproximadamente 40% a 49% e as Graphics em 36% a 50%, comparado ao commit recém-saído das curvas. O cache não muda a quantidade de objetos, mas remove mais Graphics da renderização; o ganho varia conforme o zoom.

| Zoom | Objetos a menos com culling | Graphics a menos com culling | Graphics adicionais a menos com cache |
|---:|---:|---:|---:|
| 1,12 | 46,1% | 49,8% | 13,3% |
| 0,42 | 40,3% | 42,2% | 15,0% |
| 0,25 | 44,3% | 35,8% | 8,1% |
| 0,20 | 49,3% | 44,2% | 6,4% |

## Testes funcionais

| Teste | Pré-curvas | Curvas | Main | Trabalho atual |
|---|---:|---:|---:|---:|
| Build | Passou | Passou | Passou | Passou |
| Streaming | Passou | Passou | Passou | Passou |
| Câmera livre | Passou | Passou | Passou | Passou |
| Paredes | Passou | Passou | Passou | Passou |
| Ownership | Passou | Passou | Passou | Passou |
| Propriedades | Passou | Passou | Passou | Passou |
| Dados (Python) | 31/32 | 31/32 | 31/32 | 31/32 |
| Teste de calçadas | Inconclusivo | Inconclusivo | Inconclusivo | Inconclusivo |

O teste de dados foi executado com Python 3.15: 32 casos por versão, com 31 aprovados e 1 falhando de forma idêntica nas quatro versões. A falha é test_counts_match_the_report: o mapa contém 1.674 lotes marcados como split, enquanto public/data/lot-split-report.json informa novos_terrenos = 0. Essa divergência já existe em d01f444, antes das curvas, portanto não é uma regressão introduzida pelo commit 645dab2. Os demais 31 testes de dados passaram em cada versão. O teste automatizado de calçadas passou na verificação estática, mas a parte de navegador compara as faixas depois de uma espera fixa de apenas 2,5 segundos. Enquanto o streaming ainda adiciona chunks, as contagens mudam e a própria comparação acusa diferenças mesmo com o mesmo spawn. Por isso, essa parte é inconclusiva e não constitui evidência confiável de regressão visual em nenhuma das quatro versões.

## Conclusões

1. **Sua impressão procede.** O pacote de alterações de 645dab2 reduziu o FPS médio em cerca de 48% a 59% em relação ao estado pré-curvas neste cenário.
2. **As otimizações posteriores recuperaram boa parte da perda.** O culling de 1a2219e devolveu o desempenho a quase 60 FPS nos dois zooms mais próximos, mas não resolveu a visão distante.
3. **O cache atual ajuda sobretudo de longe.** No zoom 0,25 e 0,20, melhora a main em cerca de 14%. Nos zooms mais próximos, o navegador já limita o teste a aproximadamente 60 FPS.
4. **Ainda existe uma diferença relevante em visão distante.** Mesmo com o cache, o FPS fica cerca de 33% abaixo da versão pré-curvas no zoom 0,25 e 43% abaixo no zoom 0,20.
5. **Não há motivo para remover as curvas com base neste teste.** A main recupera quase todo o desempenho de perto sem voltar atrás na geometria. O ponto prioritário é investigar o custo de renderização em zoom distante.

## Limitações

Este teste cobre um centro de câmera, quatro níveis de zoom e uma única GPU/navegador. As medições de FPS são feitas após estabilização dos chunks, não durante um percurso longo pela cidade, zoom acelerado, editor ou todas as regiões do mapa. Os resultados são válidos para este cenário e não garantem a mesma performance em outros computadores.

O resultado próximo de 60 FPS está limitado ao teto de atualização observado no teste; portanto, não significa que a versão pré-curvas não pudesse renderizar mais quadros em outro ambiente.

## Arquivos de evidência

- reports/curve-optimization-benchmark-raw-2026-12-22.json
- reports/curve-optimization-comparison-2026-12-22.json
- reports/curve-optimization-tests-2026-12-22.txt
