# Jogo de treino em cybersecurity (red x blue)

Site estático, sem servidor, sem build, sem dependências nem CDN. Abre por duplo clique
(`file://`) e roda no GitHub Pages. Só `<script>` clássico (nada de ES modules ou fetch).
Interface e perguntas em português do Brasil; termos técnicos ficam em inglês.

## Arquivos e donos

- `data/<secao>.js` — conteúdo (escritores de conteúdo)
- `js/engine.js`, `tools/validate.js`, `tools/test.js` — back-end
- `index.html`, `css/styles.css`, `js/app.js` — front-end
- `docs/design.md` — ux-ui

Cada agente escreve só nos próprios arquivos.

## Seções (id → nome, mínimo de itens)

ad "Active Directory" 112 · web "Web" 112 · firewall "Revisão de firewall" 112 ·
cloud "Cloud (AWS, GCP, Azure, Cognito)" 112 · ai "IA e segurança" 224 ·
thick "Thick client" 102 · api "API" 112 · redteam "Red team" 112 ·
devsecops "DevSecOps" 112 · wifi "Wi-Fi" 112 · mobile "Mobile (iOS e Android)" 112

Cada seção se divide em **red** (ataque) e **blue** (detecção e correção), meio a meio.
No blue, a correção precisa ser concreta (ex.: LLMNR poisoning → desativar LLMNR/NBT-NS por
GPO; LDAP sem assinatura → exigir LDAP signing e channel binding).

## Tipos de jogo

| t | nome na tela | por time (112 = 56 por time) |
|---|---|---|
| vf | Verdadeiro ou falso | 14 |
| cloze | Complete o parágrafo | 10 |
| d2n | Que nome é esse? (descrição → nome) | 12 |
| n2d | O que é isso? (nome → descrição) | 10 |
| line | Ache a falha (marcar a linha errada em config, código, log ou request) | 6 |
| order | Ordene os passos | 4 |

Em `ai`, o dobro. Em `thick`, 51 por time (13, 9, 11, 9, 5, 4).

## Formato dos dados

`data/<id>.js`:

```js
window.BANK = window.BANK || {};
window.BANK["ad"] = [
  {t:"vf", s:"r", q:"Afirmação.", a:true, e:"Por quê, em 1 frase."},
  {t:"cloze", s:"b", q:"Parágrafo com ___ e depois ___.", a:["1ª lacuna","2ª lacuna"], d:["distrator","distrator","distrator"], e:"..."},
  {t:"d2n", s:"r", q:"Descrição do conceito.", a:"Nome certo", d:["errado","errado","errado"], e:"..."},
  {t:"n2d", s:"r", q:"Nome do conceito", a:"Descrição certa", d:["descrição errada","errada","errada"], e:"..."},
  {t:"line", s:"b", q:"Qual linha é o problema?", lines:["linha 1","linha 2","linha 3","linha 4"], a:2, e:"..."},
  {t:"order", s:"r", q:"Ordene os passos de ...", a:["passo 1","passo 2","passo 3","passo 4"], e:"..."}
];
```

- `s`: "r" (red) ou "b" (blue).
- `cloze`: 1 a 3 lacunas `___`; `a` na ordem das lacunas; `d` com 3 distratores plausíveis, sem repetir respostas.
- `line`: `a` é o índice (base 0) da linha; 4 a 8 linhas curtas (até ~70 caracteres); exatamente uma errada. Variar a posição certa. Não marcar a resposta com comentário na linha.
- `order`: 4 a 6 passos curtos, na ordem certa, com uma única ordem defensável.
- `vf`: cerca de metade verdadeiras, metade falsas.
- `n2d`/`d2n`: alternativas de tamanho e estilo parecidos (a certa não pode ser sempre a maior). Na descrição de `d2n`, não escrever o próprio nome.
- `e` obrigatório: curto, ensina o motivo.
- Sem itens repetidos na seção (mesmo conceito só se o ângulo for outro).
- Precisão acima de quantidade: nada de CVE, número ou nome de ferramenta que você não tenha certeza. Temas recentes: confirmar na web.

## Jogabilidade

- Início: escolher a seção; dentro dela, **Red** ou **Blue**; depois o tipo de jogo ou "Tudo misturado".
- Rodada de 10 itens sorteados; priorizar os ainda não vistos e os errados antes.
- Selecionar e depois apertar **Enviar** (nunca enviar no clique). Mostrar certo/errado e a explicação, botão Próxima.
- Botão para voltar ao menu a qualquer momento (confirmar se a rodada está no meio).
- Alternativas embaralhadas. `order` e `cloze` funcionam por toque/clique (sem depender de arrastar) e teclado.
- Progresso em localStorage: itens vistos, errados e melhor resultado por seção/time. Botão para zerar. Modo "Revisar erros" por seção/time.

## Visual

Vermelho, preto e branco. Telas do blue team podem usar tons de azul. Sem cara de template de IA:
seguir a skill global design-frontend. Celular e PC.
