# Verb Lab

Aplicativo estático (HTML/CSS/JS/JSON, sem framework e sem build) para alunos brasileiros de todas as idades praticarem verbos e tempos verbais em inglês. Gratuito para estudar e usar em sala de aula. Hospedado de graça no GitHub Pages: https://lrfsantos.github.io/verb-lab/ (teste: https://lrfsantos.github.io/vlabtest/). Sem conta, sem servidor e sem custo para o aluno; o progresso fica no aparelho.

## Licença
Grátis para usar, mas do autor: uso pessoal e em sala de aula gratuito; uso comercial, revenda e republicação só com autorização escrita. Veja `LICENSE.txt` (português e inglês).

## Rodar localmente
```bash
python3 -m http.server 8000
# abra http://localhost:8000
```
(Precisa de servidor: os dados são JSON carregados via `fetch`; `file://` não funciona.)

## Testes
```bash
for t in tests/*.js; do node "$t" || break; done
```

## Estrutura
- `index.html` — casca do app (CSP `script-src 'self'`)
- `assets/css/` — tokens, base, componentes, telas
- `assets/js/` — app (rotas/ações), views, quiz, data, store (progresso), speech, utils
- `data/` — currículo, verbos, combinações, pronúncia e `data/lessons/` (19 lições)
- `sw.js` / `manifest.webmanifest` — PWA offline

Veja `OVERHAUL.md` para a mescla v39 (live) + v40, paridade de recursos e como publicar.


## Estado oficial (?v=25)
Phrasal verbs expandido (52 combinações em 13 verbos), vocabulário por tema (84 palavras em 7 temas), escuta (8 diálogos curtos com TTS do navegador) e sequência tolerante com moedinhas (1 a cada 20 XP, congelamento por 5, estoque máximo 2, uso automático ao faltar), integrados ao quiz e à revisão espaçada. Oficial para os alunos: https://lrfsantos.github.io/verb-lab/?v=25 — teste: https://lrfsantos.github.io/vlabtest/?v=25.

## Changelog
- ?v=28 (teste): áudio gravado dos 8 diálogos de escuta (duas vozes, ritmo lento, MP3 embutido em base64, offline; TTS do navegador como reserva).
- ?v=27 (teste): ícones PNG originais embutidos no manifest e no apple-touch (push não sobe binário).
- ?v=26: tela inicial enxuta, aba "Explorar", semana e moedinhas em Opções, ícones PNG restaurados.
- ?v=25: phrasal verbs expandido, vocabulário por tema, escuta e sequência tolerante promovidos ao live; licença própria de uso gratuito.
- ?v=24: rodada corretiva final e encerramento.
- ?v=23: comparações de pronúncia visíveis na lição/quiz.
- ?v=22: dicionário de pronúncia com 1.575 entradas.
- ?v=21: convenção de pronúncia por sons reais brasileiros pesquisados.
- ?v=19: partida robusta, sem cache vazio nem carregando eterno.
- ?v=13: rodada corretiva P0 promovida ao live.
