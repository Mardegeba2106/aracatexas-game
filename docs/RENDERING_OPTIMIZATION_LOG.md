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


## 10. Piloto de cache de geometrias estáticas de rua (21/12/2026)

### 10.1 Objetivo e escopo

O profiler apontou que o Phaser 3.90 volta a processar os comandos dos objetos `Graphics` estáticos em cada renderização, incluindo a triangulação de caminhos preenchidos. O piloto substitui apenas três grupos de desenho das ruas por texturas prontas, mantendo o restante da cena e as geometrias-fonte no sistema original.

Grupos cacheados:

- `road-rim`: bordas/contornos externos da rua, profundidade -1,5;
- `road-asphalt`: asfalto e seus detalhes, profundidade 1 quando a textura expandida está disponível, ou 0 no fallback;
- `road-curb`: meio-fio, profundidade -3.

Cada grupo recebe uma RenderTexture própria por chunk. As profundidades continuam separadas, então o Phaser mantém a ordem de composição entre camadas. Não é criada uma imagem única por chunk.

O piloto **não cacheia ainda os `TileSprite` com `GeometryMask` das calçadas**. O teste de desligamento das máscaras indicou custo de stencil, mas a tentativa isolada de cachear somente o `TileSprite` não trouxe ganho suficientemente consistente para entrar nesta primeira etapa. Esse sistema fica para um piloto separado.

### 10.2 Compatibilidade com expansão e World Editor

Os dados do mapa e os registros geográficos continuam sendo a fonte da verdade. A textura é um cache descartável, criado a partir dos objetos de rua já construídos no chunk e dos dados de `chunk.record.roads`.

O cálculo dos limites usa as linhas, larguras e categorias das vias que chegaram naquele chunk. Não depende de coordenadas da cidade atual, quantidade fixa de quadras, nomes de bairros ou extensão fixa do mapa gerado.

Os objetos `Graphics` originais permanecem no chunk e são apenas ocultados enquanto a textura substituta está ativa. Colisões, JSON, propriedades, lotes, ruas e dados editáveis não são substituídos pela imagem.

Ciclo de vida validado:

1. Chunk concluído e visível: o cache prepara no máximo uma camada por chamada de atualização.
2. Chunk passa a reserva, é ocultado pelo culling ou deixa de estar carregado: as texturas são destruídas e os objetos-fonte voltam ao estado de visibilidade correto.
3. World Editor reconstrói o chunk: os caches antigos são invalidados; as texturas são refeitas a partir do registro original.
4. O gerador fornece novos chunks: o mesmo fluxo trabalha com as geometrias e dimensões recebidas, sem exigir alteração do cache.

### 10.3 Limites de memória

O orçamento é dinâmico e conservador:

- Dispositivo que informa mais de 4 GB de memória: até 40 MiB;
- Dispositivo com 4 GB ou menos, ou sem a API de memória: até 20 MiB;
- Cada textura deve ter no máximo 2048 px em cada dimensão e 12 MiB;
- Camadas que não cabem ficam sem cache e continuam sendo desenhadas pelos objetos originais.

A estratégia distribui primeiro uma mesma camada entre os chunks visíveis, em vez de completar todas as camadas de um chunk e deixar os outros sem cache. Quando uma alocação não cabe, o grupo é marcado como adiado no epoch atual; os limites não são recalculados a cada quadro. Uma liberação de textura atualiza o epoch e permite nova tentativa.

### 10.4 Benchmark A/B/A/B na câmera normal

**Relatório:** [`reports/static-road-cache-fps-abba.json`](static-road-cache-fps-abba.json)

Ambiente: Chrome headless com SwiftShader, renderização por software, 1364 × 653 CSS, zoom 1,12, URL principal com `?properties=all`, região da Rotatória Irineu Milani, 36 chunks residentes (6 visíveis, 16 em reserva e 14 em pré-carregamento). As quatro medições foram feitas na ordem cache desligado, ligado, desligado e ligado novamente. O cache ficou limitado aos seis chunks visíveis e às três camadas de rua.

| Rodada | Cache desligado | Cache ligado |
|---|---:|---:|
| A1 → B1 | 46,51 FPS / 21,50 ms | 59,35 FPS / 16,85 ms |
| A2 → B2 | 39,06 FPS / 25,60 ms | 57,14 FPS / 17,50 ms |

A mediana de FPS das duas rodadas subiu de aproximadamente 42,79 para 58,25 FPS, ganho relativo de cerca de 36%. A mediana do tempo de quadro caiu de aproximadamente 23,55 para 17,18 ms. Esses números foram obtidos antes da inclusão do fast path `staticRenderCacheDirty`, que reduz o custo de manutenção sem alterar os objetos cacheados ou a composição renderizada. O custo dessa manutenção final é documentado separadamente em 10.10.

O cache ocupou 26.997.924 bytes (aproximadamente 25,75 MiB) para os seis chunks visíveis, com as três camadas em cada um. Os resultados absolutos não são uma previsão de FPS em GPU real: SwiftShader é renderização por software. O ganho relativo é o dado útil, pois os dois lados usam a mesma cena e o mesmo ambiente.

**Ressalva de frame pacing:** o p95 dos quadros ficou próximo de 34 ms com cache ligado, contra aproximadamente 27–28 ms sem cache. O ganho de mediana não elimina os picos de quadro. É necessário investigar o custo de primeira utilização/upload de textura e repetir em navegador com aceleração gráfica.

### 10.5 Comparação visual

**Relatório:** [`reports/static-road-cache-visual-diff.json`](static-road-cache-visual-diff.json)

Foram comparadas as capturas antes e depois, ignorando as faixas do HUD que mostram FPS/diagnóstico dinâmico. Na área do mundo, de 1364 × 553 pixels:

- Pixels alterados: 0;
- Diferença percentual: 0%;
- Diferença absoluta média por canal: 0.

A comparação comprova que a composição do mundo não mudou na região capturada. O HUD não foi usado como critério porque seus números mudam naturalmente entre as duas capturas.

### 10.6 Reconstrução e descarte

**Relatório:** [`reports/static-road-cache-lifecycle.json`](static-road-cache-lifecycle.json)

- Os seis chunks visíveis receberam as três camadas.
- O chunk `-6_-1` foi reconstruído com `rebuildChunk()`.
- A referência a `raw` permaneceu a mesma e o número de trechos de rua continuou em 7.
- Os três caches antigos foram removidos imediatamente, liberando exatamente 5.715.784 bytes.
- Após a reconstrução, as três camadas foram geradas novamente.
- Ao voltar a câmera ao spawn, os seis chunks da rotatória foram descarregados e seus caches desapareceram.

Esse teste usa `rebuildChunk()` como exercício de invalidação/reconstrução, não como substituto de um roteiro completo de edição manual de todas as ferramentas do World Editor.

### 10.7 Orçamento reduzido

**Relatório:** [`reports/static-road-cache-low-memory.json`](static-road-cache-low-memory.json)

Com orçamento simulado de 20 MiB:

- Cache utilizado: 20.508.360 bytes (aproximadamente 19,56 MiB);
- Limite respeitado;
- Camadas que não couberam foram mantidas no desenho vetorial original;
- Contagem de cálculo de limites permaneceu em 18 chamadas após mais quatro segundos sem mudança de câmera.

### 10.8 Testes de regressão

Na versão com seleção por marcadores semânticos, passaram:

| Comando | Resultado |
|---|---|
| `npm.cmd run build` | Aprovado (com o aviso conhecido de bundle Phaser acima de 500 kB) |
| `npm.cmd run test:streaming` | Aprovado |
| `npm.cmd run test:freecam` | Aprovado |
| `npm.cmd run test:walls` | Aprovado; zero violações de muros sobre vias |
| `npm.cmd run test:ownership` | Aprovado |
| `node scripts/test_sidewalks_unified.mjs http://127.0.0.1:4216/` | Aprovado; 3 URLs, 9 chunks, 4 faixas, nenhuma divergência ou exceção |
| `git diff --check` | Aprovado, com o aviso normal de LF/CRLF do Git no Windows |

### 10.9 Decisão e próximos passos

**21/12/2026 — Manter o piloto na branch experimental.** O cache mostra ganho de desempenho repetível na mediana, preserva visualmente a cena e respeita reconstrução e orçamento. Ainda não é uma otimização liberada para `main`.

Antes de integrar ao ramo principal e ao gerador de mundos atualizado, faltam:

1. Testar em navegador normal com GPU acelerada e em pelo menos um dispositivo modesto;
2. Entender os picos de p95 e o custo de upload/primeira utilização das texturas;
3. Fazer movimento prolongado, zooms rápidos e transições de chunks enquanto caches são criados/liberados;
4. Fazer edições reais pelo World Editor em ruas que cruzam limites de chunks;
5. Repetir a validação com uma saída nova do world-builder, incluindo chunks com limites e larguras diferentes;
6. Medir memória de GPU e o comportamento de recuperação quando várias camadas excedem o orçamento.

**Estado do código:** alterações locais em `perf/static-chunk-cache-pilot`. Não houve commit nem push. Nenhum dado geográfico ou arquivo original do World Editor foi alterado.


### 10.10 Manutenção sem varredura contínua

**Relatório:** [`reports/static-road-cache-dirty-fastpath.json`](static-road-cache-dirty-fastpath.json)

A manutenção agora usa `staticRenderCacheDirty`. Enquanto a cena está estável e os grupos visíveis foram cacheados ou adiados por orçamento, `updateStaticRenderCaches()` verifica esse sinal e retorna imediatamente. A filtragem e ordenação dos chunks não são repetidas em cada quadro.

O sinal volta a ficar pendente quando:

- Um chunk é criado, reconstruído ou termina sua montagem;
- O papel do chunk muda entre visível, pré-carregado e reserva;
- O estado de culling muda;
- Um cache é liberado por reconstrução, descarte ou saída da área visível.

Na amostra de cinco segundos depois da montagem, 1.366 chamadas seguiram o fast path, com 4,9 ms acumulados (média de 3,59 µs por chamada e máximo de 0,3 ms). Houve 9 chamadas em estado dirty, nas quais ocorreram 6 cálculos de limites. Ao final, o estado voltou a `dirty=false`.

Isso não remove a chamada barata da função no ciclo de `updateVisible`; remove o trabalho de filtrar, ordenar e recalcular limites enquanto nada relevante muda.


## 11. Benchmark completo de comparação (21/12/2026)

**Relatórios:** reports/complete-render-benchmark-2026-12-21.md e reports/complete-render-benchmark-2026-12-21.json.

Foram comparados o baseline 645dab2, main 1a2219e e o piloto local de cache estático de ruas. Foram usadas a mesma região, quatro zooms, seis segundos de amostra por cenário e duas passagens em ordens inversas. O teste foi executado em Chrome visível e headless com WebGLRenderer na GPU AMD Radeon reportada pelo navegador. As tabelas completas e os dados brutos estão nos relatórios citados.

### 11.1 Resultado no Chrome visível (FPS médio em duas passagens)

| Zoom | Baseline 645dab2 | Main 1a2219e | Piloto | Piloto vs main |
|---:|---:|---:|---:|---:|
| 1.12 | 18.3 | 54.6 | 59.8 | +9.6% |
| 0.42 | 15.8 | 26.3 | 32.3 | +22.4% |
| 0.25 | 14.0 | 17.1 | 19.5 | +13.9% |
| 0.20 | 12.1 | 14.0 | 15.3 | +9.3% |

### 11.2 Resultado headless com GPU AMD (FPS médio em duas passagens)

| Zoom | Baseline 645dab2 | Main 1a2219e | Piloto | Piloto vs main |
|---:|---:|---:|---:|---:|
| 1.12 | 16.3 | 47.7 | 59.3 | +24.1% |
| 0.42 | 14.9 | 31.3 | 41.6 | +33.2% |
| 0.25 | 13.8 | 17.0 | 19.9 | +17.1% |
| 0.20 | 11.2 | 13.3 | 16.9 | +27.5% |

### 11.3 Diagnóstico e decisão

O culling reduz aproximadamente 44–50% dos objetos ativos nas janelas medidas. O cache reduz mais Graphics de rua, mas usa até perto de 40 MiB e cobre apenas três camadas. Os perfis anteriores apontam GraphicsWebGLRenderer, sortLinked, batchFillPath e Earcut como centros de custo. O zoom 0,25/0,20 permanece abaixo da meta de fluidez mesmo com as duas otimizações.
**Decisão:** manter o culling em main; manter cache como piloto; priorizar LOD distante que substitua grupos de Graphics por representações agregadas. Não houve commit, push ou merge. Métricas de heap JS foram excluídas por não serem estáveis entre builds/navegações.
