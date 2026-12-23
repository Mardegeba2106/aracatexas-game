# Povoamento dinâmico de NPCs — V1

**Data:** 22/12/2026\
**Estado:** implementado localmente; ainda não publicado no GitHub.

## Objetivo

Manter ruas povoadas conforme o jogador explora o mapa, sem criar NPCs ilimitados nem simular todos com a mesma frequência.

## Parâmetros

- Limite de agentes: 64.
- Meta local: até 48 NPCs em um raio de 3.400 px.
- Meta de presença: 16 NPCs na vizinhança visível (câmera + margem de pré-carregamento de 144 px). Nem todos aparecem imediatamente: entram caminhando quando existe uma rota válida pela calçada.
- Reserva distante: agentes acima de 3.600 px entram em hibernação.
- Reciclagem: agentes além de 3.760 px podem ser reposicionados em novos pontos válidos.
- Atualização do povoamento: a cada 800 ms.
- Lote máximo de reposição: 16 agentes por ciclo.
- O sistema procura novas áreas quando o jogador se afasta mais de 520 px da âncora anterior ou quando a densidade local/visível cai abaixo da meta.

## Como funciona

1. O grafo de calçadas é construído uma vez a partir do índice viário.
2. Na inicialização, os NPCs são posicionados fora do enquadramento, em pontos seguros das calçadas.
3. Os NPCs com uma rota contínua até o enquadramento recebem um destino de entrada e caminham para dentro da cena.
4. Ao explorar uma nova região, os NPCs que ficaram muito longe e fora da câmera são reaproveitados em novas calçadas.
5. A identidade de perfil é preservada durante a reciclagem; cérebro, patrulha e destino são recriados para a nova calçada.
6. O sprite e o marcador começam ocultos e só são habilitados na margem de aproximação da câmera. O destino da entrada fica dentro do retângulo real da câmera.
7. O limite de 64 evita crescimento sem controle de sprites, marcadores e agentes.

## Densidade por calçada

Uma rua longa não fica limitada a um NPC por linha inteira. O gerador oferece vários slots ao longo de uma trilha, usando os nós de navegação como posições candidatas. A seleção aplica distância mínima entre personagens e rejeita pontos bloqueados por colisões existentes.

## LOD de simulação

O LOD segue separado do povoamento:

- Até 640 px: cérebro completo por quadro.
- Até 1.800 px: atualização em intervalos de 100 ms.
- Até 3.600 px: atualização simplificada em intervalos de 250 ms.
- Acima de 3.600 px: sem simulação/renderização até voltar ao entorno.

## Limitações conhecidas

- A navegação ainda acompanha trilhas contínuas da mesma via.
- Não há travessias entre calçadas em cruzamentos; NPCs não atravessam ruas nesta versão.
- Não há colisão física entre NPCs.
- O povoamento usa posições de calçada e as colisões disponíveis. Praças, interiores e pontos de interesse ainda não são fontes de spawn.
- A quantidade de entradas naturais depende das calçadas conectadas ao enquadramento. No spawn atual, a validação encontrou 4 pontos candidatos e selecionou 2 rotas de entrada; por isso, os primeiros NPCs podem entrar aos poucos, não todos de uma vez.
- O teste automatizado simulou a aproximação e confirmou NPCs cruzando a borda real da câmera. Contagens observadas no teste: 3 no spawn, 8 na região remota e 4 no retorno; os valores dependem das ruas disponíveis e do tempo de simulação.
- O teste automatizado de runtime usa Chromium headless com SwiftShader. A bateria funcional passou, mas ainda falta medir FPS em GPU real com 64 NPCs.

## Validação

Aprovados em 22/12/2026:

- npm.cmd run build
- npm.cmd run test:npc-ai
- npm.cmd run test:npc-world-navigation
- npm.cmd run test:npc-lod
- npm.cmd run test:npc-runtime
- npm.cmd run test:streaming
- npm.cmd run test:freecam
- npm.cmd run test:walls
- npm.cmd run test:ownership
- npm.cmd run test:properties

O teste de runtime confirmou:
- 64 agentes no limite configurado.
- Nenhum NPC dentro do enquadramento no instante inicial.
- NPCs entraram caminhando: 3 no spawn, 8 na região remota e 4 no retorno, após simulação controlada.
- 50 NPCs locais depois de viajar para outra região e 50 no retorno.
- 64 agentes mantidos dentro do limite, com reciclagem nos dois sentidos.
- Zero NPCs posicionados dentro das colisões verificadas.
- Zero erros de console.

## Arquivos principais

- src/scenes/WorldScene.js
- src/ai/NpcLod.js
- src/ai/NpcBrain.js
- scripts/test_npc_runtime.mjs
