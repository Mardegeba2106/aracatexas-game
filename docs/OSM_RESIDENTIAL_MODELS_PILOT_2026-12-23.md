# Casas residenciais 3D geradas sob demanda para o mapa OSM

Data: 23/12/2026

## Resultado do bake

- 3.762 construções residenciais OSM únicas identificadas.
- 472 combinações únicas de modelo, ângulo e espelhamento.
- 472 quadros realmente renderizados pelo Blender 4.5.5 a partir dos arquivos `.blend`.
- Grade angular de 2 graus: diferença máxima de 1 grau para a orientação medida no mapa. O quadro é renderizado pelo Blender nessa orientação; não é uma imagem 2D girada.
- 13 páginas de atlas por família, 10.790.156 bytes de PNG comprimido.
- 3.762 construções apontam para quadros válidos no catálogo.
- Nenhuma referência de quadro ausente, nenhum quadro fora dos limites dos atlas e nenhum atlas acima de 2048 px.

## Pipeline aplicado

1. Varredura dos chunks OSM, com deduplicação das construções pelo ID.
2. Identificação de casas explícitas e construções `building=yes` pequenas e sem nome, evitando classificar automaticamente imóveis nomeados como casas.
3. Estimativa da fachada pela via mais próxima e cálculo da orientação da construção.
4. Seleção da família 3D mais compatível com as dimensões e pavimentos.
5. Renderização das combinações necessárias diretamente dos modelos Blender, incluindo o espelhamento local antes da rotação.
6. Pós-processamento para a escala de jogo de 16 pixels por metro e empacotamento em atlas Phaser.
7. Associação de cada construção OSM ao seu quadro e carregamento dos atlas pela cena do jogo.

## Integração no jogo

- A cópia isolada usa o renderer OSM/3D por padrão; `?legacyHomes=1` permite comparar com o renderer procedural antigo.
- `WorldScene` carrega o catálogo e as páginas de atlas antes de construir o mundo.
- `OSMResidentialRenderer` preserva o ID da construção para o Editor, posiciona o modelo usando a pegada OSM e usa o quadro exato quando está disponível.
- Os sprites entram na camada `houseBody`, na silhueta distante `houseFar` e no grupo de cache estático `residential-buildings` por chunk.
- O renderer antigo `HouseRenderer` e o `PropertyRenderer` não são chamados no modo OSM.

## Testes

- `node --check` dos módulos JavaScript alterados: aprovado.
- `py_compile` dos scripts Python de Blender e pós-processamento: aprovado.
- `test:osm-residential-renderer`: aprovado.
- Verificação do catálogo: 472 quadros validados, 3.762 atribuições válidas, zero erros.
- HTTP do catálogo dinâmico: 200.
- HTTP de atlas dinâmico: 200.

## Limitações e próximos testes

- A biblioteca atual cobre casas unifamiliares/geminadas. Apartamentos, comércios, galpões, escolas e edifícios públicos não são transformados em casas; exigem famílias 3D próprias.
- `building=yes` só é tratado como casa quando está sem nome e tem área entre 28 e 220 m². É uma heurística, não uma classificação cadastral.
- O encaixe usa área, dimensões, orientação e aproximação pela via mais próxima; não significa que o modelo corresponda à arquitetura real da construção.
- O teste funcional isolado, a integridade dos atlas e a resposta HTTP foram validados. Ainda falta inspeção visual da cidade inteira e benchmark real de FPS, heap e VRAM.
- A biblioteca original continua marcada como candidata; o bake prova a integridade da geração e do carregamento, não substitui uma revisão artística das famílias.

## Localização

Cópia de teste: C:\Users\guilh\AppData\Local\Temp\aracatexas-game-osm-test-2026-12-23\

Saída dos sprites: `public/assets/environment/osm-residential-v1/`.

Relatório: `docs/OSM_RESIDENTIAL_MODELS_PILOT_2026-12-23.md`.

Não houve alteração na versão principal nem commit/push para o GitHub.