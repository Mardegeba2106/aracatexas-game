# Piloto de casas residenciais do World Builder

Data: 23/12/2026  
Status: camada experimental implementada, opt-in e validada em cópia isolada do Game.

## Objetivo

Testar o fluxo híbrido proposto para o Araçatexas:

1. O World Builder fornece a pegada, família, dimensões e alturas da casa.
2. O Game usa o seu renderer atual para construir o HouseSpec visual e selecionar um sprite já existente da biblioteca de arquitetura.
3. Colisão, LOD, culling, streaming e identidade do Editor continuam usando os sistemas já existentes do Game.

O piloto não substitui o gerador atual para o restante da cidade.

## Ativação e segurança

A camada só é ativada quando a URL contém:

\`?builderResidential=1\`

Exemplo da cópia isolada usada no teste:

\`http://127.0.0.1:4178/?builderResidential=1\`

Sem essa opção, o Game não busca o sidecar e segue com o fluxo atual de \`HouseRenderer\`.

O loader valida o formato do sidecar e o \`map_version\`. Se o arquivo não existir, estiver inválido ou pertencer a outra versão do mapa, o piloto é desativado e o Game usa o renderer original.

O piloto usa a cópia de teste em:

\`C:\\Users\\guilh\\AppData\\Local\\Temp\\aracatexas-stage5-ab-2026-12-23\\candidate\`

O pacote contém \`public/data/worldbuilder-residential.json\`. O \`public/data\` ativo do repositório Game não recebeu o sidecar e não foi substituído.

## Quatro casas selecionadas

Todos os quatro casos foram validados contra o \`planLotWall\` e \`buildHouseSpec\` reais do Game, usando os dados completos do mapa exportado. As dimensões e o alinhamento vieram do sidecar Python.

| Lote / House ID | Família | Dimensões (largura × profundidade) | Sprite/frame selecionado | Erro máximo |
|---|---|---:|---|---:|
| \`lot_a1ee8a3904e1_b\` | geminada_lote_estreito | 5,6 × 9,5 m | \`geminada_lote_estreito_a0960_mx\` | 0,004 px |
| \`lot_c813b4e6b9dc_a\` | popular_varanda | 7,2 × 8,8 m | \`popular_varanda_a0965_mx\` | 0,012 px |
| \`lot_f311d1efeeb3_a\` | terrea_contemporanea | 9,2 × 10,4 m | \`terrea_contemporanea_a0050_mx\` | 0,016 px |
| \`lot_f0a1df7a19b3_a\` | sobrado_contemporaneo | 9,0 × 10,8 m | \`sobrado_contemporaneo_a0050_mx\` | 0,002 px |

Os quatro frames existem nos atlas da biblioteca já carregada por \`WorldScene\`. Não foram criados sprites substitutos, nem foi aplicada rotação aproximada para forçar uma correspondência.

## Implementação

Arquivos novos:

- \`src/scenes/houses/builderResidentialSpec.js\`: adapta a geometria Python ao contrato de HouseSpec, com validações de modelo, dimensões, eixos, alinhamento e altura.
- \`scripts/test_builder_residential_pilot.mjs\`: teste de integração geométrica, planejamento real do lote e seleção de sprite/frame existente.

Arquivos alterados:

- \`src/scenes/WorldScene.js\`: carrega o sidecar apenas com a flag e valida a identidade do mapa.
- \`src/scenes/houses/HouseRenderer.js\`: aplica a geometria Python apenas aos quatro IDs do piloto. Mantém o seletor original de sprites, colisões, identidade de casa e camadas de LOD.

O adaptador calcula a pegada final no referencial de frente do lote, copia a altura Python e recompõe a silhueta para culling/LOD. A colisão continua sendo criada pelo mecanismo original do Game a partir dos quatro cantos da pegada.

Se o modelo não couber, a geometria não alinhar ou o sprite não possuir um frame válido, o código usa o HouseSpec original. O seletor nunca fabrica um frame inexistente.

Os contadores do piloto estão disponíveis em \`HouseRenderer.stats\`:

- \`builderPilotPrepared\`
- \`builderPilotRendered\`
- \`builderPilotSpriteHits\`
- \`builderPilotFallbacks\`
- \`builderPilotRejected\`

## Testes

O teste \`test_builder_residential_pilot.mjs\` passou para os quatro lotes e verifica:

- existência da casa e da família no sidecar;
- plano de lote calculado pelo Game usando suas ruas e regras atuais;
- encaixe do modelo no HouseSpec do Game;
- dimensões, alturas, identidade e pegada Python;
- retorno de \`chooseArchitectureFamilySprite\` para o ângulo real;
- existência do frame selecionado no JSON do atlas e do PNG correspondente.

A suíte na cópia candidata também passou:

- \`npm run build\`;
- \`test:editor\`;
- \`test:editor:ui\`;
- \`test:inspector\`;
- \`test:houses\`;
- \`test:properties\`;
- \`test:ownership\`;
- \`test:streaming\`;
- \`test:npc-runtime\`;
- \`test:npc-world-navigation\`;
- \`test:npc-lod\`.

A execução da interface do Editor teve uma primeira falha apenas ao apagar o perfil temporário do Chromium (\`EPERM\`), depois de as verificações da interface passarem. O perfil foi limpo e o mesmo teste foi repetido isoladamente com saída 0.

O build mantém o aviso já conhecido do Vite sobre o bundle Phaser acima de 500 kB; a compilação terminou com sucesso.

## Limites deste piloto

- São quatro casas, não uma migração das 1.413 casas do sidecar.
- O piloto usa a geometria Python da casa e os sprites existentes do Game.
- A composição de garagem, edícula, piscina, corredor, pátio e jardim ainda é criada pelo \`PropertyRenderer\` JavaScript. Os 8.929 componentes Python continuam preservados no sidecar, mas ainda não são a fonte de desenho no runtime.
- A página de teste foi aberta na cópia isolada do Game. A inspeção automatizada confirmou a presença da interface do jogo; não foi usado um screenshot validado para declarar equivalência visual final.
- A distribuição de famílias Python/JavaScript fora dos quatro casos continua sem migração global.

## Segurança do repositório ativo

O SHA-256 do \`public/data/map.json\` ativo permaneceu:

\`c89b7dc7a80063b6135e2c3d513bf25e3e91ca001e77c0c05863b9623dec653f\`

Backup pré-alteração:

\`C:\\Temp\\aracatexas-builder-residential-pilot-prechange-2026-12-23.zip\`

Não houve commit ou push. A flag continua desligada por padrão.
