# Otimização de atlas de sprites V1

Data: 2026-12-18

## Escopo
- A fábrica Blender, os modelos 3D e os renders originais não foram alterados.
- Foram processados 28 pares PNG/JSON das bibliotecas de casas: famílias arquitetônicas, perfis compactos e Compacta V3.
- Foram recortadas somente bordas totalmente transparentes, com margem de segurança de 2 pixels.
- Os frames foram reorganizados com MaxRects (sem rotação).
- Os atlas otimizados foram gravados em `public/assets/environment/optimized-atlases-v1/`.
- Os arquivos originais permanecem intactos.

## Integridade visual
- 845 frames comparados.
- 100% dos pixels visíveis idênticos aos originais.
- Nomes dos frames, sourceSize e pivôs preservados.
- Nenhum modelo, textura ou detalhe visível foi redesenhado ou descartado.

## Integração no jogo
Foram integrados somente os 19 atlas que reduzem a área real da textura. Os demais continuam usando os arquivos originais para evitar qualquer regressão de memória. Os catálogos originais continuam sendo carregados dos diretórios originais.

## Resultado dos atlas integrados
- 596 frames.
- Memória RGBA estimada: 252,29 MiB → 106,00 MiB.
- Economia estimada: 146,29 MiB (58,0%).
- PNGs transferidos: 12,24 MiB → 10,40 MiB (15,0%).

A estimativa de memória considera largura × altura × 4 bytes por textura. Não é uma medição direta de VRAM em execução.

## Validação
- Comparação pixel a pixel: aprovada.
- Teste de famílias arquitetônicas: aprovado.
- Teste de perfis compactos: aprovado.
- Teste Compacta V3: aprovado.
- Testes HouseSpec, faces e quads: aprovados.
- Teste de assets ambientais: aprovado.
- Build de produção: aprovado.

## Benchmark em execução
Teste A/B realizado em 18/12/2026, no mesmo Chrome headless, resolução 1280×720, SwiftShader, cache desativado, 5 s de aquecimento e 20 s de medição por versão. Foram carregados 26 atlas de casas em cada versão.

| Métrica | Original | Otimizada | Diferença |
|---|---:|---:|---:|
| Memória RGBA estimada das texturas carregadas | 312,30 MiB | 166,01 MiB | -146,29 MiB (-46,8%) |
| PNGs dos atlas (bytes codificados) | 17,34 MB | 15,41 MB | -1,93 MB (-11,1%) |
| Janela de carregamento dos PNGs | 322,1 ms | 244,6 ms | -24,1% |
| Soma das durações de requisição | 2.533,4 ms | 1.359,9 ms | -46,3% |
| FPS médio | 60,00 | 59,99 | sem diferença relevante |
| Tempo médio por quadro | 16,67 ms | 16,67 ms | sem diferença |

O FPS ficou limitado em aproximadamente 60 nas duas versões; portanto, este teste não demonstra ganho de FPS. O benchmark foi executado com renderização SwiftShader, não com a GPU física do computador. A redução de memória é estimada por largura × altura × 4 bytes das texturas efetivamente carregadas, não uma leitura direta da VRAM.

## Observações
- Os atlas não integrados permanecem sem alteração; alguns empacotamentos não reduziram a área de textura.
- O carregador de runtime foi alterado apenas para selecionar os atlas otimizados validados.
- Nenhum arquivo original foi removido.
- Alterações ainda não foram enviadas ao GitHub.
