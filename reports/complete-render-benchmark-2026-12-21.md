# Araçatexas - benchmark completo de renderização

**Data:** 21/12/2026\
**Branch:** perf/static-chunk-cache-pilot\
**Main:** 1a2219e\
**Baseline:** 645dab2\
**Estado:** relatório de comparação. O piloto de cache segue sem commit, push ou merge.

## 1. Versões comparadas

- **base-645dab2:** versão anterior ao trabalho recente de culling visual.
- **main-1a2219e:** main atual, com culling visual e limites conservadores.
- **pilot-working-tree:** main mais o piloto local de cache estático de três camadas de rua: borda, asfalto e meio-fio.

As três versões usaram os mesmos dados atuais: 150 quadras, 2.178 lotes e 210 vias. O arquivo geográfico declara zero edifícios e árvores OSM antigos; as casas contadas nos testes são geradas pelo sistema procedural.

## 2. Ambiente e metodologia

GPU identificada em execução: **AMD Radeon (0x000015E7), Direct3D 11**. Renderer Phaser: WebGLRenderer. Chrome 159. Memória reportada pelo navegador: 16 GiB.

Foram testados quatro níveis de zoom (1,12; 0,42; 0,25; 0,20), na mesma posição de câmera. Cada run aguardou a estabilização dos chunks e depois mediu seis segundos de requestAnimationFrame. Cada ambiente teve duas passagens em ordem inversa.

- **Chrome headless com GPU AMD:** 24 medições (3 versões x 4 zooms x 2 passagens), canvas 1346 x 501 CSS.
- **Chrome visível com GPU AMD:** 24 medições combinadas de duas passagens, canvas 1368 x 712 CSS.

Os dois ambientes aparecem separados porque o tamanho do canvas é diferente. FPS usa o intervalo médio entre callbacks de requestAnimationFrame. p95 e percentual de quadros acima de 33,3 ms ajudam a mostrar a regularidade. A memória do heap JS foi coletada, mas excluída das comparações porque variou durante a navegação entre builds e não representa a memória da GPU.

## 3. Resultados no Chrome visível (duas passagens)

| Zoom | Versão | FPS médio | p95 (ms) | Quadros >33,3 ms | Objetos ativos | Graphics ativas | Casas | Cache de ruas |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1,12 | Baseline | 18,3 | 66,7 | 100,0% | 613 | 272 | 25,5 | 0 MiB |
| 1,12 | Main | 54,6 | 33,3 | 6,3% | 329 | 140 | 24,5 | 0 MiB |
| 1,12 | Piloto | 59,8 | 17,0 | 0,3% | 329 | 122 | 23,0 | 25,75 MiB |
| 0,42 | Baseline | 15,8 | 66,8 | 100,0% | 920 | 453,5 | 49 | 0 MiB |
| 0,42 | Main | 26,3 | 50,1 | 66,5% | 602 | 287 | 49 | 0 MiB |
| 0,42 | Piloto | 32,3 | 41,8 | 46,9% | 602 | 254 | 49 | 39,93 MiB |
| 0,25 | Baseline | 14,0 | 83,4 | 100,0% | 1.335 | 878 | 102 | 0 MiB |
| 0,25 | Main | 17,1 | 66,8 | 100,0% | 673 | 493 | 102 | 0 MiB |
| 0,25 | Piloto | 19,5 | 66,7 | 97,4% | 673 | 460 | 102 | 39,93 MiB |
| 0,20 | Baseline | 12,1 | 91,9 | 100,0% | 1.791 | 1.236 | 146 | 0 MiB |
| 0,20 | Main | 14,0 | 83,4 | 100,0% | 919 | 677 | 146 | 0 MiB |
| 0,20 | Piloto | 15,3 | 75,1 | 100,0% | 919 | 644 | 146 | 39,93 MiB |

**Variação do FPS médio dentro deste ambiente:**

| Zoom | Main vs baseline | Piloto vs main | Piloto vs baseline |
|---:|---:|---:|---:|
| 1,12 | +198,6% | +9,6% | +227,3% |
| 0,42 | +67,0% | +22,4% | +104,5% |
| 0,25 | +22,5% | +13,9% | +39,5% |
| 0,20 | +15,9% | +9,3% | +26,7% |

## 4. Resultados no Chrome headless com GPU AMD (duas passagens)

| Zoom | Versão | FPS médio | p95 (ms) | Quadros >33,3 ms | Objetos ativos | Graphics ativas | Casas | Cache de ruas |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1,12 | Baseline | 16,3 | 75,2 | 100,0% | 587,5 | 266,5 | 22,5 | 0 MiB |
| 1,12 | Main | 47,7 | 33,4 | 16,5% | 322 | 135 | 23,5 | 0 MiB |
| 1,12 | Piloto | 59,3 | 17,0 | 0,7% | 322 | 117 | 24,5 | 25,75 MiB |
| 0,42 | Baseline | 14,9 | 75,2 | 100,0% | 829,5 | 395 | 48 | 0 MiB |
| 0,42 | Main | 31,3 | 41,9 | 51,0% | 493 | 227 | 48 | 0 MiB |
| 0,42 | Piloto | 41,6 | 33,4 | 27,4% | 493 | 194 | 48 | 39,87 MiB |
| 0,25 | Baseline | 13,8 | 83,5 | 100,0% | 1.022 | 654 | 77 | 0 MiB |
| 0,25 | Main | 17,0 | 75,0 | 100,0% | 569 | 420 | 77 | 0 MiB |
| 0,25 | Piloto | 19,9 | 66,7 | 94,6% | 569 | 386,5 | 77 | 39,96 MiB |
| 0,20 | Baseline | 11,2 | 108,4 | 100,0% | 1.426 | 955 | 108 | 0 MiB |
| 0,20 | Main | 13,3 | 91,7 | 100,0% | 723 | 533 | 108 | 0 MiB |
| 0,20 | Piloto | 16,9 | 66,8 | 100,0% | 723 | 499,5 | 108 | 39,96 MiB |

**Variação do FPS médio dentro deste ambiente:**

| Zoom | Main vs baseline | Piloto vs main | Piloto vs baseline |
|---:|---:|---:|---:|
| 1,12 | +193,1% | +24,1% | +263,7% |
| 0,42 | +110,3% | +33,2% | +180,0% |
| 0,25 | +22,9% | +17,1% | +43,9% |
| 0,20 | +18,1% | +27,5% | +50,6% |

## 5. O que mudou

### Culling visual

Na janela visível, a quantidade de objetos ativos caiu:

- Zoom 1,12: 613 para 329 objetos, 46,3% a menos.
- Zoom 0,42: 920 para 602, 34,6% a menos.
- Zoom 0,25: 1.335 para 673, 49,6% a menos.
- Zoom 0,20: 1.791 para 919, 48,7% a menos.

A contagem de casas permaneceu praticamente igual entre as versões na mesma região. Isso indica que o culling remove trabalho de renderização fora da vista, não casas ou lotes.

### Cache estático das ruas

O piloto reduz mais Graphics ativas:

- Zoom 1,12: 140 para 122, 12,9% a menos.
- Zoom 0,42: 287 para 254, 11,5% a menos.
- Zoom 0,25: 493 para 460, 6,7% a menos.
- Zoom 0,20: 677 para 644, 4,9% a menos.

O cache usa 25,75 MiB no zoom normal e chega perto de 40 MiB quando a câmera está afastada. Ele cobre apenas borda da rua, asfalto e meio-fio. Não cacheia muros, calçadas, casas ou propriedades.

## 6. Diagnóstico de custo de renderização

Perfis anteriores de CPU, em SwiftShader, colocaram estas funções entre as mais caras:

- GraphicsWebGLRenderer: 1.560 ms de tempo próprio em perfil amostrado.
- sortLinked: 704 ms.
- batchFillPath: 565 ms.
- isEarHashed: 527 ms.
- earcutLinked: 429 ms.
- earcut: 363 ms.
- bufferData: 248 ms.

A inspeção dos comandos Graphics encontrou 88.786 comandos, 2.206 chamadas de preenchimento e 70.128 vértices de preenchimento em chunks residentes. O pipeline de preenchimento usa Earcut para triangulação.

Testes anteriores de isolamento por profundidade também apontaram custo relevante nas camadas de borda de rua, asfalto e meio-fio. Esses diagnósticos antigos usam SwiftShader e não foram misturados às tabelas AMD desta rodada.

## 7. Comparação com benchmarks históricos

Os benchmarks SwiftShader anteriores foram preservados separadamente:

- O teste de culling com limites visuais conservadores marcou 36,28 contra 29,30 FPS no zoom 0,42, e 16,48 contra 13,89 no zoom 0,25, com culling ligado contra desligado.
- O A/B/A/B histórico do cache em zoom normal mediu aproximadamente 42,79 FPS sem cache e 58,25 com cache. O p95 com cache ficou perto de 34 ms.
- A remoção da máscara de calçada melhorou FPS naquele teste SwiftShader, mas não foi aprovada como alteração de renderização. O cache atual não inclui essa camada.

Esses valores históricos não devem ser misturados aos valores AMD novos, porque ambiente, GPU e viewport são diferentes.

## 8. Conclusões

1. **O culling de main é um ganho real.** Ele corta aproximadamente 44 a 50% dos objetos ativos nas janelas medidas, mantendo a quantidade de casas.
2. **O cache de ruas acrescenta desempenho.** O ganho aparece nos quatro níveis de zoom, mas custa até aproximadamente 40 MiB de cache.
3. **A visão distante ainda está ruim.** No Chrome visível, o piloto chegou a 15,3 FPS médios no zoom 0,20 e p95 de 75,1 ms.
4. **O principal gargalo já não é o download dos chunks.** Depois que a região estabiliza, o custo restante está na quantidade de objetos e Graphics processados a cada quadro.
5. **O próximo alvo deve ser o LOD distante.** Precisamos substituir grandes grupos de Graphics por representações agregadas e baratas, não apenas continuar mexendo no carregamento.

## 9. Decisão de integração e limitações

- O piloto permanece experimental. Não houve commit, push ou merge.
- O cache foi testado com orçamento de até 40 MiB, mas isso não garante comportamento em dispositivos modestos.
- O teste cobre uma região e quatro zooms, não movimento aleatório longo, zoom rápido, todas as regiões ou todas as ferramentas do World Editor.
- O heap JS foi medido, mas excluído das comparações porque não ficou estável entre navegações e não mede memória de GPU.
- Manter o culling de main. Manter o cache fora de main até ampliar testes de memória, movimento contínuo e Editor.

## 10. Arquivos de evidência

- reports/complete-render-benchmark-2026-12-21.json
- reports/deep-render-profile-normal-camera.json
- reports/earcut-command-cost-normal-camera.json
- reports/culling-abba-normal-camera.json
- reports/culling-ab-visual-bounds-full.json
- reports/static-road-cache-fps-abba.json
- reports/static-road-cache-lifecycle.json
- reports/static-road-cache-low-memory.json
- reports/static-road-cache-visual-diff.json
