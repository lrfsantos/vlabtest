# Verb Lab

Aplicativo estático (HTML/CSS/JS/JSON, sem framework e sem build) para alunos brasileiros de todas as idades praticarem verbos e tempos verbais em inglês. Feito para estudo livre e não comercial. Hospedado de graça no GitHub Pages: https://lrfsantos.github.io/verb-lab/ (teste: https://lrfsantos.github.io/vlabtest/). Sem conta, sem servidor e sem custo para o aluno; o progresso fica no aparelho.

## Licença
PolyForm Noncommercial License 1.0.0. Veja `LICENSE.txt`.

## Rodar localmente
```bash
python3 -m http.server 8000
# abra http://localhost:8000
```
(Precisa de servidor: os dados são JSON carregados via `fetch`; `file://` não funciona.)

## Testes
```bash
node tests/content-validation.js
```

## Estrutura
- `index.html` — casca do app (CSP `script-src 'self'`)
- `assets/css/` — tokens, base, componentes, telas
- `assets/js/` — app (rotas/ações), views, quiz, data, store (progresso), speech, utils
- `data/` — currículo, verbos, combinações, pronúncia e `data/lessons/` (19 lições)
- `sw.js` / `manifest.webmanifest` — PWA offline

Veja `OVERHAUL.md` para a mescla v39 (live) + v40, paridade de recursos e como publicar.


## Estado final (?v=24)
Rodada corretiva final: combinações com sentido no enunciado, dificuldade governando o quiz com rodízio, teto de formato por nível, estudada só com estudo real, link da turma filtrando, tabela de irregulares na navegação, SRS do dia limpável, exportar/importar progresso, busca sem acento e pronúncia pt-BR com comparações visíveis. Teste: https://lrfsantos.github.io/vlabtest/?v=24 — live: https://lrfsantos.github.io/verb-lab/?v=24.

## Em teste (?v=25)
Phrasal verbs expandido (52 combinações em 13 verbos), vocabulário por tema (84 palavras em 7 temas) e escuta (8 diálogos curtos com TTS do navegador), integrados ao quiz e à revisão espaçada. Só no teste: https://lrfsantos.github.io/vlabtest/?v=25 — live segue ?v=24. Sequência tolerante incluída: 1 moedinha a cada 20 XP, congelamento por 5 moedinhas, estoque máximo 2, uso automático ao faltar. Licença: decisão do dono registrada (app grátis para usar, mas dele) — sem alteração de licença/repositório ainda, aguardando rascunho próprio.

## Changelog
- ?v=25 (teste): phrasal verbs expandido, vocabulário por tema e escuta.
- ?v=24: rodada corretiva final e encerramento.
- ?v=23: comparações de pronúncia visíveis na lição/quiz.
- ?v=22: dicionário de pronúncia com 1.575 entradas.
- ?v=21: convenção de pronúncia por sons reais brasileiros pesquisados.
- ?v=19: partida robusta, sem cache vazio nem carregando eterno.
- ?v=13: rodada corretiva P0 promovida ao live.
