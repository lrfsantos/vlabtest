# Verb Lab — Overhaul (mescla verb-lab live v39 + vlabtest v40)

Protótipo local revisável. **Nada foi publicado, nenhum push foi feito e nenhum repositório foi deletado.**
O alvo futuro, com aprovação explícita do dono, é substituir o `verb-lab` live no GitHub Pages (grátis);
o `vlabtest` só seria deletado depois dessa aprovação.

## O que mudou
- Visual novo inspirado na linguagem atual do iOS (inspiração apenas, sem assets/marca da Apple):
  superfícies translúcidas tipo vidro com fundo sólido garantido, cantos bem arredondados,
  tipografia grande do sistema, títulos grandes, tab bar inferior no mobile, cartões suaves.
- Dashboard com “Continuar de onde parou”, XP/sequência/nível, progresso da trilha e práticas rápidas.
- Navegação sempre visível (Início, Lições, Verbos, Revisar, Opções) — acabou o menu escondido.
- Lições menos densas: seções recolhíveis claras, exemplos com áudio, prática guiada e quiz focado.
- Código quebrado em módulos ES e CSS por responsabilidade; sem framework, sem build, sem CDN/fonte externa.
  CSP continua `script-src 'self'` (e `style-src 'self'`, sem `unsafe-inline`).

## Arquitetura nova
```
index.html                  casca + tab bar + diálogos (quiz/folha)
assets/css/tokens.css       cores/temas (claro, escuro, alto contraste, transparência reduzida)
assets/css/base.css         layout, topo, tab bar, foco, movimento reduzido
assets/css/components.css   cartões, botões, quiz, tabelas, diálogos, impressão
assets/css/views.css        telas + breakpoints tablet/desktop + fallback sem backdrop-filter
assets/js/app.js            rotas (#/inicio, #/licoes, #/licao/:id, #/verbos, #/dia/:aba, #/erros, #/tabela, #/ajuda, #/opcoes), ações, opções
assets/js/views.js          dashboard, trilha, lição, explorar verbos, verbos do dia, erros, tabela, ajuda, boas-vindas
assets/js/quiz.js           motor de quiz (lição, guiado, Keep, verbos do dia, erros), feedback, XP
assets/js/data.js           carga preguiçosa: núcleo na abertura, lição só quando aberta
assets/js/store.js          progresso e migração/compatibilidade (ver abaixo)
assets/js/speech.js         speechSynthesis (normal e devagar) + pronúncia escrita
assets/js/utils.js          utilidades
data/                       mesmo conteúdo do v40 (19 lições, 115 verbos, combinações, pronúncia…)
sw.js                       PWA, cache `verb-lab-v41-v7`, caminhos relativos (subpath OK)
tests/content-validation.js testes de conteúdo adaptados do v40
```
Currículo ganhou um nível `tracks` em `data/curriculum.json` (hoje só a trilha “Verbos e tempos verbais”),
para crescer para “um livro inteiro de inglês” sem reestruturar navegação/dados.

## Matriz de paridade (união dos dois — nada do live some)
| Recurso | Live v39 (verb-lab) | vlabtest v40 | Overhaul final |
|---|---|---|---|
| Verbos do dia (3 por rodada, stepper) | Sim (abas pres/past/part/prep) | Não (só lições) | **Sim** (`#/dia/:aba`, rodada em sessionStorage como no live) |
| Botão “Novos verbos” | Sim | Não | **Sim** |
| Combinações verbo+prep (cartões + quiz) | Sim | Dados, sem tela própria | **Sim** |
| 19 lições completas (12 formas + 7) | Não (só dicas por aba) | Sim | **Sim** (conteúdo intacto) |
| Quiz focado por forma + prática guiada | Parcial (por aba) | Sim | **Sim** |
| Perguntas digitadas + múltipla escolha, 2ª chance | Sim | Sim | **Sim** |
| Keep Your English (misto, 5 min) | Sim | Sim | **Sim** |
| Revisar erros | Sim (por verbo) | Sim (por pergunta) | **Sim, os dois formatos de chave** |
| Explorar verbos (busca/categorias/detalhe) | Sim | Sim | **Sim** (+ anterior/próximo do live) |
| Tabela de irregulares + imprimir | Sim | Sim | **Sim** |
| Pronúncia escrita + áudio normal/devagar + anti-“i” | Sim | Sim | **Sim** |
| XP, sequência, nível, resultado do dia | Sim | Sim | **Sim** |
| Níveis Começando/Construindo/Avançado + boas-vindas | Sim | Sim | **Sim** |
| Escolher áreas / link do professor `?tabs=` | Sim | Parcial (grupos) | **Sim** (Opções → copiar link) |
| Ajuda, guia passo a passo, dicas “?” | Sim | Sim | **Sim** (página de ajuda simples) |
| Reportar erro na pergunta | Sim | Não | **Sim** (copia texto p/ enviar ao professor) |
| Instalar app (PWA) + offline | Parcial | Sim | **Sim** |
| Tema claro/escuro/alto contraste, A−/A+, espaçamento, confete on/off | Sim | Sim | **Sim** (+ transparência reduzida) |
| Autoteste de conteúdo | Sim | Sim | **Sim** (Opções e `?test=1`) |
| Apagar progresso | Sim | Sim | **Sim** |
| Dashboard “continuar” + trilha com progresso | Não | Não | **Novo** |
| Dados em JSON modulares / testes Node | Não (monolito 210 KB) | Sim | **Sim** |

Descartado da mescla (não acrescentava): baseline v39 como arquivo do app, menu escondido,
relatórios de auditoria, e a duplicação verb-lab × vlabtest como projetos separados.

## Compatibilidade de progresso (prioridade: alunos do live)
- Lê `verb-lab-v35-*`, **`verb-lab-v36-*` (live v39)** e `verb-lab-v40-*`; grava em `verb-lab-v41-*`.
- XP/sequência: usa o maior valor encontrado. `seen`/`wrong`: mescla os objetos.
  Nível, abas escolhidas, tema, tamanho de texto, espaçamento, confete e resultado do dia são aproveitados.
- **Espelhamento de volta:** XP, sequência, `seen`, `wrong`, `done`, `last` e nível também são gravados
  em `v36`/`v40`. Se voltar para a versão antiga, o aluno não perde o que ganhou na nova.
- Atenção: localStorage é por origem+path do navegador. A compatibilidade vale se o overhaul for
  publicado **no mesmo endereço** do live atual (mesmo repo/Pages). Trocar de domínio/repo zera o acesso às chaves antigas.

## Acessibilidade (crianças, adultos, idosos, deficiência visual)
- Alvos de toque ≥ 52–68 px nos fluxos principais; instruções em linguagem simples e direta.
- A−/A+ bem visível no topo (100%–200%), layout fluido que não quebra com fonte grande.
- Vidro nunca atrás de texto sem fundo suficiente; opção “Transparência reduzida” em Opções,
  respeito a `prefers-reduced-transparency` e `prefers-contrast`, tema alto contraste e escuro.
- `prefers-reduced-motion` respeitado; foco visível forte; skip-link; landmarks; `aria-label`s;
  feedback do quiz anunciado via `aria-live` e nunca só por cor (✓/✕ + texto).
- Diálogos com foco inicial, Esc para sair e retorno de foco.
- Como testar: (1) teclado — Tab/Shift+Tab/Enter/Esc por todas as telas e pelo quiz;
  (2) fonte grande — A+ até 200% e zoom do navegador a 200%, conferir sem rolagem horizontal;
  (3) leitor de tela — NVDA/VoiceOver/TalkBack: navegar por títulos, ouvir pergunta e feedback;
  (4) temas — escuro, alto contraste e transparência reduzida.

## Responsivo e PC velho
- Breakpoints: mobile < 700 px (tab bar inferior, 1 coluna); tablet ≥ 700 px (2 colunas onde ajuda);
  desktop ≥ 1024 px (navegação lateral, conteúdo máx. ~62 rem, lição em 2 colunas);
  telas ≥ 1600 px mantêm largura confortável (sem linhas infinitas).
- Sem framework/build; lições preguiçosas (~8,5 KB cada, só ao abrir); ícones PNG pequenos gerados localmente.
- Peso inicial aproximado (HTML+CSS+JS+JSON do núcleo, sem compressão): **~116 KB**
  (o GitHub Pages serve com gzip, então o tráfego real é bem menor). Baseline antigo: um HTML de ~210 KB.
- `backdrop-filter` com fallback sólido automático (`@supports` + temas), animações mínimas e desligáveis
  via movimento reduzido; JS moderno mas comum (módulos ES, fetch) com degradação graciosa
  (sem áudio/instalação, o app continua utilizável). Offline via service worker após o 1º acesso.
- Verificação feita: testes Node, sintaxe de todos os JS, servidor local em subpath `/verb-lab/`
  com HTTP 200 em página, JS, CSS, JSON, manifest, SW e ícone. **Não** foi testado em navegador real
  neste protótipo — testar em celular/tablet/PC (inclusive um PC velho) antes de publicar.

## Como publicar no GitHub Pages (quando aprovar)
1. Fazer backup do `verb-lab` atual (tag ou branch `v39-live`).
2. Substituir o conteúdo do repo `verb-lab` pelos arquivos desta pasta (manter `LICENSE.txt`).
3. Settings → Pages → Deploy from a branch → `main` / root. Caminhos são relativos: funciona em
   `https://lrfsantos.github.io/verb-lab/`.
4. Abrir o endereço, conferir progresso antigo, PWA e uma lição; só então cogitar deletar o `vlabtest`.

## Decisões do dono antes do push
1. Nome/endereço final: manter `verb-lab` (recomendado p/ não perder progresso) ou outro?
2. Repositório público (Pages grátis) × privado (Pages pode exigir plano pago) — hoje é público.
3. Licença: manter PolyForm Noncommercial (atual) ou mudar? Não foi alterada.
4. Aprovar visual/UX no celular e num PC velho; decidir se o `vlabtest` será deletado depois.

## Roteiro sugerido de expansão (“livro inteiro de inglês”)
1. Novas trilhas em `tracks`: vocabulário do dia a dia, listening, leitura, conversação, escrita.
2. Revisão espaçada (SRS) reaproveitando `wrong`/`seen`; meta diária e conquistas simples.
3. Áudio gravado opcional por lição (mantendo speechSynthesis como fallback gratuito).
4. Painel do professor leve via link `?tabs=` + exportar progresso (arquivo) sem servidor.
5. Só considerar backend/contas se houver necessidade real (sincronizar aparelhos, turmas) —
   hoje tudo é grátis, offline e sem custo de hospedagem.

## Rodada P1 (meta diária, variedade, pronúncia de frases, lacunas)

Assets versionados `?v=7`, cache do service worker `verb-lab-v41-v7`. Sem push nesta rodada.

### Pronúncia de frases
- Padrão mantido: inglês + pronúncia escrita como se lê em português, sílaba forte em
  maiúsculas (ex.: `works` = UÂRKS). As 478 formas dos 115 verbos já tinham pronúncia.
- Dicionário `data/pronunciation.json` cresceu de 520 para 1.095 entradas: pronomes,
  artigos, preposições, auxiliares/modais, contrações, números, dias, casa/comida/
  objetos/lugares, pessoas, adjetivos e verbos frequentes fora da lista de 115.
- Exemplos de lições e fichas de verbo agora mostram a linha de pronúncia da frase
  inteira, palavra por palavra (`sentencePron` em `assets/js/speech.js`), também no
  feedback do quiz. A linha só aparece se ≥85% das palavras estiverem no dicionário;
  palavra desconhecida nunca é inventada. Cobertura medida pelo teste:
  **406 de 423 exemplos (96%)** com linha de pronúncia. Botões Ouvir/Devagar mantidos.

### Meta diária e sequência visível
- Meta fixa de **20 XP/dia**. Persiste em `verb-lab-v41-daily`
  (`{date, xp, goal, celebrated}`) e o histórico de dias praticados em
  `verb-lab-v41-practiced-days` (últimos 60 dias). Chaves novas só em v41: o
  progresso antigo (v36/v40/v41) continua lido e espelhado como antes, sem quebra.
- `gainXp()` em `store.js` centraliza XP total + XP do dia + sequência + histórico.
- Tela inicial (sem voltar a enchê-la): dentro do cartão principal, uma linha
  compacta com barra + "Meta de hoje: X de 20 XP" (ou "✓ Meta de hoje cumprida")
  e pontinhos dos últimos 7 dias (inicial do dia, preenchido = praticou, contorno
  = hoje, com `aria-label`).
- Ao cumprir a meta, marcação "✓ Meta de hoje cumprida: 20 XP" no feedback do quiz,
  com animação curta desligada se o confete estiver desligado ou se o aparelho
  pedir movimento reduzido. Sem biblioteca externa.

### Variedade e produção no quiz
Escada de formatos por desempenho na sessão, começando pelo nível do aluno
(basic = escolha, intermediate = digitar, advanced = montar):
1. múltipla escolha → 2. digitar a forma → 3. **montar a frase** (palavras
embaralhadas para tocar na ordem, com Desfazer) → 4. **ouvir e digitar** a frase
inteira (toca ao abrir, Ouvir/Devagar para repetir, botão "Não posso ouvir:
mostrar a frase" como alternativa acessível).
- Acerto direto sobe um degrau; erro desce um. Frase longa demais/diálogo cai
  para o formato anterior automaticamente.
- Dicas em português (`hintFor`) estendidas: montar mostra a primeira palavra e a
  ordem sujeito+verbo; ouvir orienta a repetir devagar e dá o sentido em português.
- XP (10 direto / 5 na segunda chance), meta diária e Revisar erros funcionam
  igual nos formatos novos; ouvir/montar aceitam contrações expandidas
  (don't = do not etc.) na correção.

### Lacunas de conteúdo
- Present Perfect: seção e uso de **for** (duração) × **since** (início), 2 exemplos
  novos e 4 perguntas novas (pp-g9, pp-g10, pp-r11, pp-r12).
- Modais: **mustn't** (proibido) × **don't have to** (não é preciso), **could** de
  pedido educado e de capacidade no passado, **may × might** (might = menos certo),
  3 exemplos novos e 5 perguntas novas (mod-g9, mod-g10, mod-r11, mod-r12, mod-r13).
- 22 perguntas em que a resposta vinha escrita entre parênteses na própria pergunta
  foram reformuladas com dica de sentido em português (ex.: "(conselho)",
  "(possibilidade)"); o verbo-base entre parênteses para transformar foi mantido,
  pois é o formato padrão de exercício de forma verbal.
- Total de perguntas: 334 → 343.

### Testes desta rodada
- `node tests/content-validation.js`: **PASS 41, FAIL 0** (4 validações novas:
  cobertura de pronúncia de frases, nenhuma pergunta com a resposta nela,
  for/since presente, modais completos).
- `node --check` em todos os JS e no service worker: OK.
- Servidor local: HTTP 200 em index, JS/CSS versionados, JSON, manifest e sw.js.
- Lógica conferida em Node: `sentencePron` gera a linha e omite frase sem cobertura;
  `gainXp` acumula a meta, dispara `goalJustMet` uma única vez e marca o dia.

### Ficou de fora (próximas rodadas)
- Meta diária configurável e "congelar sequência"; conquistas/recompensas além da meta.
- Produção livre (escrever/falar frase própria com correção) e revisão espaçada (SRS).
- Conta/sincronização entre aparelhos (exigiria servidor/custo).
- Teste em navegador/aparelhos reais desta rodada (áudio do Ouvir, toque no montar
  frase em celular/tablet/PC velho) — fazer antes de publicar.
