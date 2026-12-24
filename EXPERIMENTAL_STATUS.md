# SNAPSHOT EXPERIMENTAL — NÃO É VERSÃO ESTÁVEL

Este snapshot foi importado do ZIP local de testes em 24/12/2026.

- Base remota: perf/static-chunk-cache-pilot
- Commit-base: e5c1730901f2ba6efb7cce0b2083311aaf690d6c
- Branch deste snapshot: testes/renderer-experimental
- Objetivo: preservar e testar a continuação local do renderizador de casas e do mapa expandido enquanto o acesso remoto ao computador está indisponível.
- A branch main não foi alterada e não deve receber merge automático deste experimento.

## Validação conhecida antes da publicação

- 	est:house-demand-sprites: passou no ambiente de inspeção.
- 	est:architecture-family: não concluiu no ambiente isolado de inspeção porque depende da configuração externa rchitecture_library/v1/configs/map-angle-demand-v1.json; pode ser executado na máquina original, onde a fábrica Blender está instalada.
- 	est:osm-residential-renderer: não pôde concluir porque o ZIP não contém o arquivo auxiliar public/output/architecture-candidates-v1/atlases/architecture_candidate_popular_varanda.json esperado pelo teste.
- Build e validação visual em navegador ainda não foram executados nesta importação.

## Arquivos grandes excluídos do commit

- dist/: saída de build duplicada, recriável por 
pm run build.
- eports/osm-residential-sprite-renders-v1/: renders brutos preservados nesta cópia local, mas ignorados no Git para evitar subir material intermediário pesado.

Este branch é um backup de trabalho/teste, não uma versão aprovada para publicação.
