# Registro técnico — otimização de renderização e chunks

> **Data de consolidação:** 20/12/2026
> **Branch:** `main`
> **Arquivo principal:** `src/scenes/WorldChunkManager.js`
> **Gerenciador de LOD:** `src/scenes/WorldLODManager.js`
> **Escopo:** desempenho de renderização, descarte visual, limites de desenho e validação automatizada.

## 1. Resumo executivo

O Araçatexas já possuía gerenciamento de chunks antes desta rodada. O trabalho registrado aqui não criou esse sistema do zero. Ele melhorou a preparação e o desenho das camadas, adicionou/ajustou o descarte visual de chunks carregados fora da câmera e tornou os limites usados por esse descarte mais conservadores.

A decisão atual é **manter o descarte visual**. Nos testes A/B mais recentes, ele não alterou a taxa de quadros na câmera normal, mas melhorou o resultado com a câmera afastada. O cálculo de limites visuais é executado na montagem ou reconstrução do chunk, não a cada quadro.

Isso não significa que o desempenho esteja resolvido: o zoom distante ainda apresenta FPS baixo no ambiente de benchmark e exige investigação adicional.

## 2. O que já existia

O gerenciamento de chunks já tinha mecanismos de carregamento, pré-carregamento, reserva e descarte de chunks, incluindo `updateVisible`, `prefetchKeys`, `reserveLimit`, `destroyChunk` e `visibleKeys`.

Portanto, é importante distinguir:

- **Streaming/gerenciamento de chunks:** decide quais regiões são mantidas carregadas.
- **LOD:** reduz ou oculta camadas de detalhe conforme o zoom.
- **Descarte visual (culling):** mantém os dados do chunk carregados, mas esconde seus objetos de renderização quando estão fora da área visível, respeitando os limites visuais do conteúdo.

O culling não deve apagar geometrias, propriedades, dados do mapa nem colisões.

## 3. Otimizações implementadas

### 3.1 Ruas, curvas e junções

- `computeRoadJointIndices(line)` pré-calcula quais vértices realmente precisam de junções circulares, evitando recalcular ângulos para cada camada.
- Os índices calculados são reutilizados nas camadas de rua.
- `drawRoadStroke()` agrupa segmentos consecutivos em caminhos e reduz chamadas repetidas de desenho.
- `drawSidewalkStrips()` agrupa caminhos e limita a área usada pela textura/máscara da calçada.
- Trechos de rotatória recebem a marca `roundaboutRing` para serem tratados como parte de um anel.
- Foi removida uma combinação de textura/máscara de asfalto que era coberta pela geometria opaca desenhada acima dela.

### 3.2 Descarte visual

- `applyViewCulling(viewBounds)` compara a área de visão com os limites visuais dos chunks carregados.
- `setChunkCulled()` oculta ou restaura objetos gráficos apenas quando o estado muda.
- O culling preserva os dados e as colisões.
- `globalThis.__araNoCull` permite desligar o descarte para comparações A/B.
- O gerenciamento de chunks e o LOD continuam sendo sistemas separados.

### 3.3 Limites visuais conservadores

O bug identificado era que o culling usava apenas o retângulo lógico de 512 px do chunk. Alguns sistemas desenham elementos inteiros a partir de um chunk proprietário, mesmo quando o desenho ultrapassa a fronteira lógica. Isso podia esconder muros ainda visíveis na câmera.

Foi implementado `refreshChunkVisualBounds(chunk)`, que calcula uma união conservadora a partir de:

- Retângulo lógico do chunk e margens;
- Geometrias recortadas que podem preservar extensões recebidas;
- Lotes e planos de muros atribuídos ao chunk proprietário;
- Extensões de muros, pilares e portões;
- Pegadas de construções desenhadas como composição única;
- Largura de ruas, calçadas e margens;
- Limites transformados de GameObjects consultáveis por `getBounds()`, incluindo escala e rotação.

O cálculo é chamado ao terminar a montagem/reconstrução do chunk. Não é recalculado continuamente a cada quadro. O culling por quadro consulta os limites já preparados.

Também foi corrigida a restauração de objetos de terreno e o estado de culling durante a reconstrução de chunks.

### 3.4 LOD de muros

A camada `walls` permanece visível nos níveis LOD 0 e 1 e é ocultada nos níveis 2 e 3. A geometria permanece no chunk; o LOD altera somente a visibilidade de detalhes.

## 4. Benchmarks registrados

### 4.1 A/B mais recente: culling ligado e desligado

**Relatório:** [`reports/culling-ab-visual-bounds-full.json`](../reports/culling-ab-visual-bounds-full.json)

Ambiente: Chrome headless, SwiftShader/renderização por software, 1280 × 720, câmera F6, aquecimento de 3,5 s, amostras por 8 s, ordem A/B alternada em duas rodadas. O mesmo código e os mesmos dados são usados nos dois lados; apenas o culling é ligado/desligado.

| Zoom | Culling ligado | Culling desligado | Diferença de FPS |
|---|---:|---:|---:|
| 1,12 (normal) | 59,99 | 60,00 | praticamente zero |
| 0,42 | 36,28 | 29,30 | +23,8% |
| 0,25 | 16,48 | 13,89 | +18,6% |

Tempos médios de quadro registrados:

| Zoom | Ligado | Desligado |
|---|---:|---:|
| 1,12 | 16,67 ms | 16,67 ms |
| 0,42 | 27,57 ms | 34,24 ms |
| 0,25 | 61,15 ms | 72,33 ms |

Quantidade mediana de chunks ocultados pelo culling: 0 no zoom 1,12; 10 no zoom 0,42; 14 no zoom 0,25. A câmera normal estava limitada a 60 FPS, portanto o empate não prova que o custo de CPU seja exatamente zero.

### 4.2 A/B anterior: primeira etapa de culling e limites

**Relatório:** [`reports/culling-ab-initial-culling-iteration.json`](../reports/culling-ab-initial-culling-iteration.json)

Esta medição é anterior à generalização de `visualBounds`. Registrou:

| Zoom | Culling ligado | Culling desligado |
|---|---:|---:|
| 0,42 | 44,58 FPS | 29,45 FPS |
| 0,25 | 20,01 FPS | 16,16 FPS |

É um registro histórico de outra etapa do código. Não deve ser combinado com o benchmark mais recente como se fosse uma única rodada ou uma comparação perfeitamente equivalente.

### 4.3 Comparação de baseline do código

**Relatório:** [`reports/world-render-benchmark-base-vs-current.json`](../reports/world-render-benchmark-base-vs-current.json)

Compara o commit `645dab2` com uma versão de trabalho anterior à generalização final de `visualBounds`. O teste foi feito com Chrome headless/SwiftShader, 1280 × 720, cache desativado, 4,5 s de aquecimento, 12 s de amostragem e ordem alternada em duas rodadas.

| Cenário | Base | Versão de trabalho |
|---|---:|---:|
| Zoom normal 1,12 | 60,00 FPS | 60,00 FPS |
| Zoom 0,42 | 53,55 FPS | 48,75 FPS |
| Zoom 0,25 | 15,75 FPS | 22,27 FPS |

A versão de trabalho ficou pior no zoom 0,42 e melhor no zoom 0,25. Como havia várias mudanças de renderização entre as versões, esse teste não isola o efeito de uma única otimização e não deve ser usado para atribuir causalidade ao culling.

### 4.4 Custo medido de preparar os limites visuais

No perfil adicional, `refreshChunkVisualBounds()` foi executado cinco vezes sobre sete chunks carregados:

- Mediana de uma passagem: **0,20 ms**;
- Média derivada por chunk: **0,0286 ms**.

É uma medição pequena e com dados já carregados/cache aquecido. Não é garantia de que uma primeira construção a frio, com outro conteúdo ou muitos mais lotes, terá o mesmo custo.

## 5. Validação de limites e regressão visual

### 5.1 Varredura de câmera em quatro direções

**Relatório:** [`reports/visual-culling-general-validation.json`](../reports/visual-culling-general-validation.json)

- 96 posições verificadas;
- Zooms 1,12, 0,42 e 0,25;
- Movimentos simulados para leste, sul, oeste e norte;
- Nenhum chunk ocultado enquanto seus limites visuais ainda intersectavam a viewport;
- Nenhum GameObject consultável ocultado enquanto seus limites intersectavam a viewport;
- Nenhum objeto consultável fora dos limites visuais calculados.

A validação automatizada cobre os objetos consultáveis por `getBounds()` e as extensões de Graphics tratadas por limites derivados das geometrias-fonte. Não equivale a uma inspeção humana de cada pixel e de cada tipo de desenho.

### 5.2 Verificação específica de muros na câmera normal

**Relatório:** [`reports/wall-culling-normal-camera-check.json`](../reports/wall-culling-normal-camera-check.json)

- Zoom 1,12 e LOD 0;
- Movimento horizontal simulado em 30 passos de 12 px;
- Até seis chunks com muros no cenário observado;
- Nenhum chunk de muro foi ocultado enquanto os limites visuais ainda intersectavam a viewport.

A confirmação manual no navegador do usuário continua sendo necessária.

## 6. Testes automatizados executados

Na rodada de validação registrada em 20/12/2026:

| Comando | Resultado |
|---|---|
| `npm.cmd run build` | Aprovado |
| `npm.cmd run test:streaming` | Aprovado |
| `npm.cmd run test:freecam` | Aprovado |
| `npm.cmd run test:walls` | Aprovado; sem violações geométricas de muros sobre vias |
| `npm.cmd run test:sidewalks:unified` | Aprovado; sem divergência de faixas nas comparações |
| `npm.cmd run test:ownership` | Aprovado |
| `git diff --check` | Aprovado, com avisos de conversão de fim de linha CRLF do Git no Windows |

O build emitiu o aviso conhecido de bundle Phaser acima de 500 kB após minificação. O build terminou com sucesso; o aviso não foi tratado como falha.

## 7. Limitações e próximos testes

Os benchmarks atuais são úteis para comparação relativa dentro do mesmo ambiente, mas usam SwiftShader/renderização por software em Chrome headless. Não representam de forma confiável uma GPU dedicada nem um celular real.

Ainda falta:

1. Repetir os testes em navegador normal com aceleração gráfica;
2. Medir CPU, GPU e memória, além de FPS;
3. Medir construção/reconstrução de chunks em carga fria e com mais dados;
4. Testar movimento prolongado, mudanças rápidas de zoom e várias regiões da cidade;
5. Validar visualmente no navegador e em dispositivos de referência;
6. Medir o jogo depois da inclusão de NPCs, atividades e outros sistemas simultâneos.

O zoom distante ainda é o gargalo observado: no último A/B ficou em 16,48 FPS com culling ligado, no ambiente de software. O culling ajuda, mas não resolve sozinho o custo da cena.

## 8. Decisões registradas

**20/12/2026 — Manter o descarte visual.**
Motivo: o A/B atual demonstrou ganho nos zooms afastados e não mostrou perda mensurável na câmera normal. O custo de preparar os limites visuais foi pequeno na amostra medida.

**20/12/2026 — Manter limites conservadores.**
Motivo: a prioridade é não esconder objetos que ainda deveriam estar na tela. Quando houver incerteza sobre a extensão visual, o chunk deve permanecer visível.

**20/12/2026 — Não declarar a otimização globalmente concluída.**
Motivo: a renderização distante segue abaixo da meta de 60 FPS e ainda não há validação em hardware real nem com gameplay populado.

## 9. Estado do Git nesta entrega

Este registro acompanha as alterações de `WorldChunkManager.js`, `WorldLODManager.js`, o teste de LOD de muros e os relatórios JSON citados acima. O mapa geográfico original, os dados do editor e as geometrias de origem não fazem parte desta alteração.

**Próximo marco técnico:** investigar o custo por camada no zoom distante antes de adicionar mais otimizações sem medição.
