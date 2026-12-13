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

