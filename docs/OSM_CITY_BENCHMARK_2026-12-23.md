# Benchmark da cidade completa de AraÃ§atuba

**Data:** 23/12/2026
**Branch:** `perf/static-chunk-cache-pilot`
**Ambiente:** cÃ³pia isolada do jogo, Windows, Node.js 26 / npm 11.
**Origem:** importaÃ§Ã£o OpenStreetMap consolidada em 16 blocos.

## Escala do mapa

| MÃ©trica | Resultado |
|---|---:|
| Quadras derivadas | 4.464 |
| Lotes derivados | 49.404 |
| EdificaÃ§Ãµes mapeadas | 4.627 |
| Vias | 5.248 |
| Ãrvores | 137 |
| PolÃ­gonos de uso do solo | 731 |
| Chunks | 55.760 |
| Arquivos em `public/data` | 55.768 |
| Tamanho bruto de `public/data` | 131.981.960 bytes (125,87 MiB) |

Os lotes e quadras sÃ£o derivados da geometria viÃ¡ria do OSM. NÃ£o representam cadastro imobiliÃ¡rio oficial. As edificaÃ§Ãµes sÃ£o footprints mapeados no OSM.

## Testes executados

| Teste | Resultado | DuraÃ§Ã£o |
|---|---|---:|
| CÃ¢mera livre | PASSOU | 1,34 s |
| Streaming de chunks e LOD | PASSOU | 1,31 s |
| World Inspector | 2 verificaÃ§Ãµes falharam | 1,53 s |
| Editor do mundo | 2 verificaÃ§Ãµes falharam antes de concluir | nÃ£o concluÃ­do |

### Falhas observadas

- **World Inspector:** duas verificaÃ§Ãµes ainda esperam edifÃ­cios do mapa antigo nos chunks e o comportamento de reativaÃ§Ã£o dessa camada. O mapa OSM substitui a base anterior e nÃ£o contÃ©m esse conjunto antigo de edifÃ­cios.
- **Editor:** duas verificaÃ§Ãµes esperam o baseline aprovado do mapa anterior, com 599 alteraÃ§Ãµes persistidas (492 muros, 80 portÃµes, 25 casas, 1 objeto e 1 Ã¡rvore). Esse baseline nÃ£o foi incorporado ao manifesto da importaÃ§Ã£o OSM.
- Os resultados indicam incompatibilidade dos fixtures/baselines antigos com a nova base cartogrÃ¡fica; nÃ£o devem ser tratados automaticamente como defeitos do novo mapa. As verificaÃ§Ãµes precisam ser adaptadas para fixtures independentes ou para o novo manifesto.

## Build de produÃ§Ã£o

O Vite transformou 39 mÃ³dulos JavaScript, mas o build nÃ£o terminou durante a janela do benchmark. A etapa ficou ocupada processando/copiando a pasta pÃºblica com 55.768 arquivos. O processo foi interrompido para evitar deixar a mÃ¡quina presa em uma cÃ³pia massiva.

**ConclusÃ£o:** a compilaÃ§Ã£o do cÃ³digo nÃ£o apresentou erro observado, mas o build completo ainda nÃ£o foi aprovado. O gargalo identificado Ã© a distribuiÃ§Ã£o dos dados estÃ¡ticos: dezenas de milhares de arquivos pequenos, totalizando aproximadamente 126 MiB.

## CorreÃ§Ã£o da cÃ¢mera

A cÃ¢mera agora lÃª `meta.bounds_local` do mapa carregado, aplica margem de 48 metros e converte corretamente o eixo Y invertido do mundo. O limite fixo antigo de 710 metros permanece apenas como fallback para mapas sem limites geogrÃ¡ficos.

## PrÃ³ximas aÃ§Ãµes tÃ©cnicas

1. Empacotar os dados da cidade em um artefato comprimido/versionado, em vez de versionar 55.760 chunks como arquivos individuais.
2. Automatizar a extraÃ§Ã£o/preparaÃ§Ã£o local e no build de produÃ§Ã£o.
3. Ignorar a pasta de chunks no watcher do Vite.
4. Atualizar os testes de Inspector e Editor para fixtures compatÃ­veis com mapas OSM.
5. Medir FPS, memÃ³ria, tempo de carregamento inicial e tempo de streaming em navegador com a cÃ¢mera livre percorrendo Ã¡reas urbanas densas e vazias.

## Limites deste benchmark

NÃ£o foi obtida uma mediÃ§Ã£o confiÃ¡vel de FPS ou memÃ³ria da GPU/aba do navegador. O teste de build completo nÃ£o terminou e a inspeÃ§Ã£o visual de toda a Ã¡rea nÃ£o foi automatizada. Portanto, este relatÃ³rio registra mÃ©tricas de escala, testes automatizados executados e o gargalo de empacotamento observado, sem afirmar que o desempenho grÃ¡fico da cidade inteira jÃ¡ foi aprovado.
