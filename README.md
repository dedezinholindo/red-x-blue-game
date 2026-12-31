# Red x Blue Game

Quiz de treino em cybersecurity, em português: cada seção tem um lado **red** (ataque) e um
**blue** (detecção e correção).

**Jogar:** https://dedezinholindo.github.io/red-x-blue-game/

Seções: Active Directory, Web, revisão de firewall, cloud (AWS, GCP, Azure, Cognito),
IA e segurança, thick client, API, red team, DevSecOps, Wi-Fi e mobile.

Mais de 2.000 itens.

Jogos: verdadeiro ou falso, complete o parágrafo, descrição → nome, nome → descrição,
ache a falha e ordene os passos.

Site estático, sem dependências: dá para abrir o `index.html` direto. O progresso fica no
navegador.

## Conteúdo

As perguntas ficam em `data/`, no formato descrito em `SPEC.md`. Foram escritas e revisadas
com IA; se achar uma resposta errada, abra uma issue.

```
node tools/validate.js
node tools/test.js
```
