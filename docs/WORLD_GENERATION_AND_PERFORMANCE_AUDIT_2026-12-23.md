# Araçatexas — auditoria de desempenho e arquitetura de geração do mundo

**Data:** 23/12/2026
**Versão examinada:** branch perf/static-chunk-cache-pilot, commit bbe85a1
**Identidade do mapa atual:** 67acc1c023137b2c
**Escopo:** runtime, renderização, streaming, IA de NPCs, geração geográfica, World Builder e preparação para expansão.

> Este documento separa três coisas: (1) testes executados nesta auditoria sobre o commit publicado; (2) benchmarks históricos de GPU feitos antes da integração final dos NPCs; e (3) medições exploratórias de novos raios, feitas em arquivos temporários. Não houve substituição do mapa ativo nem publicação de novas alterações no GitHub.

## 1. Resumo executivo

O Araçatexas já tem uma base técnica coerente para um mundo 2D dividido em chunks: geometria geográfica em UTM, lotes cortados por chunk, vias locais, cálculo de muros por divisa única, renderização procedural de casas/propriedades, streaming, LOD visual e simulação de NPCs com LOD próprio.

O estado atual está funcionalmente bem coberto. Nesta auditoria passaram os testes de IA e navegação de NPCs, runtime com 64 agentes, LOD, streaming, câmera livre, casas, propriedades, paredes, editor, interface, preparação de dados e build de produção. A exceção foi uma asserção do teste de posse de muros: o hash gravado em wall-ownership.json coincide com o hash geométrico declarado no mapa, mas diverge do hash recalculado sobre os bytes completos de map.json. Os testes seguintes desse mesmo arquivo confirmaram que as divisas continuam cobertas, sem duplicação relevante nem trechos descobertos. O contrato de hash, contudo, precisa ser unificado antes de reconstruir o mundo.

O desempenho histórico mais recente medido com AMD Radeon, antes da integração final de NPCs, foi próximo de 60 FPS no zoom normal e aproximadamente 60 FPS em 0,42; em 0,25 ficou perto de 40 FPS e em 0,20 perto de 34 FPS. Isso mostra uma boa recuperação no zoom normal e intermediário, mas também revela o principal limite para expansão: quanto mais o jogador afasta a câmera, mais chunks, gráficos e polígonos entram no enquadramento. Ainda não há um benchmark de FPS confiável do commit bbe85a1 com os 64 NPCs ativos: a tentativa automatizada de iniciar a sessão CDP do Chrome falhou antes da medição. Portanto, os números de FPS deste documento são referência histórica, não uma medição da versão final publicada.

A expansão dos dados foi testada em memória/arquivos temporários. O mesmo conjunto-fonte permite sair do raio de 650 m e chegar a 1.300 m, passando de 150 para 451 quadras, de 1.341 para 3.909 lotes antes da divisão e de 210 para 494 vias. O ganho é grande, mas o preparador atualmente não incorpora o raio à identidade do mapa. Esse é um bloqueio real: uma expansão poderia manter a mesma mapVersion e fazer o editor tentar aplicar IDs antigos ao mapa novo.

**Recomendação:** adaptar primeiro o contrato entre o gerador e o jogo, resolver os hashes e fazer uma expansão-piloto para 800 m. Só depois aumentar o raio novamente. Aumentar o mapa agora, antes de corrigir identidade, autoria dos muros e duplicidade de geradores residenciais, cria risco de perder edições manuais ou gerar casas/muros inconsistentes.

## 2. Retrato do mundo atualmente publicado

| Elemento | Estado atual |
|---|---:|
| Região de origem | Araçatuba, entorno do Araçatuba Shopping / Avenida Brasília |
| Sistema de coordenadas | EPSG:32722, UTM 22S |
| Raio preparado | 650 m |
| Quadras | 150 |
| Lotes após divisão | 2.178 |
| Lotes divididos em duas metades | 1.674 |
| Lotes especiais | 273 |
| Lotes preservados sem divisão | 231 |
| Vias de origem | 210 |
| Construções OSM no mapa ativo | 0 |
| Árvores OSM no mapa ativo | 0 |
| Elementos no cache OSM consultado | 1.112 |
| Chunks | 1.604 |
| Tamanho do chunk | 32 m × 32 m (512 × 512 px) |
| Dados JSON dos chunks | 4,17 MB (3,98 MiB) |
| map.json | 758.868 bytes |
| world-manifest.json | 41.886 bytes |
| roads-index.json | 76.537 bytes |
| Modificações permanentes do editor | 599, defaultsVersion 6 |

A camada de modificações embutida no mapa/manifesto contém 492 segmentos de muro, 80 portões, 25 casas, 1 objeto urbano e 1 árvore. O jogo lê essa camada do manifesto; o JSON exportado pelo editor não precisa estar disponível em runtime.

A ausência de construções e árvores no conjunto-base não significa que o sistema residencial esteja vazio. As casas e propriedades atuais são compostas proceduralmente a partir dos lotes pelo código do jogo. O teste de casas encontrou 1.413 casas geradas nos 2.178 lotes; o sistema de propriedades encontrou 1.413 propriedades e 2.374 plantas de jardim. A distinção é importante: são elementos gerados no runtime a partir da geometria dos lotes, não 1.413 footprints OSM persistidos na camada buildings.

A identidade atual do mapa é 67acc1c023137b2c. A chave de cache do manifesto é 940107926437900e. A identidade do mapa e a versão dos arquivos de chunk são conceitos diferentes e devem continuar separados.

## 3. Como o mundo é construído hoje

### 3.1 Dados geográficos de origem

A preparação parte de duas fontes locais principais:

- arquivos GeoJSON de quadras e lotes do Knoxify/procedural_city;
- cache local do Overpass/OSM, atualmente com timestamp base de 06/11/2026.

O preparador transforma coordenadas geográficas para UTM 22S, desloca a origem para o centro configurado e recorta quadras/lotes/vias em torno de um raio. As vias são lidas de elementos OSM do tipo way com highway e geometria disponível. A largura é inferida pela classe da via ou por width explícito. Os nós natural=tree são considerados quando estão dentro do raio.

O mapa preparado mantém blocks, lots, roads e trees. A camada buildings é deliberadamente exportada vazia para não reintroduzir o conjunto antigo de edifícios, removido/arquivado quando a arte antiga foi desativada. O carregamento atual ainda não reconstrói fachadas comerciais ou marcos urbanos a partir de building=* do OSM. Isso precisa entrar como uma camada nova e controlada, não como restauração dos edifícios antigos.

### 3.2 Normalização e divisão dos lotes

O script de divisão trata os lotes que atravessam a quadra, indo de uma rua à rua oposta. Se forem regulares e atenderem aos mínimos, são cortados no meio da profundidade em duas metades, cada uma com acesso a uma rua.

Regras mínimas por metade:

- profundidade de 18 m;
- largura de 8 m;
- área de 200 m².

Lotes irregulares são classificados como especiais e recebem wall_policy=none, evitando muros automáticos sem geometria confiável. Lotes abaixo dos limites são preservados. No mapa atual, 837 lotes passantes produziram 1.674 lotes-filhos; 273 são especiais e 231 foram preservados sem divisão.

### 3.3 Muros e portões

O planejamento de muro usa o mesmo módulo geométrico do runtime (lotWalls.js). O cálculo de ownership compara segmentos de muros de lotes vizinhos e faz um dos lotes ceder a divisa compartilhada. O proprietário do trecho é escolhido de forma determinística. Portões social e de garagem não são tratados como trechos de divisa compartilhada.

O arquivo wall-ownership.json contém os trechos cedidos. O splitter propaga esses trechos para os chunks como wall_skip, desde que o hash de origem seja compatível. O jogo então desenha os trechos e suas colisões sem duplicar o muro do vizinho.

### 3.4 Chunking e manifesto

O splitter recorta quadras e lotes nos limites dos chunks usando Shapely. O mapa mantém os índices dos polígonos originais; lotes que atravessam chunks mantêm a geometria-fonte uma vez no chunk âncora e os demais recebem fragmentos locais. As vias também são recortadas por chunk. Isso evita carregar a geometria inteira de cada lote em todos os chunks por onde ele passa.

O manifesto armazena a lista dos 1.604 chunks, o tamanho de 32 m, map_version, cache_version e a camada de modificações. O minimapa e o índice viário são artefatos separados.

### 3.5 Construção visual no runtime

A cena principal cria o WorldChunkManager e carrega os chunks próximos à câmera. O gerenciador monta:

- quadras e terrenos;
- calçadas, meios-fios, asfalto e linhas viárias;
- muros, pilares, portões e colisões;
- objetos urbanos e vegetação;
- casas procedurais e componentes das propriedades.

As casas são descritas por specs determinísticas derivadas do ID do lote, geometria e seed. O HouseRenderer usa o plano de muro para encaixar a casa no interior do lote e desenha telhado/faces por sprites e gráficos. A casa inteira é desenhada pela chunk âncora, mesmo quando sua silhueta visual atravessa uma divisa de chunk.

O PropertyRenderer compõe garagem, edícula, piscina, pátio, área gourmet, corredor, caminhos e jardim. Os componentes são independentes em termos de IDs e camadas de LOD. No estado medido pelos testes, há 1.413 propriedades e 2.374 plantas de jardim.

Os dados de casas e propriedades são em grande parte gerados a partir dos lotes no runtime. O gerador Python do World Builder também possui uma rotina residencial própria; hoje, portanto, existem duas implementações que precisam ser reconciliadas antes de usar o exportador para criar a nova região.

### 3.6 NPCs e simulação

A população é limitada a 64 agentes, com meta local de 48 e meta de presença visível de 16. A população é atualizada em intervalos de 800 ms e os agentes distantes podem ser reciclados em novas posições válidas.

O grafo de navegação construído a partir das vias/calçadas tem:

- 210 vias de origem;
- 183 vias com calçada utilizável;
- 2.241 lanes;
- 13.660 nós;
- 11.419 arestas direcionadas.

O LOD de simulação é independente do LOD visual. A IA completa funciona no entorno imediato, agentes em distâncias intermediárias usam atualizações menos frequentes e os muito distantes entram em sleep. O teste de runtime confirma o limite de 64, entrada natural a partir de calçadas, deslocamento para regiões remotas e reciclagem no retorno, sem NPCs bloqueados nas colisões testadas.

Limitações conhecidas que ainda importam para uma cidade maior: não há travessia entre lados de rua em cruzamentos, não há colisão física entre NPCs e a rede de spawn ainda depende das calçadas já conectadas. Praças, interiores e pontos de interesse não são fontes de spawn nesta versão.

## 4. Bateria de testes executada nesta auditoria

Executada sobre o commit bbe85a1:

| Teste | Resultado |
|---|---|
| test:npc-ai | passou |
| test:npc-world-navigation | passou |
| test:npc-runtime | passou |
| test:npc-lod | passou |
| test:streaming | passou |
| test:freecam | passou |
| test:houses | passou |
| test:properties | passou |
| test:walls | passou |
| test:editor | passou |
| test:editor:ui | passou |
| test:data | 32/32 passou |
| build | passou |
| test:ownership | 1 falha de hash; demais verificações passaram |

Resultados relevantes da execução:

- Runtime de NPCs: 64 agentes mantidos; 50 locais no cenário remoto; 48 reciclados durante a simulação; 84 reciclagens acumuladas no retorno; zero bloqueios detectados; zero erros de console.
- Casas: 1.413 casas geradas; 922 atravessam mais de um chunk; 189 verificações da spec e 17 verificações de faces/LOD passaram; 10 verificações de quads passaram; colisões de footprint e portões passaram.
- Propriedades: 1.413 propriedades em 2.178 lotes; 2.374 plantas; 2.383 verificações e 51 verificações de forma passaram; o cálculo de spec/composição levou cerca de 454 ms para os 2.178 lotes (0,21 ms/lote) nesta execução.
- Paredes: 1.967 planos; 1.799 lotes com dois portões; zero conflitos dimensionais/separação de portões; zero violações de muro em calçada/meio-fio/pista.
- Dados: 32 testes Python passaram, incluindo validade geométrica, ausência de sobreposição entre lotes, divisão em metades, idempotência e preservação do mapa de entrada.
- Build: concluído em 3,91 s; o bundle Phaser ficou em 1.194,46 kB (318,53 kB gzip), gerando o aviso informativo do Vite para chunks acima de 500 kB. Não impediu a build.

### 4.1 Falha de ownership a resolver

O teste test:ownership falhou apenas na comparação entre o source_map_hash gravado e a função own.mapHash().

Valores observados:

- wall-ownership.json.source_map_hash: 9de32627566fa078;
- map.json.wall_ownership_hash: 9de32627566fa078;
- SHA-256 dos bytes atuais de map.json, truncado a 16 caracteres: c89b7dc7a80063b6.

Os outros checks do mesmo teste confirmaram que os skips recalculados correspondem aos gravados, que os chunks contêm os fragmentos esperados, que não há divisa descoberta e que a sobreposição residual entre muros é desprezível. O problema é o contrato de identidade: o splitter usa map.wall_ownership_hash quando existe, enquanto compute_wall_ownership.mjs/test_wall_ownership recalculam o hash dos bytes completos de map.json. O map.json passou a carregar world_mods embutido, então o hash do arquivo mudou sem mudança correspondente da geometria dos lotes.

Antes de gerar chunks ou ownership da expansão, padronizar o hash geométrico canônico e usar a mesma função no preparador, calculador de ownership, splitter e testes. Não regenerar ownership ignorando essa divergência.

## 5. Desempenho: o que sabemos e o que ainda falta medir

### 5.1 Benchmark AMD mais recente anterior à integração final dos NPCs

O relatório curve-optimization-comparison-2026-12-22.json foi executado em Chrome headless, viewport 1364×653 CSS, escala 1, com AMD Radeon confirmada em runtime e sem forçar SwiftShader. Cada amostra usou 6 segundos e quatro níveis de zoom. A versão pilot-working-tree representava o código de cache estático de vias antes da integração final dos NPCs/editor/map mods publicada em bbe85a1.

| Zoom | FPS médio do pilot anterior | p95 de frame | Frames acima de 33 ms |
|---:|---:|---:|---:|
| 1,12 | 59,91 | 16,8 ms | 0,14% |
| 0,42 | 59,83 | 16,8 ms | 0,28% |
| 0,25 | 40,16 | 33,4 ms | 25,13% |
| 0,20 | 34,07 | 33,45 ms | 52,68% |

Interpretação: o zoom normal e 0,42 estavam praticamente no alvo de 60 FPS. Em zoom 0,25 e 0,20, o custo de desenhar muitos chunks e gráficos ainda limita a fluidez. Esses números não incluem a carga final da IA de 64 NPCs nem a integração do snapshot de 599 modificações.

A comparação de curvas também mostrou que a introdução das curvas reduziu bastante o FPS em uma versão intermediária, enquanto culling e cache recuperaram a maior parte da perda. No piloto com cache, o número de gráficos ficou abaixo da versão principal em todos os zooms medidos: 117 vs 135 em 1,12; 193 vs 227 em 0,42; 386 vs 420 em 0,25; 499 vs 533 em 0,20.

### 5.2 Cache estático de vias

O A/B/A/B de 21/12/2026, em Chrome headless SwiftShader, mediu 46,51 FPS com cache desligado e 59,35 FPS com cache ligado no primeiro par; no segundo, 39,06 sem cache e 57,14 com cache reconstruído. A cache usou cerca de 25,75 MiB para seis chunks visíveis.

Outros testes registraram:

- 99,3% das chamadas de atualização do cache usando o caminho limpo de retorno imediato depois que o cache estabiliza;
- média de 3,59 μs no caminho limpo;
- orçamento de 20 MiB respeitado em dispositivo de memória limitada, sem crescimento durante 4 s de espera;
- ciclo de reconstrução/descarregamento/reentrada validado;
- diferença visual de zero pixels na comparação antes/depois do cache, excluindo HUD dinâmico.

Esses resultados são de renderização de vias e não são um benchmark com a IA final de NPCs.

### 5.3 Culling e custo de desenho

A validação visual de culling registrou 96 amostras em zoom 1,12, 0,42 e 0,25, com movimentação nas quatro direções. O maior número de objetos de chunks ocultos que ainda intersectaram a tela foi zero; objetos fora dos limites declarados também foram zero. A checagem de muros ocultos também não encontrou muro culled dentro da viewport.

O profile profundo histórico (Chrome headless SwiftShader, não GPU real) encontrou um cenário com 36 chunks carregados, 6 visíveis e 16 em reserva; 718 objetos ativos, 359 Graphics e 343 objetos visíveis. HouseRenderer tinha 32 casas desenhadas nesse conjunto de chunks, com 29,6 ms acumulados em 51 chunks e máximo de 10,8 ms por chunk. PropertyRenderer acumulou 64,3 ms em 51 chunks e máximo de 9,3 ms por chunk. O profiler apontou o renderer de Graphics do Phaser, ordenação de display list e Earcut/triangulação entre os custos dominantes.

### 5.4 Benchmark da versão atual bbe85a1

Foi tentado um A/B entre a cena anterior à integração dos NPCs (966d991) e a cena publicada (bbe85a1), com o mesmo mapa e o mesmo baseline de 599 modificações em ambas as versões. A tentativa de iniciar a sessão Chrome DevTools Protocol falhou antes de carregar o jogo e coletar amostras. O processo restaurou os arquivos temporários e removeu o script provisório; a verificação posterior confirmou que WorldScene.js e main.js não ficaram modificados, o servidor em 5173 respondeu HTTP 200 e a árvore Git permaneceu limpa.

Consequência: não há FPS, frame-time p95 ou memória medidos diretamente nesta auditoria para bbe85a1. O próximo benchmark deve ser repetido em Chrome visível e em headless com GPU confirmada, mantendo iguais o mapa, câmera, zoom, população de NPCs e estado do cache. Medir também 0,42, 0,25 e 0,20 com 64 NPCs ativos, não apenas zoom normal.

## 6. O que a expansão revelou sobre o gerador

Foi executado um probe do preparador com quatro raios usando o mesmo diretório-fonte e o mesmo cache OSM. Cada saída foi temporária e apagada ao final. O map.json ativo e os chunks não foram alterados.

| Raio | Quadras | Lotes antes da divisão | Vias | Árvores OSM |
|---:|---:|---:|---:|---:|
| 650 m atual | 150 | 1.341 | 210 | 0 |
| 800 m | 211 | 1.878 | 272 | 0 |
| 1.000 m | 306 | 2.647 | 355 | 2 |
| 1.300 m | 451 | 3.909 | 494 | 32 |

Os quatro resultados mantiveram o mesmo source_fingerprint (29ffab6aee75136e) e a mesma quantidade de elementos no cache OSM (1.112). O spawn também permaneceu no mesmo ponto. Isso confirma que a geometria adicional já está nos arquivos locais consultados, mas não representa uma atualização recente do OSM. A data-base do cache continua sendo 06/11/2026.

A mudança de raio aumenta muito a extensão do mundo: em 1.300 m, o mapa tem cerca de 3 vezes mais quadras, 2,9 vezes mais lotes antes da divisão e 2,35 vezes mais vias que o raio atual. A quantidade de geometria e o número de chunks crescem; logo, o teste relevante não é apenas o custo de preparar os arquivos, mas o número de chunks residentes e os objetos visíveis quando o jogador usa o zoom mais afastado.

## 7. Problemas de integração que precisam ser resolvidos antes de expandir

### Bloqueador 1 — identidade do mapa ignora o raio

O source_fingerprint em prepare_map.py é calculado a partir dos arquivos GeoJSON e do cache Overpass, mas não inclui o raio, centro, CRS, parâmetros de recorte ou versão do algoritmo. O probe confirmou que o fingerprint ficou idêntico em 650, 800, 1.000 e 1.300 m, apesar de a geometria ser diferente.

O preparador preserva map_version e wall_ownership_hash quando source_fingerprint coincide. Portanto, mudar apenas o raio pode criar um mapa maior mantendo a mesma mapVersion. Isso é perigoso: o editor pode considerar compatíveis modificações que se referem a geometria ou IDs que não existem mais.

**Correção necessária:** criar uma identidade geométrica canônica que inclua center, radius, CRS, versão do pipeline, fontes/versões dos dados e um hash determinístico do conteúdo geográfico efetivamente preparado (quadras, lotes, vias e elementos relevantes). Manter cache_version separado para invalidar chunks quando a implementação do splitter mudar sem necessariamente mudar a identidade geográfica.

### Bloqueador 2 — hash de ownership usa duas definições diferentes

Como descrito na seção 4.1, o mapa armazena uma identidade de geometria (wall_ownership_hash), mas o script de ownership e o teste recalculam SHA-256 dos bytes completos do map.json. Embutir world_mods alterou o hash do arquivo sem alterar a geometria dos lotes.

**Correção necessária:** padronizar uma única função/hash canônico baseado nos dados geométricos usados para o plano de muro. Usar esse valor no cálculo de ownership, splitter, validação e relatório. Incluir versão do algoritmo de ownership no cache/manifesto. O teste deve comparar o hash geométrico canônico, não os bytes de metadados editoriais do arquivo inteiro.

### Bloqueador 3 — duas implementações de residência

O runtime do jogo cria casas e propriedades por meio de HouseRenderer, houseSpec, PropertyRenderer, propertySpec e lotComposer, em JavaScript. O World Builder possui generator/residential.py, que também escolhe lotes, cria edifícios, paredes, portões, garagem e quintal em Python.

As duas rotinas usam sementes e regras próprias. Se o exportador Python gravar casas/propriedades e o jogo continuar gerando suas casas/propriedades de runtime, pode haver duplicação ou divergência de posição, IDs, colisões, arte e editor.

**Correção necessária:** decidir uma única fonte de verdade para a composição residencial. Minha recomendação é manter o gerador de mundo responsável por dados-base (quadras, lotes, vias, zonas, footprints reais/POIs e metadados) e, nesta etapa, deixar o jogo gerar casas/propriedades a partir dos lotes usando os módulos JS atuais. Se houver necessidade de gerar casas offline, compartilhar um schema/versionamento e uma rotina canônica de layout entre exportador e runtime, com um só sistema ativo por lote. Não aplicar os dois geradores simultaneamente.

### Bloqueador 4 — contrato de exportação do World Builder está desatualizado

O README do World Builder orienta substituir um arquivo chamado aracatexas_map.json e menciona map.json apenas como fallback. O jogo atual depende de map.json, world-manifest.json, chunks, roads-index.json, wall-ownership.json, map_version, cache_version e world_mods no manifesto.

O exportador visual cria aracatexas_map.json, previews, atlas, control maps, chunk_index e manifest próprios. Ele não produz automaticamente todos os artefatos que o jogo atual precisa nem migra as 599 modificações do editor.

**Correção necessária:** criar uma etapa de integração/adapter versionada que receba o mapa expandido e gere o conjunto canônico de arquivos do jogo: map.json, chunks, world-manifest, minimap, roads-index, ownership e baseline/migração das modificações. A exportação visual não deve ser copiada diretamente para public/data/map.json.

### Limite atual — edifícios e pontos de interesse

prepare_map.py zera a camada buildings e não converte building=* do cache OSM em footprints do mapa. Isso foi intencional para não ressuscitar os antigos 1.023 edifícios legados, mas significa que a região atual não tem edifícios OSM persistidos. Para a expansão, será necessário introduzir uma camada nova: footprints reais filtrados por tipo, origem e validade; nomes/tags úteis para POIs; classificação residencial, comercial e institucional. Não importar tudo indiscriminadamente. Os antigos edifícios arquivados não devem ser reativados.

## 8. Plano proposto para a próxima etapa

### Fase A — congelar e formalizar o contrato (antes de gerar outra região)

1. Criar backup versionado do mapa atual e do conjunto completo de dados de runtime.
2. Definir schema do mapa expandido e versão do pipeline.
3. Corrigir map_version para incluir identidade geográfica (centro, raio, CRS, fonte, geometria e versão de regras).
4. Padronizar o hash geométrico de ownership entre compute_wall_ownership, split_map_chunks, tests e preparador.
5. Escolher uma única fonte de verdade para casas/propriedades.
6. Atualizar o README/adapter do World Builder para produzir os artefatos atuais do jogo, sem substituir o mapa ativo diretamente.

### Fase B — expansão-piloto para 800 m

Usar 800 m como primeiro alvo, não 1.300 m. O probe indica +41% de quadras, +40% de lotes brutos e +30% de vias, um aumento relevante mas controlável. Manter o spawn e a região central estáveis. Validar IDs persistentes de quadras/lotes na área antiga. Preservar as 599 modificações apenas quando o ID/elemento continuar existindo e o seu alvo geométrico ainda for compatível; listar todos os IDs não migrados. Não mudar mapVersion para fingir que é o mesmo mapa: criar uma nova identidade e uma migração explícita.

Depois da preparação:
- rodar divisão de lotes;
- recalcular ownership;
- reconstruir chunks e roads-index;
- verificar colisões, muros, portões e calçadas;
- comparar contagens e geometrias da região original;
- inspecionar visualmente a fronteira entre o mapa antigo e a área nova;
- medir FPS/heap/resident chunks nos quatro zooms;
- testar NPCs nas novas vias e calçadas, e confirmar conectividade de calçada com a região existente.

### Fase C — expansão maior e densidade urbana

Só depois do piloto de 800 m estar aprovado, decidir entre 1.000 m e 1.300 m. Incluir edifícios/POIs filtrados, parques e outros marcos visuais como uma camada nova, com geometria e IDs estáveis. Construções importantes podem receber specs/arte próprias; não devem depender de um raster de preview.

A expansão precisa preservar o orçamento de runtime: chunking não pode deixar a cena carregando centenas de chunks por causa de uma câmera muito afastada. Considerar LOD para geometria urbana e props, simplificação de vias/lotes nos zooms distantes, budgets de chunks residentes, prioridade visível/preload/reserva e limites de cache de superfície.

### Critérios de aceite sugeridos

- zero mudança de geometria/ID na região antiga fora do que estiver explicitamente migrado;
- 100% das modificações editoriais com destino classificado como migrado, descartado deliberadamente ou pendente;
- nenhuma divisa de muro descoberta; nenhuma duplicação relevante;
- nenhum objeto culled aparece na viewport;
- NPCs não são criados dentro de colisões e não atravessam vias sem travessia válida;
- tempo de geração e tamanho do conjunto exportado registrados por fase;
- benchmark AMD com 64 NPCs e cache ligado, nos quatro zooms, acompanhado de frame-time p95/p99, heap, chunks residentes e objetos/Graphics visíveis;
- testes de dados, ownership, casas, propriedades, editor, streaming, NPC e build passam antes de substituir o mapa ativo.

## 9. Decisões e limites desta auditoria

- O mapa ativo permaneceu com raio de 650 m; os probes 800/1.000/1.300 m foram produzidos em arquivos temporários e apagados.
- Nenhum chunk do jogo foi regenerado nesta auditoria.
- Nenhum arquivo de código, mapa ou relatório de benchmark existente foi alterado para forçar um resultado de FPS.
- O benchmark A/B atual bbe85a1 contra 966d991 falhou ao iniciar Chrome CDP antes da amostragem; não há FPS atual de GPU a declarar.
- Os benchmarks AMD de 21/22 de dezembro são históricos e anteriores à integração final dos NPCs e do snapshot do editor.
- A build de produção passou com o aviso conhecido de bundle Phaser acima de 500 kB.
- A exceção no ownership é uma inconsistência de contrato de hash a ser corrigida antes de rodar novamente o pipeline de geração/ownership na expansão.

**Conclusão:** o gerador já consegue produzir uma região maior com os dados disponíveis, e o jogo tem a arquitetura de chunks/LOD necessária para começar a expansão. O próximo passo não é aumentar o raio diretamente: é tornar explícitos e consistentes os contratos de identidade do mapa, ownership e geração residencial. Depois disso, 800 m é um piloto razoável para validar a integração sem multiplicar o risco e a carga de renderização de uma só vez.
