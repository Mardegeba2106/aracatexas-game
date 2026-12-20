# Araçatexas — Documento Mestre do Projeto

> Documento de direção, estado e processo do projeto.  
> **Versão:** 1.0  
> **Data de criação:** 19/12/2026  
> **Repositório principal:** `Mardegeba2106/aracatexas-game`  
> **Repositório complementar:** `Mardegeba2106/aracatexas-world-builder`  
> **Branch de referência:** `main`

---

## 1. Por que este documento existe

Este documento foi criado após uma análise do repositório principal do Araçatexas, realizada em 19/12/2026, a pedido do responsável pelo projeto.

O desenvolvimento nasceu de uma visão construída gradualmente pelo usuário, com apoio de assistentes de IA (ChatGPT e Claude). Muitas decisões, ideias e prioridades foram surgindo durante as conversas e sendo transformadas em código. Esse processo foi produtivo para explorar possibilidades e construir rapidamente a base do mundo, mas também cria um risco: decisões importantes podem ficar espalhadas entre conversas, instruções temporárias, commits e arquivos de estado que deixam de acompanhar o projeto.

O objetivo deste documento é reunir a direção conhecida do jogo, distinguir o que já existe do que ainda é intenção, registrar a avaliação técnica inicial e estabelecer um processo simples para as próximas etapas.

**Este documento não é uma auditoria completa nem substitui a documentação técnica dos módulos.** É uma referência de produto e gestão. Os detalhes de implementação continuam nos arquivos especializados, como `ARCHITECTURE.md`, `CLAUDE.md`, `CURRENT_STATE.md` e `REVIEW_NOTES.md`.

### Como a análise foi feita

A análise consultou, no estado disponível da branch `main`:

- Estrutura e arquivos do repositório;
- `README.md`, `ARCHITECTURE.md`, `CLAUDE.md`, `CURRENT_STATE.md` e `REVIEW_NOTES.md`;
- Código da cena principal e dos sistemas de mundo, incluindo `WorldScene.js` e `WorldChunkManager.js`;
- Histórico recente de commits, com atenção às alterações de mundo, ruas, calçadas, casas e arquitetura visual;
- Evidências documentadas sobre testes, ferramentas de desenvolvimento e preparação dos dados geográficos.

A análise foi estática e documental. **Não foram executados o jogo, a suíte de testes, o build, nem testes manuais em navegador ou celular durante a criação deste documento.** Portanto, os resultados de testes mencionados aqui são registros encontrados na documentação do projeto, não execuções feitas nesta revisão.

---

## 2. Visão do produto

Araçatexas é um jogo independente de exploração urbana e simulação/RPG em visão top-down, inspirado em Araçatuba-SP.

A identidade central do projeto é permitir que o jogador explore uma cidade com referências geográficas reais e uma identidade visual própria, em vez de percorrer apenas um cenário genérico. A cidade deve funcionar como espaço de exploração, convivência, descoberta e atividades.

### Direção desejada

- Cidade inspirada em Araçatuba, com regiões e pontos reconhecíveis;
- Visão top-down e linguagem visual de pixel art, com referência de escala de sprites de 32x32;
- Ruas, quadras, terrenos, casas, comércios e espaços urbanos coerentes;
- Personagem controlável e exploração a pé;
- NPCs com presença, diálogos e rotinas;
- Atividades, empregos, economia e propriedades;
- Veículos e deslocamento urbano;
- Organizações, conflitos, combate e sistemas de segurança, conforme a definição futura do tom do jogo;
- Multiplayer como objetivo de longo prazo, com uma primeira meta de aproximadamente 20 jogadores simultâneos.

Esses pontos representam a visão desejada. A presença de um item nesta lista **não significa que ele já esteja implementado**.

### Princípio de produto

A cidade não deve ser apenas um mapa bonito. Ela precisa oferecer motivos para o jogador circular, conhecer lugares, encontrar pessoas, tomar decisões e retornar ao jogo.

Por isso, a evolução do projeto deve equilibrar três dimensões:

1. **Mundo:** geografia, construções, arte e ambientação;
2. **Sistemas:** regras, simulação, dados, interação e persistência;
3. **Experiência:** objetivos, atividades, feedback, progressão e diversão.

---

## 3. Estado do projeto na data da análise

O projeto possui uma fundação técnica e visual relevante, mas ainda está em uma fase de construção do mundo e de consolidação do protótipo. O gameplay observado no código consultado é inicial.

### 3.1 Base geográfica e mundo

Evidências encontradas na documentação e no código:

- Phaser 3 e JavaScript, com Vite no fluxo de desenvolvimento;
- Dados geográficos preparados em EPSG:32722;
- Integração com dados do OpenStreetMap;
- Mundo organizado em chunks, com carregamento conforme a região visível;
- Geometrias de ruas, quadras e lotes;
- Índice de vias utilizado por sistemas de mundo;
- Tratamento de lotes que atravessam quadras;
- Planejamento de muros compartilhados entre terrenos;
- Colisões e estruturas espaciais utilizadas pela movimentação;
- Minimapa e mapa expandido.

A documentação de estado registra um recorte de aproximadamente 650 metros de raio e uma base com 150 quadras e 1.341 lotes. Esses números devem ser tratados como os números registrados na documentação consultada, não como uma nova medição feita nesta análise.

### 3.2 Construções e identidade visual

O histórico recente mostra investimento significativo na construção visual:

- Casas procedurais e composições residenciais;
- Famílias arquitetônicas com sprites associados a terrenos;
- Fachadas, telhados, muros e portões;
- Tratamento de terrenos de uso misto e fachadas comerciais;
- Otimização de atlases de sprites;
- Ajustes de ruas, calçadas, curvas e rotatórias.

Esse trabalho fortalece a identidade visual e a sensação de cidade. É uma frente importante, mas não deve consumir sozinha todo o esforço de desenvolvimento.

### 3.3 Ferramentas de desenvolvimento

O repositório documenta ferramentas internas úteis:

- **F3:** painel de desempenho;
- **F6:** câmera livre;
- **F7:** World Inspector;
- **F8:** World Editor;
- **F9:** busca de elementos e construções;
- **M:** mapa expandido.

Essas ferramentas ajudam a inspecionar, ajustar e validar o mundo. Elas são infraestrutura de desenvolvimento, não funcionalidades de gameplay destinadas necessariamente ao jogador final.

### 3.4 Gameplay observado

No trecho de código consultado, foram identificados:

- Movimentação do personagem por teclado;
- Controles touch;
- Animações direcionais;
- Colisões com elementos do mundo;
- Câmera acompanhando o personagem;
- Interação básica por tecla/botão;
- Mensagens de proximidade de construções e vias.

A interação atual consultada é principalmente informativa: identifica uma construção ou via próxima e mostra uma mensagem. Isso é uma base para interação, mas ainda não constitui um ciclo de gameplay completo.

### 3.5 Sistemas que permanecem como visão futura

Não devem ser tratados como concluídos sem implementação e validação específicas:

- Multiplayer e sincronização entre jogadores;
- NPCs com rotinas e comportamento persistente;
- Empregos e economia;
- Inventário completo;
- Propriedades com ciclo de compra, posse e uso;
- Missões e progressão;
- Veículos funcionais;
- Organizações, combate e polícia;
- Persistência de mundo e de progresso em escala de jogo.

---

## 4. Avaliação crítica inicial

Esta avaliação é qualitativa e baseada na inspeção documental e estática descrita acima. Não é uma certificação de qualidade, nem resultado de benchmark.

### Pontos fortes

1. **Identidade clara:** a inspiração em Araçatuba diferencia o projeto e dá uma direção concreta para o mundo.
2. **Fundação geográfica:** o uso de dados reais, projeção adequada e geometria preparada é uma base técnica relevante.
3. **Ferramentas próprias:** câmera livre, Inspector, Editor e busca ajudam a trabalhar em um mundo espacial complexo.
4. **Preocupação com testes:** há testes automatizados e registros de validação para vários sistemas.
5. **Histórico de melhorias incrementais:** os commits recentes mostram correções e otimizações específicas, em vez de apenas grandes reescritas.
6. **Regras para assistentes:** o `CLAUDE.md` já estabelece limites úteis para investigar antes de alterar, preservar sistemas existentes e não declarar testes que não foram executados.

### Riscos e pontos de atenção

#### 4.1 Desequilíbrio entre mundo visual e gameplay

O investimento recente está concentrado em construções, sprites, fachadas, ruas e calçadas. Isso é compreensível nesta etapa, mas o jogo precisa começar a provar que o mundo oferece atividades interessantes.

**Direção:** manter melhorias visuais necessárias, mas priorizar uma pequena experiência jogável que una exploração, NPC, interação e objetivo.

#### 4.2 Concentração de responsabilidades em arquivos grandes

Na inspeção realizada, `WorldChunkManager.js` tem aproximadamente 2.395 linhas e `WorldScene.js` aproximadamente 916 linhas.

O tamanho, isoladamente, não prova um defeito. Porém, a concentração de responsabilidades aumenta o custo de manutenção e o risco de conflitos quando novos sistemas forem adicionados.

**Direção:** não reescrever esses arquivos por tamanho. Extrair responsabilidades de forma incremental quando uma nova funcionalidade justificar a separação, preservando testes e comportamento existente.

#### 4.3 Documentação de estado desatualizada

O `CURRENT_STATE.md` contém informações de diferentes momentos. O cabeçalho apresenta um modelo de 08/12/2026, mas o campo de última atualização indica 21/11/2026. Além disso, algumas descrições não refletem integralmente as alterações visíveis no histórico posterior.

**Direção:** atualizar o estado ao final de cada entrega significativa e registrar explicitamente a data da última verificação.

#### 4.4 Testes documentados não equivalem a validação atual

Existem scripts e registros de testes, mas esta análise não os executou. A documentação também alerta que testes automatizados em navegador não substituem a inspeção visual em navegador normal e em dispositivos reais.

**Direção:** cada tarefa deve declarar o que foi testado, o que não foi testado e o que ainda depende de avaliação manual.

#### 4.5 Multiplayer é uma meta arquitetural de longo prazo

Multiplayer afeta autoridade do servidor, sincronização, persistência, segurança, rede, estado dos jogadores e arquitetura de simulação.

**Direção:** não implementar multiplayer apenas por entusiasmo ou como próximo grande sistema. Primeiro definir um ciclo single-player consistente e documentar os requisitos de rede e persistência que possam influenciar decisões estruturais.

---

## 5. Fases de desenvolvimento

As fases abaixo são uma proposta de organização. Elas não afirmam que todos os itens de uma fase estejam completos, nem exigem que o trabalho seja estritamente linear.

### Fase 1 — Fundação técnica e geográfica

**Estado estimado:** avançada, com validações contínuas necessárias.

Objetivos:
- Preparação dos dados geográficos;
- Carregamento e streaming por chunks;
- Geometria de ruas, quadras e terrenos;
- Colisões;
- Ferramentas de inspeção e edição;
- Testes dos sistemas fundamentais.

Critério para considerar estável:
- Preparação reproduzível;
- Dados consistentes;
- Streaming e colisões sem regressões conhecidas;
- Build e testes relevantes passando;
- Documentação atualizada.

### Fase 2 — Mundo visual e identidade urbana

**Estado estimado:** avançada, ainda em evolução.

Objetivos:
- Casas e famílias arquitetônicas;
- Comércios e construções;
- Ruas, calçadas, muros e portões;
- Vegetação, mobiliário e elementos urbanos;
- Pontos de referência de Araçatuba;
- Coerência visual entre os elementos.

Critério para considerar estável:
- Região de demonstração visualmente coerente;
- Ausência de problemas graves de escala, sobreposição e colisão;
- Desempenho aceitável nos dispositivos-alvo;
- Validação visual manual.

### Fase 3 — Primeiro ciclo de gameplay

**Estado estimado:** próxima prioridade recomendada.

Objetivo: provar que o mundo pode oferecer uma experiência interessante, não apenas ser explorado visualmente.

Escopo sugerido para a primeira fatia vertical:
1. Personagem consegue explorar uma região pequena;
2. Existe ao menos um NPC identificável;
3. O jogador consegue iniciar e concluir uma conversa;
4. Existe uma atividade simples com começo, ação e conclusão;
5. O jogo fornece feedback claro;
6. Uma recompensa, mudança de estado ou consequência é percebida;
7. O ciclo pode ser repetido sem quebrar o estado do jogo.

A atividade específica deve ser escolhida antes da implementação. Não assumir ainda emprego, missão, entrega ou combate como decisão definitiva.

Critério de conclusão:
- Um jogador novo consegue entender o objetivo sem explicação externa;
- A atividade funciona do início ao fim;
- O fluxo é testado em teclado e touch, quando aplicável;
- A experiência é observada por pelo menos uma pessoa além de quem desenvolveu.

### Fase 4 — Simulação urbana

Objetivos possíveis:
- NPCs com rotinas;
- Estabelecimentos e serviços;
- Empregos e atividades;
- Economia;
- Inventário;
- Propriedades;
- Veículos;
- Persistência do progresso.

Regra: introduzir um sistema por vez, começando por uma versão mínima que se conecte ao ciclo de gameplay existente.

### Fase 5 — Multiplayer

Objetivos a especificar antes de implementar:
- Modelo cliente-servidor e autoridade do estado;
- Identidade e sessão dos jogadores;
- Sincronização de posição e ações;
- Persistência;
- Tratamento de desconexão e reconexão;
- Segurança e validação no servidor;
- Testes de carga;
- Meta inicial de aproximadamente 20 jogadores simultâneos.

A meta de jogadores é uma intenção de produto, não uma capacidade já comprovada.

### Fase 6 — Produto e distribuição

Objetivos:
- Interface final;
- Onboarding e tutorial;
- Opções e acessibilidade;
- Otimização;
- Testes em dispositivos-alvo;
- Empacotamento e distribuição;
- Monitoramento de erros e atualizações.

---

## 6. Prioridade recomendada para o próximo marco

**Próximo marco: uma fatia vertical jogável em uma região pequena.**

O objetivo não é aumentar o tamanho do mapa nem adicionar muitos sistemas. É conectar o que já existe a uma experiência concreta.

### Entregas do marco

- Escolher uma área pequena e representativa;
- Garantir que personagem, cenário e colisões funcionem nessa área;
- Criar um NPC simples;
- Criar diálogo/interação;
- Criar uma atividade curta;
- Criar feedback de conclusão;
- Testar o ciclo completo;
- Registrar limitações e próximos passos.

### O que não deve entrar automaticamente neste marco

- Multiplayer;
- Economia completa;
- Sistema completo de propriedades;
- Vários tipos de veículos;
- Centenas de NPCs;
- Reescrita ampla da arquitetura;
- Expansão indiscriminada do mapa.

Novas ideias podem ser registradas no backlog, mas não devem entrar no marco sem avaliação de prioridade.

---

## 7. Processo oficial de desenvolvimento

Toda funcionalidade relevante deve passar pelo seguinte ciclo:

1. **Ideia e problema:** qual necessidade do jogo estamos resolvendo?
2. **Escopo:** o que entra e o que fica explicitamente de fora?
3. **Investigação:** quais arquivos, sistemas, dados e testes serão afetados?
4. **Plano:** qual é a menor implementação verificável?
5. **Implementação:** realizar mudanças pequenas e localizadas.
6. **Revisão:** conferir arquitetura, legibilidade, dependências e regressões possíveis.
7. **Testes:** executar os testes direcionados e o build quando aplicável.
8. **Validação de experiência:** verificar visualmente e testar com controles/dispositivos relevantes.
9. **Aprovação:** o responsável pelo projeto avalia o resultado.
10. **Integração e documentação:** registrar o que mudou, os testes, as limitações e o próximo passo.

### Definição de pronto

Uma tarefa não está concluída apenas porque o código foi escrito.

Ela só pode ser marcada como concluída quando:
- O escopo combinado foi atendido;
- Não há erro conhecido relevante introduzido pela mudança;
- Os testes pertinentes foram executados ou a ausência deles foi justificada;
- A validação manual necessária foi feita ou ficou explicitamente pendente;
- A documentação afetada foi atualizada;
- O responsável pelo projeto aprovou o resultado, quando a mudança altera a experiência ou a direção do produto.

### Regras de proteção

- Não reescrever sistemas inteiros quando uma alteração localizada resolver;
- Não duplicar sistemas existentes;
- Não adicionar dependências sem justificativa;
- Não misturar várias funcionalidades grandes em uma única tarefa;
- Não tratar protótipos e prévias como funcionalidades finalizadas;
- Não declarar teste, build ou validação que não foi executado;
- Não fazer alterações destrutivas, commits, pushes, merges ou deploys sem autorização explícita do responsável;
- Antes de editar, verificar branch e estado do Git;
- Preservar alterações locais e trabalho não commitado.

---

## 8. Papéis no desenvolvimento assistido por IA

A divisão abaixo organiza responsabilidades e não substitui revisão humana.

### Responsável pelo projeto — usuário

- Define a visão e a identidade do jogo;
- Escolhe prioridades;
- Decide trade-offs de produto;
- Aprova mudanças relevantes;
- Testa e avalia a experiência como jogador.

### ChatGPT — planejamento e revisão

- Ajuda a transformar ideias em requisitos;
- Questiona escopo e prioridades;
- Analisa arquitetura e riscos;
- Revisa planos e alterações;
- Ajuda a manter este documento e o estado do projeto coerentes.

### Claude — implementação e investigação técnica

- Investiga os arquivos relacionados à tarefa;
- Propõe e implementa mudanças dentro do escopo;
- Executa testes e ferramentas disponíveis;
- Relata arquivos alterados, resultados e limitações.

As ferramentas de IA não são fontes infalíveis. Decisões importantes devem ser conferidas no código, nos testes e no comportamento observado.

---

## 9. Registro de decisões e mudanças

Decisões que alterem a direção do produto ou a arquitetura devem ser registradas de forma curta, contendo:

- Data;
- Decisão;
- Motivo;
- Alternativas consideradas;
- Consequências e sistemas afetados.

Este documento registra a primeira decisão de gestão:

**19/12/2026 — Criar uma referência central de produto e processo.**  
Motivo: o desenvolvimento cresceu a partir de ideias distribuídas entre o responsável pelo projeto e assistentes de IA. A análise identificou a necessidade de consolidar visão, estado, prioridades e critérios de conclusão para reduzir contradições e trabalho disperso.

---

## 10. Backlog inicial de gestão

Itens para organizar e priorizar, não uma autorização automática para implementar:

- [ ] Atualizar `CURRENT_STATE.md` para refletir o estado real da branch principal;
- [ ] Revisar divergências entre `README.md`, `CURRENT_STATE.md` e o comportamento atual;
- [ ] Definir a região da primeira fatia vertical;
- [ ] Definir a primeira atividade jogável;
- [ ] Especificar o primeiro NPC e seu comportamento mínimo;
- [ ] Mapear os sistemas de interação existentes antes de criar novos;
- [ ] Definir uma matriz mínima de testes para desktop e celular;
- [ ] Avaliar a separação incremental de responsabilidades dos arquivos grandes;
- [ ] Registrar requisitos de arquitetura que o multiplayer futuro poderá impor, sem antecipar sua implementação.

---

## 11. Como manter este documento útil

Este documento deve ser atualizado quando houver:
- Mudança de visão ou prioridade;
- Conclusão de uma fase ou marco;
- Decisão arquitetural relevante;
- Alteração importante no estado real do jogo;
- Mudança na divisão de responsabilidades;
- Identificação de um risco que altere o planejamento.

Não é necessário atualizar este documento a cada pequeno commit. Para alterações cotidianas, usar a documentação técnica e o resumo de estado. O Documento Mestre deve permanecer como referência de direção, não como diário de cada linha de código.

**Regra final:** manter sempre clara a diferença entre visão, planejado, em desenvolvimento, implementado e validado.

## 12. Referência técnica complementar

O histórico detalhado de otimizações de renderização, descarte visual, limites de chunks, benchmarks e testes executados está em [Registro técnico de otimização da renderização](RENDERING_OPTIMIZATION_LOG.md). Este registro técnico deve ser atualizado em marcos de desempenho; o Documento Mestre permanece como referência de direção e gestão.
