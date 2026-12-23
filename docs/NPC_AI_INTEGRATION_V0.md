# Araçatexas — IA de NPCs e LOD (piloto)

Data: 22/12/2026

## O que está integrado

O LOD de IA usa quatro níveis por distância do jogador: próximo (até 640 px, atualização a cada quadro), médio (641–1.800 px, atualização a cada 100 ms), distante (1.801–3.600 px, atualização a cada 250 ms e sem reações sociais) e dormindo (acima de 3.600 px, sem simulação nem renderização até o jogador se aproximar). O painel F3 mostra a distribuição atual. NPCs dormindo mantêm seus dados em memória para acordar quando o jogador se aproxima.

A cena principal cria até 24 NPCs ao carregar o mapa: 14 pedestres, 5 moradores, 3 comerciantes e 2 guardas. Eles reutilizam o spritesheet do protagonista sem tint global; a cor do perfil aparece num marcador discreto junto aos pés e a ordenação de profundidade é a mesma do jogo.

A navegação é construída no carregamento a partir de `mapData.roadIndex`, sem depender dos chunks estarem carregados. Para cada linha de via que recebe calçada segundo as regras atuais de `WorldChunkManager.getSidewalkWidthMeters`, o gerador cria duas trilhas paralelas, posicionadas no centro das faixas de calçada. Os caminhos são reamostrados em intervalos de até 88 pixels.

Métricas do mapa atual:
- 210 vias no índice.
- 183 vias recebem calçada.
- 2.241 trilhas de calçada.
- 13.660 nós e 11.419 arestas.

Os NPCs patrulham pontos de uma mesma linha contínua de calçada. A* calcula a rota até o próximo ponto. O movimento respeita as colisões já carregadas de casas, muros, árvores e outros objetos. Quando um obstáculo bloqueia a rota, o cérebro tenta um desvio lateral curto, limitado a 32–36 px em relação ao segmento da calçada, e retoma o destino original. A reação ao protagonista varia por perfil: pedestre ignora, morador e comerciante cumprimentam, guarda entra em alerta. As cores dos perfis aparecem em marcadores nos pés; o sprite mantém a paleta original para não tingir a pele.

## Arquivos

- `src/ai/navigation.js`: grafo e A*.
- `src/ai/NpcBrain.js`: estados, patrulha, deslocamento, reação, detecção de bloqueio e desvio lateral de obstáculos.
- `src/ai/NpcProfiles.js`: perfis de pedestre, morador, comerciante e guarda.
- `src/ai/NpcLod.js`: níveis de simulação por distância do jogador.
- `src/ai/worldNavigation.js`: geração das trilhas a partir das vias e calçadas.
- `src/scenes/WorldScene.js`: criação dos sprites, atualização da IA e colisões com raio individual.

## Limitações desta versão

- A navegação não conecta ainda as calçadas de ruas diferentes nos cruzamentos; portanto, os NPCs não atravessam ruas por faixas de pedestres nesta versão.
- As rotinas por horário existem no cérebro, mas o jogo ainda não possui relógio de mundo integrado; nesta integração os 24 NPCs usam patrulha.
- Reações são estados visuais, não diálogos, missões ou combate.
- NPCs ainda não colidem uns com os outros.
- O sistema não está ligado ao multiplayer e ainda não tem autoridade de servidor.
- O spritesheet do jogador ainda é reutilizado; personagens, roupas e animações próprios ficam para uma etapa de arte.

## Testes

- `npm.cmd run test:npc-ai`: estados, A*, rotina, reação, bloqueio, passo de simulação distante e desvio de obstáculo circular.
- `npm.cmd run test:npc-lod`: classificação e intervalos dos níveis de LOD.
- `npm.cmd run test:npc-world-navigation`: largura das calçadas, afastamento do eixo da rua, construção do grafo e rotas no mapa real.
- `npm.cmd run test:npc-runtime`: abre o jogo em Chrome headless, confirma 24 NPCs, os quatro níveis de LOD, marcadores sem tint no sprite e deslocamento sem erros de console.
- `npm.cmd run build`: build de produção.

O teste integrado de desenvolvimento `node scripts/e2e_dev_tools.mjs` também foi executado com a URL padrão do projeto e passou, incluindo câmera livre, Inspector, seleção, medidor, LOD, streaming e colisões.

## Desativar rapidamente

A chamada `this.createNpcPopulation()` em `WorldScene.buildWorld()` controla a criação inicial. Removê-la ou condicioná-la desativa a população sem apagar os módulos de IA.
