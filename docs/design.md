# Design: Red x Blue

Base: `SPEC.md` e o piso anti-slop (`design-frontend`). Interface só em pt-BR.

## Direção

Um exercício red team x blue team impresso: papel branco, tinta preta, filetes grossos, cantos retos (`border-radius: 2px`), sem sombras, sem gradientes, sem cards dentro de cards. A cor diz em que time se está. O momento de identidade é a tela de time, partida ao meio. O código aparece em bloco preto com numeração.

Tema claro único, com faixas pretas. Sem emoji. Sem CAIXA ALTA. Sem strings unidas por "·".

## Tokens

```css
:root {
  --paper: #FFFFFF;
  --ink: #0E0E10;          /* texto; 19:1 no branco */
  --ink-2: #55555C;        /* texto secundário; 7,4:1 */
  --rule: #D9D9DD;         /* filete decorativo */
  --edge: #86868E;         /* borda de controle; 3,6:1 */
  --red: #C8101E;          /* branco sobre ele 5,9:1 */
  --red-dark: #9B0A15;     /* 8,6:1 */
  --red-wash: #FDECEE;
  --red-on-ink: #FF5A63;   /* 6,3:1 no preto */
  --blue: #1257B8;         /* 6,8:1 */
  --blue-dark: #0C3F88;    /* 10:1 */
  --blue-wash: #E8F0FC;
  --blue-on-ink: #6FB0FF;  /* 8,6:1 */
  --code-text: #F4F4F5;
  --code-dim: #A1A1AA;     /* 7,5:1 no preto */
  --wrong-code: #3A0A0F;

  --team: var(--red); --team-dark: var(--red-dark);
  --team-wash: var(--red-wash); --team-on-ink: var(--red-on-ink);

  --font-display: Bahnschrift, "DIN Alternate", "Roboto Condensed", "sans-serif-condensed", "Arial Narrow", system-ui, sans-serif;
  --font-body: system-ui, -apple-system, "Segoe UI", sans-serif;
  --font-mono: "Cascadia Mono", Consolas, "SF Mono", Menlo, "Roboto Mono", monospace;
}
[data-team="b"] { --team: var(--blue); --team-dark: var(--blue-dark);
  --team-wash: var(--blue-wash); --team-on-ink: var(--blue-on-ink); }
```

Sem arquivos de fonte e sem CDN.

| uso | fonte | tamanho |
|---|---|---|
| h1 | display 700, `font-stretch: 85%`, linha 1 | `clamp(2.75rem, 9vw, 4.5rem)` |
| nome de time | display 700 | `clamp(3rem, 12vw, 6rem)` |
| h2 e nomes de seção | display 600 | 1.5rem |
| enunciado | body 500, linha 1.45, máx. 62ch | `clamp(1.125rem, 2.4vw, 1.375rem)` |
| alternativas e texto | body 400, linha 1.5 | 1rem (nunca menor que isso nas alternativas) |
| secundário | body | 0.875rem |
| código | mono, linha 1.55 | 0.875rem (PC 0.9375rem) |

Números de placar: `font-variant-numeric: tabular-nums`.

## Fluxo

```
Início (#/) -> Seção: escolher time (#/ad) -> Modo (#/ad/r) -> Rodada -> Resultado
                                                   ^                        |
                                                   +------------------------+
```

- Roteamento por hash. A rodada não tem URL própria: recarregar volta à tela de Modo.
- A cada troca de tela: rolar ao topo, atualizar `document.title` e focar o `h1` (`tabindex="-1"`).
- "Voltar" do navegador e "Menu" durante a rodada abrem a confirmação, se houver ao menos um item respondido ou uma seleção feita.

Breakpoint único: `760px`. Container de 1040px centralizado (rodada: 760px). Margem lateral de 16px no celular e 32px no PC.

Barra superior (todas as telas): fundo `--ink`, 56px. À esquerda, "Red x Blue" em display, link para o início. À direita, na seção/modo, "Voltar"; na rodada, "Menu". Abaixo dela, fora do início, faixa de 6px em `--team` (na tela de time, sem faixa).

## Telas

### 1. Início

```
PC                                            Celular
[barra preta]                                 [barra]
Red x Blue                                    Red x Blue
Ataque de um lado, correção do outro.         Ataque de um lado...
Escolha uma seção.                            ------------------------
===================================           Active Directory
Active Directory     | Web                    0 de 112 vistos
0 de 112 vistos      | 0 de 112 vistos        [====----|--------]
[====--|------]      | [------|------]        ------------------------
-------------------- | ------------           Web ...
...
Zerar progresso
```

- Lista, não grade de cards: cada linha é um link inteiro (mín. 72px), separado por filete de 1px `--rule`; filete de 3px `--ink` acima da lista. PC: 2 colunas; celular: 1.
- "IA e segurança" (a maior) ocupa a largura toda, como primeira linha no PC e no celular.
- Barra de progresso de 6px dividida ao meio: metade esquerda enche em `--red` (vistos red), metade direita em `--blue` (vistos blue). É `aria-hidden`; o texto do link diz "Active Directory, 12 de 112 vistos, 8 no red e 4 no blue". Mostrar os números visíveis também: "12 de 112 vistos".
- Rodapé: botão de texto "Zerar progresso".

### 2. Escolher time

Título pequeno com o nome da seção (h1). Abaixo, dois links enormes preenchendo o resto da tela (`min-height: calc(100dvh - 140px)`): PC lado a lado, celular empilhados.

| lado | fundo | textos |
|---|---|---|
| Red | `--red` | "Red" / "Como o ataque funciona." / "12 de 56 vistos" / "Melhor rodada: 8 de 10" |
| Blue | `--blue` | "Blue" / "Como detectar e corrigir." / idem |

Texto branco, alinhado embaixo à esquerda. Sem melhor resultado: "Nenhuma rodada ainda". Os totais vêm dos dados, nunca fixos. Hover: fundo passa ao `-dark`. Foco: contorno branco de 3px por dentro (`outline-offset: -8px`).

### 3. Modo

h1: "Active Directory, red" (cor do texto `--ink`; o time é indicado pela faixa e pelo nome).

- Botão principal, largo, fundo `--team`: "Tudo misturado" com a linha "10 itens sorteados".
- Lista com filetes, uma linha por tipo (link, mín. 64px): nome, uma frase, "n de m vistos" à direita.

| tipo | nome | frase |
|---|---|---|
| vf | Verdadeiro ou falso | Julgue a afirmação. |
| cloze | Complete o parágrafo | Preencha as lacunas. |
| d2n | Que nome é esse? | Leia a descrição e escolha o nome. |
| n2d | O que é isso? | Leia o nome e escolha a descrição. |
| line | Ache a falha | Toque na linha errada. |
| order | Ordene os passos | Monte a sequência certa. |

- Separado por filete preto: "Revisar erros (3)". Sem erros: desabilitado, com o texto "Nenhum erro para revisar".
- Tipos com menos de 10 itens (line, order): rodada com o que houver; a linha diz "Rodada de 6 itens".

### 4. Rodada (estrutura comum)

```
[barra: Red x Blue                               Menu]
[faixa do time]
Active Directory, red          Item 3 de 10   Acertos: 2
[■■■ □□□□□□□]   10 segmentos
Ache a falha
Qual linha é o problema?                      <- enunciado
[área do jogo]
[retorno: aparece depois de enviar]
[                Enviar                ]      <- celular: fixo no rodapé
```

- Um `<form>` por item. Botão único que começa como "Enviar" (desabilitado até haver resposta completa) e vira "Próxima" (no último, "Ver resultado").
- Nunca enviar no clique na alternativa.
- Botão: 52px, fundo `--ink`, texto branco, largura total no celular, 220px alinhado à direita no PC. Desabilitado: fundo `--paper`, borda `--edge`, texto `--ink-2`.
- Celular: botão em barra `position: sticky; bottom: 0`, fundo branco, `padding-bottom: env(safe-area-inset-bottom)`.
- Segmentos: atual com borda `--team`, acerto cheio `--ink`, erro cheio `--red` com traço diagonal branco. `aria-hidden` (o texto acima informa).

### Marcação de estados (vale para todos os tipos)

Não há verde. O resultado é dado por preenchimento, forma da borda, ícone e texto, nunca só por cor.

| estado | aparência |
|---|---|
| neutro | fundo branco, borda 1px `--edge` |
| hover | borda `--ink` |
| selecionado | borda 2px `--team`, fundo `--team-wash`, marcador cheio |
| certo | fundo `--ink`, texto branco, ícone de visto, texto "Certa" |
| errado (escolhido) | fundo `--red-wash`, borda 2px tracejada `--red-dark`, ícone X, texto "Sua resposta" |

Compensar a diferença de espessura com `padding` ou `box-shadow: inset`, para nada pular.

### Retorno

Bloco sem card: filete superior de 4px (`--ink` se acertou, `--red` se errou), título "Certo." ou "Errado.", e a explicação `e`. No erro de `cloze` e `order`, incluir "Resposta certa:" antes da explicação. Rolar até ele só se estiver fora da tela (sem `smooth` com `prefers-reduced-motion`).

## Os 6 jogos

### vf: Verdadeiro ou falso

Afirmação como enunciado. Dois botões grandes (mín. 72px) lado a lado, também no celular: "Verdadeiro" e "Falso". Ordem fixa. Radios nativos. Atalhos V e F.

### d2n: Que nome é esse?

Enunciado: a descrição. 4 nomes; PC em grade 2x2, celular em 1 coluna. Cada opção: número 1 a 4, nome em 1.125rem peso 600, mín. 56px.

### n2d: O que é isso?

Nome em display 1.75rem (é o enunciado). 4 descrições sempre em 1 coluna, numeradas, altura pelo conteúdo, texto alinhado à esquerda.

### cloze: Complete o parágrafo

```
Desative o [ LLMNR ] por GPO e também o [_______] em cada adaptador.

Opções:  [NBT-NS]  [SMBv1]  [WPAD]  [LDAPS]
```

- Parágrafo em 1.25rem, linha 2.2. Cada lacuna é um `<button>` inline, `min-width: 7ch`, mín. 40px de altura, borda inferior 3px. A lacuna ativa tem borda `--team` e fundo `--team-wash`.
- Banco abaixo: `a` + `d` embaralhados, botões de 48px em `flex-wrap`, 8px de espaço.
- Tocar numa opção preenche a lacuna ativa e ativa a próxima vazia. Tocar numa lacuna preenchida a esvazia e a torna ativa. A opção usada fica desabilitada no lugar (não some).
- Enviar habilita com todas preenchidas. Só acerta com todas certas; cada lacuna mostra seu próprio estado.
- aria: "Lacuna 1 de 2, vazia" ou "Lacuna 1 de 2: LLMNR. Ative para remover". Cada preenchimento é anunciado na região live.

### line: Ache a falha

```
Qual linha é o problema?
┌──────────────────────────────────────────────┐  fundo --ink
│ 1 │ interface outside                        │
│ 2 │ permit tcp any host 10.0.0.5 eq 443      │
│ 3 │ permit ip any any                        │  <- selecionada: --team-dark
│ 4 │ deny ip any any log                      │
└──────────────────────────────────────────────┘
Toque numa linha. Selecionada: nenhuma.
```

- `fieldset` com `legend` = enunciado. Cada linha é um `<label>` de largura total com `<input type="radio">` visualmente escondido (não `display:none`). Uma parada de Tab; setas trocam de linha; Enter envia.
- Linha: grade `3ch 1fr`, mín. 48px de altura, conteúdo centrado na vertical, filete `#2A2A2F` entre linhas. Numeração a partir de 1 em `--code-dim`, fora da seleção de texto.
- Sem rolagem horizontal: `white-space: pre-wrap; overflow-wrap: anywhere`. A indentação original é preservada; a quebra continua alinhada à coluna do código.
- Ligaduras desligadas (`font-variant-ligatures: none`). Sem realce de sintaxe (não sugerir a resposta). Inserir via `textContent`.
- As linhas nunca são embaralhadas.
- Estados no bloco preto:

| estado | aparência |
|---|---|
| hover | fundo `#232328` |
| foco | contorno 3px `--team-on-ink` por dentro |
| selecionada | fundo `--team-dark`, texto branco, barra esquerda de 6px branca |
| certa | fundo branco, texto `--ink`, visto e "Falha" |
| errada escolhida | fundo `--wrong-code`, borda tracejada `--red-on-ink`, X e "Sua resposta" |

- Depois do envio, o rótulo de estado fica abaixo do código, dentro da própria linha, para não estreitar o texto no celular. Texto abaixo do bloco: "Selecionada: linha 3." e, no retorno, "A falha está na linha 3."

### order: Ordene os passos

```
Sua ordem
 1  [ Capturar o hash NTLMv2            x ]
 2  [ -- próximo passo --                 ]
 3  [                                     ]
 4  [                                     ]

Passos disponíveis
 [ Quebrar o hash offline                 ]
 [ Responder à consulta LLMNR             ]
 [ Vítima consulta um nome inexistente    ]
```

- Uma coluna em todas as telas (PC: duas colunas, disponíveis à esquerda e "Sua ordem" à direita).
- Tocar num passo disponível o coloca na primeira posição vazia. Tocar num passo colocado o devolve. Sem arrastar.
- Cada passo colocado tem também botões "Subir" e "Descer" (ícone de seta, 44x44, `aria-label` "Subir: <passo>"), desabilitados nas pontas.
- Posições em `<ol>` com altura mínima de 56px; vazias com borda tracejada `--edge`. Aqui a numeração é real. A próxima vazia mostra "Próximo passo".
- "Recomeçar" (botão de texto) esvazia. Enviar habilita com tudo colocado.
- Foco: ao colocar, ir ao próximo passo disponível (se acabou, ao Enviar); ao devolver, ao item devolvido. Ao mover, o foco segue o passo. Anunciar "Capturar o hash na posição 2 de 4".
- Depois do envio: cada posição certa ou errada (tabela de estados). Se errou, o retorno lista a sequência certa em `<ol>`. Esconder disponíveis, setas e "Recomeçar".

## Resultado

h1 "8 de 10". Frase: 10 "Rodada perfeita."; 7 a 9 "Bom resultado."; abaixo "Vale revisar os erros." (proporcional se a rodada for menor). Se bateu o recorde: "Novo melhor resultado." em texto.

Lista só dos errados: enunciado, "Resposta certa:" e a explicação. Sem erros, omitir a lista.

Ações: "Jogar outra rodada" (principal), "Revisar erros" (se houver), "Escolher outro modo".

## Estados

| tela | caso | o que mostrar |
|---|---|---|
| todas | carregando | Nada de spinner: os scripts são síncronos. `<noscript>`: "Ative o JavaScript para jogar." |
| início | seção sem dados (`window.BANK[id]` ausente) | linha sem link, "Não foi possível carregar as perguntas" |
| início | nenhum dado carregado | "Nenhuma pergunta carregada. Confira se a pasta data está junto do index.html." |
| modo | tipo sem itens | linha desabilitada, "Sem itens ainda" |
| modo/URL | hash inválido | redirecionar ao início |
| rodada | item malformado | pular o item, sem quebrar a tela |
| qualquer | localStorage indisponível | aviso fixo abaixo da barra: "O progresso não será salvo neste navegador." |
| qualquer | progresso salvo corrompido | começar do zero, sem erro na tela |
| revisar | último erro corrigido | no resultado: "Nenhum erro pendente aqui." |

### Diálogos (`<dialog>` com `showModal()`)

| título | texto | botões |
|---|---|---|
| Sair da rodada? | As respostas já enviadas ficam salvas. | "Continuar jogando" (foco inicial), "Sair" |
| Zerar todo o progresso? | Vistos, erros e melhores resultados de todas as seções serão apagados. | "Cancelar" (foco inicial), "Zerar" (fundo `--red`) |

Esc fecha e mantém tudo como estava; o foco volta a quem abriu.

## Acessibilidade e teclado

- `:focus-visible`: `outline: 3px solid var(--team); outline-offset: 2px`, instantâneo. Sobre preto usar `--team-on-ink`; sobre vermelho/azul, branco.
- Alvos de toque mín. 48px (setas 44px), 8px entre eles. `touch-action: manipulation`. Hover só dentro de `@media (hover: hover)`.
- Teclado: Tab, setas nos radios, Enter envia e avança, 1 a 8 selecionam opção ou linha (d2n, n2d, line, cloze), Esc abre "Sair da rodada?". Ignorar atalhos com Ctrl, Alt ou Meta.
- Uma região `aria-live="polite"` fixa no HTML anuncia "Certo." ou "Errado." mais a explicação. Depois de enviar, foco em "Próxima". Em item novo, foco no enunciado.
- Depois de enviar, os controles usam `disabled`; o resultado em texto fica legível por leitor de tela. Desabilitado não reduz opacidade dos itens certos e errados.
- Ícones: SVG inline, traço 2.5, `currentColor`, `aria-hidden` (visto, X, seta acima, seta abaixo, voltar).
- Funciona em 320px e com zoom de 200% sem rolagem horizontal.
- Movimento: só `opacity` e `transform`, até 150ms (entrada do item e do retorno). Desligado com `prefers-reduced-motion`.

## Conferência do front

Ver no navegador em 375x667 e 1280x800: início, time, um item de cada tipo antes e depois de enviar (red e blue), e uma linha de 70 caracteres no celular.
