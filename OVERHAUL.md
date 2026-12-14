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
3. Licença: substituída em 2026-12-13 pela licença própria de uso gratuito (grátis para usar, mas do autor).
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

## Auditoria de pronúncia + escada do quiz (assets ?v=8)

### Convenção final do respelling
- Sílaba forte em **MAIÚSCULAS**, átonas em minúsculas, sílabas separadas por hífen
  (monossílabo inteiro em maiúsculas). Tônica secundária também em maiúsculas
  (afternoon, January/February) e cada palavra de phrasal verb mantém sua força.
- Schwa (som fraco de "about/teacher") = **â**; vogal de "cup/love" tônica = **Â**.
- **æ** (cat/bad/man) = **ÉÉ**, mais aberto/longo que o **É** de bed/men/set —
  pares mínimos deixaram de ser idênticos na escrita.
- I curto (sit/ship) = **Í**; I longo (seat/sheep) = **II**. U curto (full/look)
  = **Ú**; U longo (fool/food) = **UU**. Ditongo "iu" tônico = **IÚ** (use, music).
- **TH** = th surdo (think, three, thanks); **DH** = th sonoro (they, this, mother).
- **-ing** átono sempre em minúsculas (GUÉ-ting, não GUÉTING); **-ed** após t/d
  vira -id (needed = NII-did, wanted = UÂN-tid), não -âd.
- R americano mantido (work = UÂRK); vogais antes de R: ÉÂR (care/wear), ÍÂR
  (here/near), ÚÂR (poor/sure), ÁU-âr (hour).

### Números da auditoria
- Dicionário: 1.095 → **1.263 entradas** (**413 corrigidas**, **168 adicionadas**,
  nenhuma removida). Todas as 478 formas dos 115 verbos seguem cobertas.
- Piores casos corrigidos: comfortable KÂM-fâr-tâ-bâl → **KÂMF-tâ-bâl** (3 sílabas);
  studied STÂDÍD → **STÂ-di**d (tônica na primeira); needed NÍIDÂD → **NII-did**;
  answer ÉN-ser → **ÉÉN-sâr**; bad/bed e man/men eram idênticos → **BÉÉD/BÉD**,
  **MÉÉN/MÉN**; create KRÍIÊIT → **kri-ÊIT**; phrasal verbs com -s na partícula
  (looks at LÚK ÉTZ → **LÚKS ÉT**, get home GUÉT RÔUM → **GUÉT HÔUM**);
  study STÂDÍI → **STÂ-di**; use (verbo) IÚUS → **IÚUZ**.
- Adicionadas: pares mínimos (ship/sheep, sit/seat, full/fool, sink, tree, berry,
  loose, quiet/quite, advice/advise, breath/breathe...), traiçoeiras frequentes
  (though, tough, honest, island, vegetable, business, heart, head, blood, queue,
  debt, receipt, muscle, science, knowledge, church, judge, age, large, orange,
  college, life, whole, sword, months, width, sixth, chocolate, camera, library,
  colonel, choir, stomach, schedule, machine, tongue, doubt, aisle, autumn, column,
  foreign, patient, special...) e números por extenso (thirteen–ninety, million...).
- Frases: cobertura de exemplos com linha de pronúncia segue **406/423 (96%)**
  no critério dos testes; palavras fracas agora reduzidas em minúsculas
  (the = dhâ, have = hâv) para a tônica se destacar, e números viram pronúncia
  por extenso (2020 = TUÊN-ti TUÊN-ti; 1995 = nain-TIIN NÁIN-ti FÁIV).
  Linha só aparece com ≥85% de cobertura; palavra desconhecida nunca é inventada.

### Aviso de "i" final
- Lista curada de **49 palavras** terminadas em consoante seca/cluster em que
  brasileiro comprovadamente adiciona i: like, make, take, wake, break, speak,
  check, pick, look, book, cook, stop, help, want, work, think, ask, need, read,
  watch, teach, wash, finish, park, start, test, text, lunch, church, judge, age,
  large, bridge, college, language, orange, message, practice, office, english,
  fish, wish, push, heart, head, great, blood, life, loose.
- Gatilho em `pronCue`: só na **forma exata** da lista, nunca em palavra terminada
  em som vocálico (do, go, see, day — testado), nunca em forma derivada
  (likes não mostra) e nunca em frase inteira (`sentencePron` não avisa).
  Dica duplicada de "want" em br-tips.json foi removida.

### Escada de formatos alcançável
- Quiz da lição completa **6 perguntas**: no básico só há 3 perguntas "basic"
  por lição, então completa com a prática guiada do mesmo nível e, se faltar,
  com o degrau seguinte de dificuldade em ordem crescente; garante frases
  montáveis/ouvíveis nos últimos degraus quando existem.
- Degrau inicial por nível (básico 0, intermediário 1, avançado 2), acerto direto
  sobe, erro desce — lógica exportada (`startSkill`/`nextSkill`/`pickFormatFor`)
  e simulada em Node: básico com acertos seguidos vai
  escolha → digitar → montar → **ouvir** já na 4ª pergunta; intermediário chega
  ao ouvir na 3ª e avançado na 2ª. Com erro no meio, desce e volta a subir.

### Testes
- `node tests/content-validation.js`: **PASS 51, FAIL 0** (10 validações novas de
  pronúncia: sem vazias/duplicadas, tônica marcada, -ing átono, II/UU longos,
  polissílaba não toda em maiúsculas, 16 pares mínimos diferenciados, aviso de i
  só em consoante e nunca em som vocálico, escada alcançável).
- Simulação em Node da escada e de `sentencePron`/`pronCue` com frases reais.

### Limitações honestas do respelling
- Português não tem th, æ, vogal curta i nem schwa: a escrita aproxima e
  diferencia os pares, mas quem ensina o som de verdade é o áudio (Ouvir/Devagar).
- Palavras com duas pronúncias (live morar/ao vivo, read presente/passado,
  close verbo/adjetivo, wind, tear) têm uma forma no dicionário; live e read já
  têm dica/entrada separada (read_past), as demais ficam na pronúncia mais comum.
- Ligação entre palavras e redução forte da fala rápida são simplificadas de
  propósito: a linha ensina palavra por palavra, sem ensinar errado.

## Rodada SRS + produção (?v=9) — tudo grátis e estático

Regra da rodada: só o que roda em site estático no GitHub Pages, sem servidor,
sem conta, sem loja de aplicativo e sem custo. Nada de escola/monitoramento.

### Revisão espaçada (SRS)
- Lógica pura em `assets/js/study.js` (sem DOM/rede, testável em Node).
- Intervalos: erro volta **hoje** (estágio 0); acertos sobem **1 → 3 → 7 → 21 dias**
  e ficam em 21. Acerto na 2ª chance mantém o estágio e volta amanhã.
- Todo item praticado (lição, guiada, revisão rápida, verbos, produção) entra na
  fila ao responder; registro uma vez por pergunta, no resultado final.
- Persistência só na chave nova `verb-lab-v41-srs`. Progresso antigo e o
  espelhamento v36/v40 para rollback não mudam; erros antigos (`wrong`) são
  semeados na fila vencendo hoje na primeira abertura.
- Home enxuta: linha "Revisão de hoje: N item(ns) vencendo hoje" só aparece se
  houver vencidos; selo da aba Revisar conta só os vencidos.
- Aba Revisar = fila do dia (vencidos, mais atrasados primeiro, até 10 por
  sessão), com data da próxima revisão e botão para praticar os próximos antes
  do vencimento, sem complicar a tela.

### Produção escrita
- Novo degrau da escada adaptativa, acima de ouvir-e-digitar:
  escolha → digitar → montar → ouvir → **escrever** → falar.
  Básico acertando seguido chega a escrever na 5ª pergunta do quiz de 6.
- Comando em português ("Escreva em inglês: …"), reaproveitando frases das
  perguntas e exemplos existentes (toda lição tem 5+ frases produzíveis;
  diálogo/alternativa/frase longa ficam de fora).
- Correção no aparelho (`checkProduction`): aceita contrações
  (didn't = did not, I'm = I am, cannot = can not) e advérbio de tempo no
  começo ou no fim; rejeita erro real com dica em português por tipo —
  grafia, ordem, palavra faltando (auxiliar/artigo), palavra sobrando,
  forma do verbo trocada.
- Acesso direto também na lição: botão **✎ Escrever frases** (5 frases),
  para não depender de acertar tudo na escada. Não marca a lição como
  concluída nem sobrescreve a nota do quiz da lição.

### Produção oral (sem custo, onde o navegador suporta)
- Degrau acima de escrever e botão **🎙 Falar frases** na lição, usando
  `SpeechRecognition`/`webkitSpeechRecognition` embutido do navegador.
- Onde não existe (Firefox, alguns iPhones), o botão não aparece e a escada
  para em escrever — nenhuma tela quebra, nada para instalar.
- Comparação tolerante com a frase-alvo (contrações aceitas, limiar de
  similaridade), retorno simples em português, 2ª chance com Ouvir/Devagar,
  e alternativa "Não posso falar: escrever" sempre visível. Erro de
  microfone/sem fala abre a escrita com explicação funcional.
- Privacidade na interface, em uma linha: o reconhecimento é do navegador;
  o Verb Lab não grava nem guarda a voz.

### Reportar erro sem servidor
- Botão no feedback abre painel com **Compartilhar** (Web Share API, quando
  existe), **Enviar pelo WhatsApp** (mensagem pronta, aluno escolhe o contato;
  nenhum número embutido) e **Copiar texto**. Nada é enviado automaticamente.

### Fora do escopo por exigir servidor/custo
- Conta, sincronização entre aparelhos, painel/monitoramento de alunos,
  envio direto do reporte ao professor e avaliação de pronúncia por IA:
  **não implementados** — exigiriam backend, guardar dados de alunos e/ou
  custo. Progresso continua só no aparelho (dito na Ajuda).

### Testes
- `node tests/content-validation.js`: **PASS 63, FAIL 0** (12 validações novas:
  intervalos e vencimento do SRS, fila do dia, correção escrita aceitando
  contrações/variação e rejeitando erro real por tipo de dica, oral,
  reportar sem número fixo, escada/voz condicionada, SRS só em v41, ?v=9,
  frases produzíveis por lição).
- `node --check` em todos os JS + sw.js: OK. Servidor local: HTTP 200 em
  index, JS/CSS ?v=9, study.js, manifest, sw.js e JSON.

### Limitações honestas
- Reconhecimento de voz varia por navegador/aparelho e, em alguns
  navegadores, o serviço de voz do próprio navegador processa o áudio
  online — sem custo para o site/aluno, mas não é offline nem mede
  pronúncia fina; ele confere se a frase falada é a frase-alvo.
- Sem sincronização: trocar de aparelho ou limpar os dados do site perde
  progresso e fila de revisão.
- A correção escrita é por comparação com a frase-alvo: frase correta mas
  muito diferente da esperada pode ser marcada errada (a dica e a 2ª chance
  reduzem o atrito; variações comuns já são aceitas).

## Correções do teste real do usuário (?v=10)

Feedback literal do usuário testando no celular; conteúdo (Present Simple
elogiado) sem regressão.

### 1. Ouvir/Devagar no montar a frase
- O formato montar não tinha botão de áudio. Agora tem **Ouvir/Devagar** da
  frase-alvo, igual ao ouvir-e-digitar.
- Conferidos os demais formatos: ouvir já tinha; a dica da 2ª chance agora
  traz Ouvir/Devagar em **todos** os formatos (antes só no falar); o feedback
  já tinha e continua. Escolha/digitar/escrever/falar não tocam a resposta
  antes da tentativa — o áudio da frase certa entra na dica e no feedback.

### 2. Arrastar palavras no montar
- Palavra já colocada pode ser **arrastada para reordenar** com pointer
  events (toque e mouse, sem drag HTML5, que não funciona em toque), com
  alvo destacado durante o arrasto e limiar de 10px para não confundir com toque.
- Alternativas mantidas e acessíveis: **tocar na palavra colocada tira** ela
  de volta para o banco; **setas ←/→** movem a palavra focada, **Delete/
  Backspace** tira; **Desfazer** continua. Cada palavra colocada é botão
  grande (52px) com rótulo descrevendo posição e gestos; mudanças são
  anunciadas (`aria-live` via announce).

### 3. Reportar erro diz para onde vai
- Painel agora se chama **"Reportar erro ao professor"**, com instrução
  funcional: "Envie esta mensagem para o seu professor pelo WhatsApp ou cole
  onde ele pediu. Nada é enviado automaticamente: você escolhe o contato."
- Botões: **Enviar pelo WhatsApp** (principal, mensagem pronta, sem número
  embutido), **Copiar mensagem** e **Compartilhar** quando o navegador tem.
  O aviso ao copiar também nomeia o destino.

### 4. Estudar antes de praticar
- Home: lição nova tem **"Estudar a lição"** (primeira: "Estudar a primeira
  lição") como botão principal, abrindo a tela de estudo; **"Praticar"** é o
  botão secundário, nomeado, sem esconder a prática.
- Página da lição nova: principal é **"▶ Estudar a lição"**, que rola até o
  estudo (explicação e exemplos com pronúncia); a prática completa
  (Praticar, Prática guiada, Escrever frases, Falar frases) fica numa seção
  **"Praticar" ao fim do estudo**, não mais no topo antes de estudar.
- Lição já concluída: **"Praticar"** vira o principal (revisão direta) e
  "Estudar a lição" continua acessível ao lado — na home e na lição.
- Lista de lições: "Toque para estudar a lição" / "Concluída — toque para
  revisar ou praticar". Ajuda atualizada para o mesmo fluxo.

### Testes
- `node tests/content-validation.js`: **PASS 68, FAIL 0** (5 validações novas:
  Ouvir/Devagar no montar/ouvir/dica/feedback, `moveItem` real simulado em
  Node + pointer events/toque/setas, textos do reportar ao professor, fluxo
  estudar-antes na home e na lição, prática direta em lição concluída).
- `node --check` em todos os JS + sw.js: OK. Servidor local: HTTP 200 em
  index, JS/CSS ?v=10, sw.js e manifest.

### Limitações honestas
- Arrastar em toque não foi testado em aparelho real nesta rodada: pointer
  events + `touch-action:none` nas palavras colocadas é o caminho padrão, mas
  gesto fino em celular/tablet/PC velho e leitor de tela precisam de
  conferência real. As alternativas (tocar para tirar, setas, Desfazer)
  cobrem quem não consegue arrastar.
- Ouvir a frase-alvo no montar facilita a ordem (é ajuda de escuta pedida
  pelo usuário); quem quiser desafio pode simplesmente não tocar.

## Mapa de níveis / currículo (?v=11) — só ambiente de teste

As 19 lições ganharam nível, ordem de estudo recomendada e pré-requisitos em
`data/curriculum.json` (`levels` + `path`), sem renomear id nem tocar no
progresso salvo. Pré-requisito é orientação, não trava: toda lição continua
abrindo para quem quer pular.

### Mapa (5/5/5/4)

- **Nível 1 • Começando** — presente, passado e futuro para o dia a dia:
  1. Presente simples · 2. Presente contínuo (antes: 1) ·
  3. Passado simples (antes: 1) · 4. Futuro com going to (antes: 2) ·
  5. Futuro com will (antes: 4)
- **Nível 2 • Básico** — andamento no passado, experiências, modais:
  6. Passado contínuo (antes: 3, 2) · 7. Presente perfeito (antes: 3) ·
  8. Verbos modais (antes: 1, 3) · 9. Padrões com verbos (antes: 1, 2) ·
  10. Phrasal verbs (antes: 1, 3)
- **Nível 3 • Intermediário** — planos, duração até agora, hipóteses, passiva:
  11. Presente com valor de futuro (antes: 1, 2, 4) ·
  12. Presente perfeito contínuo (antes: 2, 7) ·
  13. Passado perfeito (antes: 3, 7) ·
  14. Condicionais (antes: 3, 5, 8, 13) ·
  15. Voz passiva (antes: 1, 3, 7)
- **Nível 4 • Avançado** — formas perfeitas e contínuas de prazo/duração:
  16. Futuro contínuo (antes: 5, 2) · 17. Futuro perfeito (antes: 5, 7) ·
  18. Passado perfeito contínuo (antes: 6, 13, 12) ·
  19. Futuro perfeito contínuo (antes: 16, 17, 12)

### Onde aparece

- **Lista de lições:** agrupada por nível (cabeçalho "Nível N • nome",
  descrição funcional, selo e barra "X de Y concluídas"), lições na ordem
  1–19 com nome em português primeiro, inglês embaixo e "Antes desta: …"
  quando falta pré-requisito. Busca continua funcionando e também acha pelo
  nome do nível.
- **Home:** selo compacto "Nível N • nome" no cartão principal (com
  "Comece aqui" para quem nunca usou) e "Neste nível: X de Y" na linha de
  progresso existente — nenhum cartão novo. A próxima lição é a primeira não
  concluída na ordem recomendada; nível atual é o nível dela (tudo concluído:
  Nível 4).
- **Página da lição:** selo "Nível N • nome • Lição K de 19" e linha
  "Antes desta:" com links para os pré-requisitos (✓ nos já concluídos).
- **Ajuda:** passo 1 explica a ordem Nível 1→4 sem travar a escolha livre.

### Como uma trilha nova entra (vocabulário, escuta, leitura)

Níveis são globais (`levels`); cada lição do `path` tem `track`, `level`,
`order` e `prerequisites`. Para uma trilha nova: criar os JSONs das lições,
adicionar os itens ao `path` com o novo `track` (ex.: `"vocabulary"`),
registrar a trilha em `tracks` e ligar a navegação à trilha. Só trilha com
lição aparece (`tracksWithLessons()` em `data.js`; `pathByLevel`/`levelProgress`
em `study.js` já filtram por trilha) — nada de tela "em breve" vazia. A lógica
pura do mapa mora em `assets/js/study.js` (testável em Node, sem DOM/rede).

### Testes

- `node tests/content-validation.js`: **PASS 77, FAIL 0** (9 validações novas:
  4 níveis únicos, toda lição com nível/ordem únicos, pré-requisitos válidos
  e anteriores, ordem 1–19, progresso por nível 5/5/5/4 + nível atual +
  próxima lição com a lógica real de `study.js`, pulo sem trava, trilha
  futura sem tela vazia, interface por nível, ids/progresso intactos;
  assets ?v=11).
- `node --check` em todos os JS + sw.js: OK. Home, lista e página de lição
  renderizadas em Node para conferir os textos do mapa.

### Limitações honestas

- O nível é do currículo de verbos, não uma certificação (não é CEFR): diz
  onde o aluno está neste programa, não o nível geral de inglês dele.
- Quem já tinha progresso espalhado (ex.: concluiu lição avançada sem as
  básicas) vê a próxima lição voltar à primeira não concluída — é a
  orientação do mapa; nada é apagado nem travado.
- O selo do topo (Começando/Construindo/Avançado) continua sendo o nível de
  prática escolhido pelo aluno para a dificuldade das perguntas; o nível do
  mapa é o da trilha de lições. São coisas diferentes com nomes parecidos —
  se confundir em teste real, renomear um dos dois.

## Redesign editorial (?v=12) — só ambiente de teste

O usuário perguntou objetivamente se o programa tinha o "classic AI project
look". Tinha: fundo azul-lavanda com gradiente, glassmorphism com blur,
cards translúcidos para tudo, raio de 28px, sombras suaves grandes,
pills/badges em excesso, emojis como ícones, azul genérico de SaaS e
nenhuma identidade própria. A referência iOS tinha virado template de IA.
Este redesign troca a pele e a hierarquia sem remover recurso nenhum.
**Não publicado no live**; vai só para o vlabtest após revisão.

### Conceito: caderno de laboratório editorial

- **Paleta:** papel quente `#fbf8f1`, tinta quase-preta/azul-marinho
  `#172033`, azul de tinta de caneta `#17365d` nos botões principais e
  **vermelho de caneta de correção `#a62b1f`** como única cor de destaque —
  é a cor da pronúncia, da marca, do foco e dos filetes de margem. Não é
  azul SaaS, não é roxo, não tem gradiente azul-lavanda. Escuro vira papel
  noturno `#12161d` com tinta creme e destaque âmbar/vermelho claro.
  Contrastes calculados: tinta/papel 15,3:1; secundário 6,6:1;
  vermelho/papel 6,6:1; branco/azul-tinta 12,2:1 (todos AA+).
- **Tipografia (só sistema, offline, sem CDN):** serifada editorial
  (Iowan/Palatino/Georgia) nos títulos, no inglês dos exemplos e nos
  números de lição; sem-serifa do sistema no corpo e nos controles;
  **mono do sistema na pronúncia e nos rótulos**, como anotação de
  professor na margem. A pronúncia escrita deixou de ser nota de rodapé:
  é o elemento visual principal, em vermelho, com margem de caderno.
- **Estrutura em vez de card:** seções com filete forte no topo, listas
  com divisórias (índice de livro), cabeçalhos de nível com filete duplo,
  número da lição grande e vazado como abertura de capítulo, verbos como
  verbetes de dicionário. Raio consistente de 6px/4px, sombra zero.
- **Marca:** V de tinta sobre papel com o traço vermelho do acento da
  sílaba forte (`icon.svg` e cabeçalho coerentes). Ícones próprios em SVG
  inline `currentColor` (traço de caneta) em `assets/js/utils.js` e no
  `index.html`; nenhum emoji/símbolo como ícone de interface.
- **Papel pautado discreto** no fundo (linhas quase invisíveis), removido
  em alto contraste/transparência reduzida.

### O que foi removido do visual antigo

Fundo azul-lavanda e gradientes decorativos; glassmorphism/`backdrop-filter`
em topo, navegação e cards; cards translúcidos com sombra grande; raio de
28px e botões/pills totalmente arredondados; badges/pills coloridos (viraram
rótulos mono em caixa-alta com barra vermelha); emojis e símbolos
(✎ 🎙 ▶ ⌂ ☰ ↻ ⚙) como ícones; azul SaaS `#0057d9` e foco roxo;
topbar flutuante em cápsula e tabbar flutuante com blur (viraram cabeçalho
com filete duplo e navegação sólida; no desktop, índice lateral editorial).

### Tela a tela

- **Home:** abertura de capítulo — número grande vazado da próxima lição,
  título em serifada, nome em inglês em itálico editorial, meta e semana
  como régua/anotações; atalhos como índice com divisórias. Continua enxuta,
  estudar antes de praticar.
- **Lição:** mesmo número de capítulo, seções de estudo como lista editorial
  com divisórias (sem caixas), exemplos com margem vermelha, inglês grande
  em serifada e pronúncia mono vermelha logo abaixo.
- **Quiz:** folha de exercício sobre papel, pergunta em serifada grande,
  opções como lista com divisórias, feedback com barra lateral de correção,
  montar-frase com linha de base de caderno.
- **Verbos:** verbetes de dicionário com divisórias; ficha com formas em
  colunas com filete no topo e verbo grande em serifada.

### Acessibilidade e testes

Mantidos: contraste AA+, alvos grandes (botões 56px, navegação 64px),
A−/A+, alto contraste, escuro/automático, transparência e movimento
reduzidos, foco visível vermelho, responsivo celular/tablet/PC velho,
home enxuta, estudar antes de praticar, mapa de níveis e todos os formatos
de quiz. Assets em `?v=12`, cache `verb-lab-v41-v12`.
`node tests/content-validation.js`: **PASS 83, FAIL 0** (6 validações novas
travando o redesign: sem vidro/gradiente/sombra, paleta e fontes do sistema,
pronúncia em destaque, ícones SVG sem emoji, marca, acessibilidade).
`node --check` em todos os JS + sw.js: OK. Servidor local HTTP 200 em
index, CSS/JS `?v=12`, `icon.svg`, manifest e sw.js.

### Limitações honestas

- Serifada e mono são stacks do sistema: o desenho exato muda por aparelho
  (Georgia no Windows/Android, Palatino/Iowan no Apple). É o preço de zero
  custo, offline e CSP fechada — e a hierarquia se mantém em todas.
- O número vazado usa `-webkit-text-stroke`; onde não existe, cai para
  vermelho suave sólido. É decorativo (`aria-hidden`).
- Os PNGs de ícone (`icon-192/512.png`) continuam os antigos azuis: o
  snapshot do GitHub não sobe binário. O `icon.svg` novo é o principal;
  regenerar os PNGs a partir dele fica para quando houver rota de upload.
- Não conferido em aparelho real nesta rodada (sem navegador local);
  pauta do papel, número vazado e índice lateral precisam do olhar do
  usuário no vlabtest antes de qualquer ida ao live.

## Rodada corretiva P0 (?v=14, somente teste)

### Batch 0 — exposição no live ?v=10

O live compartilha o núcleo anterior ao mapa de níveis (?v=11) e ao redesign
editorial (?v=12). Portanto já estão no ar para alunos: P0 1–13 e 15–20 da
bateria (verbo do dia punindo certa, MC ambíguas, erros comuns falsos, dicas,
produção escrita/oral, SRS órfão, rollback, corrupção parcial, conclusão sem
desempenho, offline sem lições, SW apagando vizinho, autoteste/rodapé, barras
CSP e pronúncia), além da parte do P0-14 modal/skip/foco e do P0-22
versionamento manual. Só no teste estavam os efeitos específicos do mapa e
redesign: três conceitos de “nível” com contadores do currículo, contraste
auto-escuro 1,70:1 da paleta editorial e arquitetura de trilha do mapa.
Nenhuma alteração foi feita no live nesta rodada.

### Batches 1–4

- Conteúdo: 77 MC + 6 digitadas desambiguadas; 11 “erros” rebaixados para
  também-correto; hint específico em 343 perguntas + micro; acceptFull e
  sinônimos; verbQuestions coerente em 115 verbos × 3 abas; produção aceita
  variantes e oral recusa negação invertida.
- Pronúncia: read passado/particípio RÉD; hard HÁRD ≠ heard HÂRD; 14
  heterônimos; bugs de frase corrigidos; legenda curta da convenção.
- Progresso: SRS canônico/prune sem órfãos, rollback com assinatura e merge,
  saneamento de tipos, reset só `verb-lab-*`, conclusão ≥2/3 e prática por
  estudo/produção/erro.
- Economia/offline/confiança: XP anti-farm por item/sessão/dia, meta
  ajustável, um nível visível, contadores de fonte única, sem flash 0 XP,
  precache das 19 lições, SW com escopo e fallback não-HTML para JSON,
  autoteste/rodapé removidos, barras `<progress>`/data-pct sem style inline.
- Acessibilidade: trap/inert/foco devolvido, skip sem hash, aria-current
  page, contraste auto-escuro, A+ escalando rem, anúncios sem duplicar.

Assets e imports em `?v=14`, SW `VERSION='v13'` com cache por escopo.
Suíte principal executa também as regressões nomeadas:
content/pronunciation 136, progress/economy 22, offline/a11y 27 e
integration 17 asserções. Não testado em aparelho real: arrastar com dedo e
microfone no Motorola, leitores de tela, iPhone/Android/PC velho e uso por
criança/idoso/deficiência visual. Sequência tolerante não foi implementada:
janela de tolerância é decisão de produto ainda não definida.
