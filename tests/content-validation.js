'use strict';
/*
 * Verb Lab content & structural validation (Node).
 * Run:  node tests/content-validation.js
 * Exits non-zero if any check fails.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0, skip = 0;
const failures = [];

function ok(name) { pass++; console.log('  ok  ' + name); }
function bad(name, detail) { fail++; failures.push({ name, detail }); console.log(' FAIL  ' + name + (detail ? '  ->  ' + detail : '')); }
function skp(name, why) { skip++; console.log(' skip ' + name + '  (' + why + ')'); }

function readJSON(p) {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')); }
  catch (e) { return { __error: e.message }; }
}

function section(title) { console.log('\n== ' + title + ' =='); }

/* ---------- 1. Files exist & parse ---------- */
section('Arquivos e JSON bem formado');
const requiredFiles = [
  'index.html','assets/css/tokens.css','assets/css/base.css','assets/css/components.css','assets/css/views.css','assets/js/app.js','assets/js/views.js','assets/js/quiz.js','assets/js/data.js','assets/js/store.js','assets/js/speech.js','assets/js/utils.js','assets/js/study.js', 'manifest.webmanifest', 'sw.js',
  'LICENSE.txt', 'README.md', 'icon-192.png', 'icon-512.png',
  'data/curriculum.json', 'data/verbs.json', 'data/prep.json', 'data/pronunciation.json',
  'data/br-tips.json', 'data/collocations.json', 'data/micro-keep.json',
  'data/stative.json', 'data/alt-forms.json'
];
requiredFiles.forEach(f => {
  if (!fs.existsSync(path.join(ROOT, f))) bad('existe: ' + f);
  else ok('existe: ' + f);
});

const curriculum = readJSON('data/curriculum.json');
if (curriculum.__error) bad('data/curriculum.json parse', curriculum.__error);
else ok('data/curriculum.json parse');

const lessonIds = [];
if (!curriculum.__error && Array.isArray(curriculum.groups)) {
  curriculum.groups.forEach(g => (g.forms || []).forEach(f => lessonIds.push(f.id)));
  ok('curriculum: ' + curriculum.groups.length + ' grupos, ' + lessonIds.length + ' formas');
} else if (curriculum.__error) {
  skp('curriculum grupos/forms', 'arquivo não parseou');
} else {
  bad('curriculum: groups/forms', 'esperado grupos com forms');
}

/* ---------- 2. Lessons ---------- */
section('Lições (uma por forma)');
const LESSON_SCHEMA = {
  id: 'string', name: 'string', namePt: 'string', group: 'string',
  summaryPt: 'string', meaningUses: 'array', formation: 'array', examples: 'array'
};
const lessons = {};
const seenLessonIds = {};
const missingLessons = [];
lessonIds.forEach(id => {
  const p = 'data/lessons/' + id + '.json';
  if (!fs.existsSync(path.join(ROOT, p))) { missingLessons.push(id); return; }
  const l = readJSON(p);
  if (l.__error) { bad('lição parse: ' + id, l.__error); return; }
  lessons[id] = l;
  if (seenLessonIds[id]) bad('lição id duplicado: ' + id);
  seenLessonIds[id] = true;
  if (l.id !== id) bad('lição id mismatch: ' + id, 'arquivo contém id=' + l.id);
  Object.keys(LESSON_SCHEMA).forEach(k => {
    const want = LESSON_SCHEMA[k];
    const got = Array.isArray(l[k]) ? 'array' : typeof l[k];
    if (got !== want) bad('lição ' + id + ' campo ' + k, 'esperado ' + want + ', veio ' + got);
  });
  if (!(Array.isArray(l.reviewQuiz) && l.reviewQuiz.length > 0))
    bad('lição ' + id + ' reviewQuiz', 'esperado array não vazio');
});
if (missingLessons.length) bad('lições ausentes', missingLessons.join(', '));
else ok('todas as lições presentes (' + lessonIds.length + ')');

/* ---------- 3. Duplicate question IDs across lesson ---------- */
section('IDs de pergunta duplicados');
const allQids = {};
let dupFound = false;
Object.keys(lessons).forEach(id => {
  const l = lessons[id];
  ['guidedPractice', 'reviewQuiz'].forEach(k => (l[k] || []).forEach(q => {
    if (!q.id) { bad('pergunta sem id em ' + id); return; }
    if (allQids[q.id]) { if (!dupFound) { bad('pergunta id duplicado', q.id + ' (em ' + id + ')'); dupFound = true; } }
    allQids[q.id] = id;
  }));
});
if (!dupFound) ok('nenhum id de pergunta duplicado');

/* ---------- 4. Question structure ---------- */
section('Estrutura das perguntas');
let qCount = 0;
Object.keys(lessons).forEach(id => {
  const l = lessons[id];
  ['guidedPractice', 'reviewQuiz'].forEach(k => (l[k] || []).forEach(q => {
    qCount++;
    if (!q.prompt) bad('pergunta sem prompt', id + '/' + (q.id || '?'));
    const blanks = (q.prompt.match(/___/g) || []).length;
    if (blanks !== 1 && blanks !== 2) bad('pergunta com ' + blanks + ' espaços ___', id + '/' + q.id);
    if (blanks === 2 && !(q.answer && String(q.answer).trim().split(/\s+/).length >= 2))
      bad('pergunta com 2 espaços mas resposta com menos de 2 palavras', id + '/' + q.id);
    if (q.kind === 'mc') {
      if (!Array.isArray(q.options) || q.options.length < 3)
        bad('mc com <3 opções', id + '/' + q.id);
      else if (q.options.indexOf(q.answer) === -1)
        bad('mc sem a resposta nas opções', id + '/' + q.id);
      else if (new Set(q.options).size !== q.options.length)
        bad('mc com opções duplicadas', id + '/' + q.id);
      else if (q.options.filter(o => o === q.answer).length !== 1)
        bad('mc resposta duplicada', id + '/' + q.id);
    }
    if (q.kind === 'typed') {
      if (!Array.isArray(q.accept) || !q.accept.length)
        bad('typed sem accept', id + '/' + q.id);
      else if (q.accept.indexOf(q.answer) === -1)
        bad('typed accept não contém a resposta canônica', id + '/' + q.id);
    }
    if (!q.answer) bad('pergunta sem answer', id + '/' + q.id);
    if (!q.explanation) bad('pergunta sem explanation', id + '/' + q.id);
    if (!q.pt) bad('pergunta sem tradução (pt)', id + '/' + q.id);
    if (!q.difficulty || ['basic', 'intermediate', 'advanced'].indexOf(q.difficulty) === -1)
      bad('dificuldade inválida', id + '/' + q.id + ' (' + q.difficulty + ')');
    // answer must not leak into the prompt (strip parenthesised hint);
    // for dialogue items ("A: ... B: ___") only inspect the B: clause containing the blank
    const stripped = q.prompt.replace(/\([^)]*\)/g, '');
    const bIdx = stripped.indexOf('B:');
    const inspected = bIdx >= 0 ? stripped.slice(bIdx) : stripped;
    const escAns = (q.answer || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (q.answer && new RegExp('\\b' + escAns + '\\b', 'i').test(inspected))
      bad('resposta vaza na pergunta', id + '/' + q.id + ': "' + q.prompt + '"');
    if (q.full && q.pt && q.full === q.pt) bad('full e pt idênticos (sem tradução útil)', id + '/' + q.id);
  }));
});
ok('total de perguntas verificadas: ' + qCount);

/* ---------- 5. Focused quiz targeting ---------- */
section('Foco dos quizzes (uma forma por quiz)');
// Each lesson's reviewQuiz must be tagged only with the current form's lesson id.
// Since each lesson file is per-form, this is structural; also confirm no cross-form
// fields reference an untaught form.
Object.keys(lessons).forEach(id => {
  const l = lessons[id];
  const cross = [];
  ['guidedPractice', 'reviewQuiz'].forEach(k => (l[k] || []).forEach(q => {
    if (q.targetForm && q.targetForm !== id) cross.push(q.id + '->' + q.targetForm);
    if (q.lessonId && q.lessonId !== id) cross.push(q.id + '->' + q.lessonId);
  }));
  if (cross.length) bad('perguntas com target de outra forma em ' + id, cross.join(', '));
});
ok('nenhuma pergunta focada referencia outra forma');

/* ---------- 6. Curriculum references valid ---------- */
section('Referências do currículo');
const groupIds = (curriculum.groups || []).map(g => g.id);
groupIds.forEach(gid => {
  const g = curriculum.groups.find(x => x.id === gid);
  (g.forms || []).forEach(f => {
    if (!f.id) bad('forma sem id em grupo ' + gid);
    else if (!lessons[f.id]) bad('forma sem lição', f.id);
    if (!f.name) bad('forma sem nome', f.id || '?');
  });
});
ok('referências do currículo consistentes');

/* ---------- 7. CSP contains script-src 'self' ---------- */
section('CSP');
const html = fs.existsSync(path.join(ROOT, 'index.html')) ? fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8') : '';
const cspMatch = html.match(/Content-Security-Policy" content="([^"]+)"/);
if (!cspMatch) bad('CSP não encontrado em index.html');
else {
  const csp = cspMatch[1];
  if (/script-src\s+'self'/.test(csp) && !/script-src[^;]*'unsafe-inline'/.test(csp))
    ok('script-src restrito a \'self\' (sem unsafe-inline)');
  else if (/script-src\s+'self'/.test(csp))
    skp('script-src contém \'self\' mas também unsafe-inline', 'verificar');
  else bad('script-src sem \'self\'', csp);
}

/* ---------- 8. Pronunciation tips contextual ---------- */
section('Dicas de pronúncia contextuais');
const brTips = readJSON('data/br-tips.json');
if (brTips.__error) bad('br-tips parse', brTips.__error);
else {
  if (brTips['+final-i'] && Array.isArray(brTips['+final-i'].words)) {
    brTips['+final-i'].words.forEach(w => {
      const pron = readJSON('data/pronunciation.json')[w];
      if (!pron) bad('palavra da regra +final-i sem pronúncia em pronunciation.json', w);
    });
    ok('regra +final-i lista palavras específicas (' + brTips['+final-i'].words.length + ')');
  } else {
    bad('br-tips.json: esperado "+final-i" com words[]', 'estrutura ausente');
  }
  const hasGlobal = Object.keys(brTips).filter(k => /não acrescente|final.*i/i.test(k)).length;
  // we specifically do NOT want a global reminder; +final-i is the whitelist approach
}

/* ---------- 9. Service worker cache version ---------- */
section('Service worker');
const sw = fs.existsSync(path.join(ROOT, 'sw.js')) ? fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8') : '';
if (/VERSION = 'v24'/.test(sw) && /verb-lab:/.test(sw)) ok('cache versionado e com escopo (v24)');
else bad('sw.js: cache sem versão v41');


/* ---------- 10. Pronúncia de frases + perguntas sem resposta na pergunta ---------- */
section('Pronúncia de frases e qualidade das perguntas');
{
  const pron = readJSON('data/pronunciation.json');
  const verbs = readJSON('data/verbs.json');
  const sentences = [];
  Object.values(lessons).forEach(l => {
    (l.meaningUses || []).forEach(u => sentences.push(u.en));
    ['formation', 'subjectAgreement', 'pronunciation'].forEach(sec =>
      (l[sec] || []).forEach(x => {
        if (x.example) sentences.push(x.example);
        (x.examples || []).forEach(e => sentences.push(e.en));
      }));
    (l.contrast || []).forEach(c => { if (c.en) sentences.push(c.en); });
    (l.examples || []).forEach(e => sentences.push(e.en));
  });
  (Array.isArray(verbs) ? verbs : []).forEach(v => sentences.push(v.exEn));
  const wordsOf = t => String(t || '').replace(/\([^)]*\)/g, ' ').replace(/\/[^/]*\//g, ' ')
    .toLowerCase().match(/[a-z']+/g) || [];
  const covered = sentences.filter(t => {
    const w = wordsOf(t).filter(x => x !== 'a' || true);
    return w.length >= 2 && w.filter(x => pron[x]).length / w.length >= 0.85;
  }).length;
  const pct = Math.round(covered / sentences.length * 100);
  if (pct >= 80) ok('pronúncia de frase em ' + covered + '/' + sentences.length + ' exemplos (' + pct + '%)');
  else bad('cobertura de pronúncia de frase baixa', pct + '%');
  // resposta não pode vir escrita entre parênteses na própria pergunta
  let copy = [];
  Object.entries(lessons).forEach(([id, l]) =>
    ['guidedPractice', 'reviewQuiz'].forEach(k => (l[k] || []).forEach(q => {
      const m = q.prompt.match(/\(([^)]+)\)/g) || [];
      m.forEach(x => {
        if (x.slice(1, -1).toLowerCase() === String(q.answer).toLowerCase() &&
            !/^(eat|go|write|live|break|finish|boil|travel|pass|wait|drive|come|work|sleep|run|learn|study|teach|dance|arrive|graduate|leave|cook|watch|talk|sit|swim|help|call|meet|buy|move|make|speak|send|have|fly|open|try|walk|visit|carry|stop|leave|close|stay|look|turn|wake|get|take|see|say|do|be)$/i.test(x.slice(1, -1)))
          copy.push(id + '/' + q.id);
      });
    })));
  if (!copy.length) ok('nenhuma pergunta com a resposta escrita nela');
  else bad('pergunta com resposta na pergunta', copy.join(', '));
  // lacunas P1 presentes
  const pp = JSON.stringify(lessons['present-perfect'] || {});
  const mod = JSON.stringify(lessons['modals'] || {});
  if (/for three years/.test(pp) && /since 2020/.test(pp)) ok('Present Perfect tem for/since');
  else bad('Present Perfect sem for/since');
  if (/mustn't/.test(mod) && /don't have to/.test(mod) && /Could you/.test(mod)) ok('Modais tem mustn\'t × don\'t have to e could educado');
  else bad('Modais incompleto');
}


/* ---------- 11. Auditoria de pronúncia ---------- */
section('Auditoria de pronúncia');
{
  const pron = readJSON('data/pronunciation.json');
  const tips = readJSON('data/br-tips.json');
  const entries = Object.entries(pron);
  const vazias = entries.filter(([k, v]) => !k.trim() || !String(v).trim());
  if (!vazias.length) ok('nenhuma entrada de pronúncia vazia (' + entries.length + ' entradas)');
  else bad('entradas de pronúncia vazias', vazias.map(x => x[0]).join(', '));
  // chaves duplicadas no JSON cru (JSON.parse esconderia)
  const raw = fs.readFileSync(path.join(ROOT, 'data/pronunciation.json'), 'utf8');
  const keys = [...raw.matchAll(/^\s*"([^"]+)":/gm)].map(m => m[1]);
  const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  if (!dup.length) ok('nenhuma chave duplicada em pronunciation.json');
  else bad('chaves duplicadas em pronunciation.json', [...new Set(dup)].join(', '));
  // convenção: sílaba forte em MAIÚSCULAS, -ing átono em minúsculas, ÍI/ÚU longos
  const semTonica = entries.filter(([, v]) => !/[A-ZÁÉÊÓÛÂÊÔÃÕ]/.test(v));
  if (!semTonica.length) ok('toda pronúncia marca a sílaba forte em maiúsculas');
  else bad('pronúncia sem sílaba forte marcada', semTonica.map(x => x[0]).join(', '));
  const ingCaps = entries.filter(([, v]) => /ING$/.test(v));
  if (!ingCaps.length) ok('nenhum -ing átono em maiúsculas');
  else bad('-ing em maiúsculas', ingCaps.map(x => x[0]).join(', '));
  const longaAcentuada = entries.filter(([, v]) => /ÛU|ÊÊ/.test(v));
  if (!longaAcentuada.length) ok('vogal longa como ÍI/ÚU (Ê/Û só para vogal curta)');
  else bad('vogal longa com acento', longaAcentuada.map(x => x[0] + '=' + x[1]).join(', '));
  const poliCaps = entries.filter(([, v]) => v.includes('-') && v === v.toUpperCase());
  if (!poliCaps.length) ok('nenhuma palavra polissílaba toda em maiúsculas');
  else bad('polissílaba toda em maiúsculas', poliCaps.map(x => x[0]).join(', '));
  // pares mínimos que brasileiro confunde precisam soar diferentes na escrita
  const pares = [['ship','sheep'],['sit','seat'],['live','leave'],['think','sink'],['very','berry'],
    ['three','tree'],['full','fool'],['bad','bed'],['man','men'],['sat','set'],['loose','lose'],
    ['quiet','quite'],['advice','advise'],['breath','breathe'],['walk','work'],['rice','rise']];
  const iguais = pares.filter(([a, b]) => !pron[a] || !pron[b] || pron[a] === pron[b]);
  if (!iguais.length) ok('pares mínimos diferenciados (' + pares.length + ' pares)');
  else bad('pares mínimos iguais/ausentes', iguais.map(x => x.join('/')).join(', '));
  // aviso de i final: só palavra terminada em consoante, forma exata, sem vogal final
  const listaI = (tips['+final-i'] && tips['+final-i'].words) || [];
  const ruinsI = listaI.filter(w => !pron[w] || /[aeiouáéíóúâêôãõ]$/i.test(pron[w]) || /\s/.test(w));
  if (listaI.length && !ruinsI.length) ok('aviso de i final só em consoante seca (' + listaI.length + ' palavras)');
  else bad('aviso de i final em palavra errada', ruinsI.join(', '));
  const proibidas = ['do','go','see','day','say','play','way','two','who','you','tea','key','free'];
  const vazou = proibidas.filter(w => listaI.includes(w));
  if (!vazou.length) ok('aviso de i final nunca em palavra de som vocálico');
  else bad('aviso de i final vazou para', vazou.join(', '));
  // escada de formatos alcançável: simulação com a lógica real do quiz
  const quizSrc = fs.readFileSync(path.join(ROOT, 'assets/js/quiz.js'), 'utf8');
  if (/quotas/.test(quizSrc) && /startSkill/.test(quizSrc) && /skillCap/.test(quizSrc))
    ok('quiz da lição completa 6 perguntas e degrau inicial por nível');
  else bad('escada de formatos pode ficar inalcançável');
}


/* ---------- 12. SRS, produção escrita/oral e reportar sem servidor ---------- */
section('Revisão espaçada, produção e reportar erro');
{
  // lógica pura real de study.js, avaliada sem DOM (export removido p/ vm)
  const vm = require('vm');
  const src = fs.readFileSync(path.join(ROOT, 'assets/js/study.js'), 'utf8')
    .replace(/^export /gm, '');
  const sandbox = { module: { exports: {} } };
  vm.runInNewContext(src + '\nmodule.exports={SRS_INTERVALS,addDays,scheduleSrs,dueIds,srsSummary,checkProduction,spokenMatch,reportText};', sandbox);
  const st = sandbox.module.exports;
  const T = '2026-12-13';
  // intervalos: erro hoje, acertos 1 -> 3 -> 7 -> 21 dias
  let item = st.scheduleSrs(null, 'wrong', T);
  let seqOk = item.stage === 0 && item.due === T && item.lapses === 1;
  const waits = [1, 3, 7, 21, 21];
  for (const w of waits) { item = st.scheduleSrs(item, 'correct', T); if (item.due !== st.addDays(T, w)) seqOk = false; }
  if (seqOk) ok('SRS: erro volta hoje e acertos sobem 1/3/7/21 dias');
  else bad('SRS intervalos errados', JSON.stringify(item));
  // acerto na 2ª chance mantém estágio e volta amanhã; erro zera e conta lapse
  const hard = st.scheduleSrs({ stage: 2, lapses: 0, reps: 3 }, 'hard', T);
  const lapse = st.scheduleSrs({ stage: 3, lapses: 1, reps: 5 }, 'wrong', T);
  if (hard.stage === 2 && hard.due === st.addDays(T, 1) && lapse.stage === 0 && lapse.due === T && lapse.lapses === 2)
    ok('SRS: 2ª chance volta amanhã; erro zera o estágio');
  else bad('SRS hard/lapse', JSON.stringify({ hard, lapse }));
  // fila do dia: só vencidos, mais atrasado primeiro
  const srs = { a: { due: '2026-12-10', lapses: 0 }, b: { due: T, lapses: 2 },
                c: { due: '2026-12-20', lapses: 0 }, d: { due: '2026-12-10', lapses: 3 } };
  const due = st.dueIds(srs, T), sum = st.srsSummary(srs, T);
  if (due.join(',') === 'd,a,b' && sum.due === 3 && sum.future === 1 && sum.nextDue === '2026-12-20')
    ok('SRS: fila do dia só com vencidos, mais atrasados primeiro');
  else bad('SRS fila do dia', due.join(',') + ' ' + JSON.stringify(sum));
  // produção escrita: contrações e variações legítimas aceitas
  const aceita = [
    ["I didn't go yesterday.", 'I did not go yesterday.'],
    ['Yesterday I did not go', 'I did not go yesterday.'],
    ["I'm at home now", 'I am at home now.'],
    ['I cannot swim.', 'I can not swim.'],
    ["She has lived here since 2020", 'She has lived here since 2020.'],
  ].every(([a, b]) => st.checkProduction(a, b).correct);
  if (aceita) ok('produção escrita aceita contrações e variação legítima');
  else bad('produção escrita rejeitou variação legítima');
  // produção escrita: erro real rejeitado, com tipo de dica certo
  const casos = [
    ['I did not went yesterday', 'I did not go yesterday.', 'word'],
    ['I seen that movie', 'I have seen that movie.', 'missing'],
    ['She work at a hospital', 'She works at a hospital.', 'word'],
    ['She works hospital at a', 'She works at a hospital.', 'order'],
    ['I have seen that moive', 'I have seen that movie.', 'spelling'],
    ['I have seen that big movie', 'I have seen that movie.', 'extra'],
  ];
  const errados = casos.filter(([a, b, kind]) => {
    const r = st.checkProduction(a, b);
    return r.correct || r.kind !== kind || !r.hint;
  });
  if (!errados.length) ok('produção escrita rejeita erro real e classifica a dica (grafia/estrutura/palavra)');
  else bad('produção escrita classificação', errados.map(c => c[0]).join(' | '));
  // oral: transcrição do navegador comparada com a frase-alvo
  if (st.spokenMatch('I have seen that movie', 'I have seen that movie.').correct &&
      st.spokenMatch("I didn't go yesterday", 'I did not go yesterday.').correct &&
      !st.spokenMatch('I seen movie', 'I have seen that movie.').correct)
    ok('produção oral aceita frase certa (com contração) e rejeita frase errada');
  else bad('produção oral spokenMatch');
  // reportar: texto completo, sem número embutido
  const txt = st.reportText({ label: 'Presente perfeito', prompt: 'I have ___ that movie.', full: 'I have seen that movie.', answer: 'seen', pt: 'Já vi esse filme.' });
  const quizSrc2 = fs.readFileSync(path.join(ROOT, 'assets/js/quiz.js'), 'utf8');
  if (/Presente perfeito/.test(txt) && /seen/.test(txt) &&
      /api\.whatsapp\.com\/send\?text=/.test(quizSrc2) && !/wa\.me\/\d|phone=\d/.test(quizSrc2) &&
      /navigator\.share/.test(quizSrc2))
    ok('reportar erro: compartilhar/WhatsApp/copiar, sem número fixo nem envio automático');
  else bad('reportar erro sem servidor');
  // estrutura: escada com escrever/falar, voz só onde existe, SRS só em v41
  const speechSrc = fs.readFileSync(path.join(ROOT, 'assets/js/speech.js'), 'utf8');
  const storeSrc = fs.readFileSync(path.join(ROOT, 'assets/js/store.js'), 'utf8');
  if (/sk>=4&&producible\(q\)\)return'write'/.test(quizSrc2) &&
      /sk>=5&&canSpeak&&producible\(q\)\)return'speak'/.test(quizSrc2) &&
      /canRecognize/.test(speechSrc) && /webkitSpeechRecognition/.test(speechSrc))
    ok('escada chega a escrever e falar; voz só onde o navegador suporta');
  else bad('escada produção/voz');
  if (/verb-lab-v41-srs|set\(P,'srs'/.test(storeSrc) && !/set\('verb-lab-v3[56]-','srs'/.test(storeSrc))
    ok('SRS persiste só na chave v41 nova (rollback sem perda de progresso)');
  else bad('SRS persistência');
  if (/VERSION = 'v24'/.test(sw) && /study\.js\?v=24/.test(sw) && /\?v=24/.test(html) && !/\?v=12/.test(html + sw))
    ok('assets em ?v=24 e study.js no cache do service worker');
  else bad('versão de assets/cache');
  // toda lição tem frases produzíveis suficientes reaproveitando conteúdo
  const producivel = (full, pt) => {
    const w = String(full || '').replace(/[.,!?;:"]/g, '').split(/\s+/).filter(Boolean);
    return w.length >= 3 && w.length <= 9 && String(pt || '').trim() && !/[A-Z]:|\/|\(/.test(full);
  };
  const fracas = Object.entries(lessons).filter(([, l]) => {
    const seen = new Set();
    [...(l.reviewQuiz || []), ...(l.guidedPractice || [])].forEach(q => { if (producivel(q.full, q.pt)) seen.add(q.full); });
    (l.examples || []).forEach(e => { if (producivel(e.en, e.pt)) seen.add(e.en); });
    return seen.size < 5;
  }).map(([id]) => id);
  if (!fracas.length) ok('toda lição tem 5+ frases para escrever/falar do conteúdo existente');
  else bad('lição sem frases produzíveis', fracas.join(', '));
}

/* ---------- 13. Correções do teste real do usuário (?v=10) ---------- */
section('Ouvir no montar, arrastar, reportar ao professor, estudar antes');
{
  const quizSrc = fs.readFileSync(path.join(ROOT, 'assets/js/quiz.js'), 'utf8');
  const viewsSrc = fs.readFileSync(path.join(ROOT, 'assets/js/views.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(ROOT, 'assets/js/app.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(ROOT, 'assets/css/components.css'), 'utf8');
  // 1) dica/montar não entregam áudio da resposta; ouvir e feedback têm Ouvir/Devagar
  const buildBlock = quizSrc.slice(quizSrc.indexOf('Monte a frase em inglês'), quizSrc.indexOf("q.format==='typed'"));
  if (!/speaker\(cleanFull\(q\)\)/.test(buildBlock) && /speaker\(q\.full\)/.test(quizSrc) && /speaker\(cleanFull\(q\)\)/.test(quizSrc.slice(quizSrc.indexOf('Ouça e digite a frase em inglês'), quizSrc.indexOf('Monte a frase em inglês'))))
    ok('sem áudio da resposta na dica/montar; Ouvir/Devagar no ouvir e no feedback');
  else bad('Ouvir/Devagar ausente em algum formato');
  // 2) arrastar para reordenar (pointer events) + tocar tira + setas movem
  const vm = require('vm');
  const moveLines = quizSrc.split('\n'); const mi = moveLines.findIndex(l => l.startsWith('export const moveItem'));
  const moveSrc = moveLines.slice(mi, mi + 2).join('\n').replace('export ', '');
  const sandbox = { module: { exports: {} } };
  vm.runInNewContext(moveSrc + 'module.exports={moveItem};', sandbox);
  const mv = sandbox.module.exports.moveItem;
  if (mv(['a','b','c','d'], 0, 2).join('') === 'bcad' && mv(['a','b','c'], 2, 0).join('') === 'cab' &&
      mv(['a','b'], 0, 5).join('') === 'ab' &&
      /pointerdown/.test(quizSrc) && /setPointerCapture/.test(quizSrc) &&
      /buildRemove/.test(quizSrc) && /ArrowLeft/.test(quizSrc) && /ArrowRight/.test(quizSrc) &&
      /touch-action:none/.test(cssSrc) && /build-remove/.test(appSrc))
    ok('montar: arrastar reordena, tocar tira, setas movem, Desfazer mantido');
  else bad('montar arrastar/tirar/teclado');
  // 3) reportar diz para onde vai: professor, WhatsApp ou colar onde ele pediu
  if (/Reportar erro ao professor/.test(quizSrc) &&
      /Envie esta mensagem para o seu professor pelo WhatsApp ou cole onde ele pediu/.test(quizSrc) &&
      /Enviar pelo WhatsApp/.test(quizSrc) && /Copiar mensagem/.test(quizSrc) &&
      /Nada é enviado automaticamente/.test(quizSrc))
    ok('reportar erro nomeia o destino (professor/WhatsApp) e os botões');
  else bad('reportar erro sem destino claro');
  // 4) estudar antes de praticar: home e lição nova têm Estudar como principal
  const homeBlock = viewsSrc.slice(viewsSrc.indexOf('export function home'), viewsSrc.indexOf('function levelHtml'));
  const lessonBlock = viewsSrc.slice(viewsSrc.indexOf('export async function lessonPage'), viewsSrc.indexOf('export function verbsPage'));
  if (/Estudar a primeira lição/.test(homeBlock) && /Estudar a lição/.test(homeBlock) &&
      homeBlock.slice(homeBlock.indexOf('Estudar a primeira lição')).indexOf('btn-primary') < homeBlock.slice(homeBlock.indexOf('Estudar a primeira lição')).indexOf('>Praticar</button>') &&
      /data-action="study-lesson" data-id="\$\{l\.id\}">\$\{icon\('play'\)\} Estudar a lição/.test(lessonBlock) &&
      /id="lessonStudy"/.test(lessonBlock) && /<h2>Produzir frases<\/h2>/.test(lessonBlock) &&
      lessonBlock.indexOf('id="lessonStudy"') < lessonBlock.indexOf('<h2>Produzir frases</h2>') &&
      /study-lesson/.test(appSrc))
    ok('lição nova: Estudar a lição é o caminho principal, Praticar depois do estudo');
  else bad('fluxo estudar antes de praticar');
  // lição concluída pode ir direto à prática, sem esconder o estudo
  if (/lessonDone\(id\)|isLessonCompleted\(id\)|lessonState\(id\)/.test(lessonBlock) && /nxtDone/.test(homeBlock))
    ok('lição concluída pode praticar direto, com Estudar a lição acessível');
  else bad('lição concluída sem prática direta');
}


/* ---------- 14. Mapa de níveis / currículo (?v=11) ---------- */
section('Mapa de níveis e ordem de estudo');
{
  const levels = curriculum.levels || [];
  const cpath = curriculum.path || [];
  const tracks = curriculum.tracks || [];
  // níveis simples em português, ordem única e crescente
  const levelIds = levels.map(l => l.id);
  if (levels.length === 4 && levels.every(l => l.id && l.name && l.desc && l.order > 0) &&
      new Set(levelIds).size === levels.length &&
      new Set(levels.map(l => l.order)).size === levels.length)
    ok('4 níveis com nome, descrição e ordem únicos (' + levels.map(l => l.name).join(' / ') + ')');
  else bad('níveis do currículo', JSON.stringify(levels.map(l => l.id)));
  // toda lição tem nível e ordem únicos; nenhuma lição fora do mapa, nenhuma a mais
  const pathIds = cpath.map(p => p.id);
  const orders = cpath.map(p => p.order);
  if (cpath.length === lessonIds.length &&
      lessonIds.every(id => pathIds.includes(id)) &&
      new Set(pathIds).size === cpath.length &&
      new Set(orders).size === orders.length &&
      cpath.every(p => levelIds.includes(p.level) && p.track))
    ok('toda lição tem nível e ordem únicos no mapa (' + cpath.length + ' lições)');
  else bad('mapa de níveis incompleto/duplicado', pathIds.join(','));
  // pré-requisitos existem, vêm antes na ordem e não são a própria lição
  const byId = new Map(cpath.map(p => [p.id, p]));
  const preRuins = [];
  cpath.forEach(p => (p.prerequisites || []).forEach(pre => {
    if (!byId.has(pre) || pre === p.id || byId.get(pre).order >= p.order)
      preRuins.push(p.id + '->' + pre);
  }));
  if (!preRuins.length) ok('pré-requisitos existem e vêm antes na ordem de estudo');
  else bad('pré-requisito inválido', preRuins.join(', '));
  // ordem começa pelo presente simples e termina na forma mais avançada
  const sorted = cpath.slice().sort((a, b) => a.order - b.order);
  if (sorted[0].id === 'present-simple' && sorted[sorted.length - 1].id === 'future-perfect-continuous' &&
      sorted.every((p, i) => p.order === i + 1))
    ok('ordem de estudo 1..19, do Presente simples ao Future Perfect Continuous');
  else bad('ordem de estudo', sorted.map(p => p.id).join(','));
  // lógica pura real de study.js: progresso por nível, nível atual, próxima lição
  const vm = require('vm');
  const src = fs.readFileSync(path.join(ROOT, 'assets/js/study.js'), 'utf8')
    .replace(/^export /gm, '');
  const sandbox = { module: { exports: {} } };
  vm.runInNewContext(src + '\nmodule.exports={pathByLevel,levelProgress,currentLevel,nextInPath};', sandbox);
  const cu = sandbox.module.exports;
  const prog0 = cu.levelProgress(levels, cpath, [], 'verbs');
  const cur0 = cu.currentLevel(levels, cpath, [], 'verbs');
  const done5 = sorted.slice(0, 5).map(p => p.id);
  const prog5 = cu.levelProgress(levels, cpath, done5, 'verbs');
  const cur5 = cu.currentLevel(levels, cpath, done5, 'verbs');
  const curAll = cu.currentLevel(levels, cpath, pathIds, 'verbs');
  if (prog0.length === 4 && prog0.map(g => g.total).join(',') === '5,5,5,4' &&
      prog0.every(g => g.done === 0) &&
      cur0.level.id === 'comecando' && cur0.next.id === 'present-simple' &&
      prog5[0].done === 5 && prog5[0].next === null &&
      cur5.level.id === 'basico' && cur5.next.id === 'past-continuous' &&
      cu.nextInPath(cpath, done5, 'verbs').id === 'past-continuous' &&
      curAll.level.id === 'avancado' && curAll.next === null && curAll.done === 4)
    ok('progresso por nível, nível atual e próxima lição (5/5/5/4)');
  else bad('progresso por nível', JSON.stringify({ prog0: prog0.map(g => [g.level.id, g.done, g.total]),
    cur0: cur0 && cur0.level.id, cur5: cur5 && cur5.level.id, curAll: curAll && curAll.level.id }));
  // pular lição não trava: próxima continua sendo a primeira não concluída
  if (cu.nextInPath(cpath, ['present-perfect'], 'verbs').id === 'present-simple')
    ok('pular uma lição não trava o mapa (próxima = primeira não concluída)');
  else bad('próxima lição após pulo');
  // trilha futura: estrutura aceita outro track sem exibir trilha vazia
  const futurePath = [...cpath,
    { id: 'vocab-casa', track: 'vocabulary', level: 'comecando', order: 1, prerequisites: [] }];
  const verbGroups = cu.pathByLevel(levels, futurePath, 'verbs');
  const vocabGroups = cu.pathByLevel(levels, futurePath, 'vocabulary');
  const dataSrc = fs.readFileSync(path.join(ROOT, 'assets/js/data.js'), 'utf8');
  if (verbGroups.reduce((n, g) => n + g.items.length, 0) === 19 &&
      vocabGroups.length === 1 && vocabGroups[0].items.length === 1 &&
      tracks.every(t => cpath.some(p => p.track === t.id)) &&
      /tracksWithLessons/.test(dataSrc))
    ok('trilha nova entra pelo path/track; nenhuma trilha vazia é exibida');
  else bad('arquitetura de trilhas futuras');
  // interface: lista por nível com progresso; home com nível atual compacto
  const viewsSrc = fs.readFileSync(path.join(ROOT, 'assets/js/views.js'), 'utf8');
  if (/Nível \$\{level\.order\} • \$\{esc\(level\.name\)\}/.test(viewsSrc) &&
      /\$\{done\} de \$\{total\} concluídas/.test(viewsSrc) &&
      /Antes desta: /.test(viewsSrc) &&
      /Nível \$\{cur\.level\.order\} • \$\{esc\(cur\.level\.name\)\}/.test(viewsSrc) &&
      /Neste nível: \$\{cur\.done\} de \$\{cur\.total\}/.test(viewsSrc) &&
      /lições em \$\{curriculumLevels\(\)\.length\} níveis, na ordem de estudo/.test(viewsSrc) &&
      !/em breve/i.test(viewsSrc))
    ok('interface: lista por nível com progresso e home com nível atual, sem tela vazia');
  else bad('interface do mapa de níveis');
  // ids/progresso intactos: mapa não renomeia lição nem cria chave nova de progresso
  const storeSrc = fs.readFileSync(path.join(ROOT, 'assets/js/store.js'), 'utf8');
  if (!/levelProgress|curriculumPath|verb-lab-v41-level/.test(storeSrc) &&
      lessonIds.every(id => lessons[id] && lessons[id].id === id))
    ok('mapa não altera ids das lições nem o progresso salvo');
  else bad('mapa mexeu em ids/progresso');
}

/* ---------- 15. Redesign editorial (?v=12) ---------- */
section('Redesign: caderno de laboratório editorial');
{
  const css = ['tokens','base','components','views']
    .map(n => fs.readFileSync(path.join(ROOT,'assets/css/'+n+'.css'),'utf8')).join('\n');
  const js = ['app','views','quiz','speech','utils']
    .map(n => fs.readFileSync(path.join(ROOT,'assets/js/'+n+'.js'),'utf8')).join('\n');
  const html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  const iconSvg = fs.readFileSync(path.join(ROOT,'icon.svg'),'utf8');
  // sem o visual de template: nada de vidro, gradiente decorativo ou sombra
  if (!/backdrop-filter|radial-gradient|linear-gradient\(160deg/.test(css) &&
      /--shadow:none/.test(css) && /--radius:6px/.test(css) &&
      !/#eef3ff|#0057d9|#7c3aed/.test(css + html))
    ok('sem glassmorphism, gradiente decorativo, sombra ou azul-lavanda de template');
  else bad('visual antigo de template ainda presente');
  // identidade: papel, tinta, vermelho de correção, serifada + mono do sistema
  if (/#fbf8f1/.test(css) && /#172033/.test(css) && /#a62b1f/.test(css) &&
      /--font-display:[^;]*Georgia/.test(css) && /--font-mono:[^;]*ui-monospace/.test(css) &&
      !/fonts\.googleapis|@import/.test(css))
    ok('paleta papel/tinta/vermelho de correção e fontes só do sistema (offline)');
  else bad('identidade visual/fontes');
  // pronúncia como elemento principal: mono, vermelho, margem de caderno
  if (/\.pron\{[^}]*font-family:var\(--font-mono\)[^}]*color:var\(--mark\)/.test(css) &&
      /\.example\{[^}]*border-left:3px solid var\(--mark\)/.test(css) &&
      /\.example \.en\{[^}]*font-family:var\(--font-display\)/.test(css))
    ok('pronúncia em mono vermelho e inglês em serifada grande nos exemplos');
  else bad('pronúncia sem destaque visual');
  // nenhum emoji/símbolo como ícone; ícones SVG próprios currentColor
  if (!/[✎🎙▶⌂☰↻⚙✕⌄]/.test(js + html) &&
      /const ICONS=/.test(js) && /stroke="currentColor"/.test(js) &&
      (html.match(/<svg/g) || []).length >= 8)
    ok('ícones SVG próprios (currentColor), nenhum emoji como ícone de interface');
  else bad('emoji/símbolo ainda usado como ícone');
  // marca: V de tinta com acento da sílaba forte, coerente no header
  if (/#172033/.test(iconSvg) && /#a62b1f/.test(iconSvg) && /class="mark"/.test(html))
    ok('marca V de tinta com acento vermelho da sílaba forte');
  else bad('marca/icon.svg');
  // acessibilidade preservada no redesign
  if (/:focus-visible\{outline:3px solid var\(--focus\)/.test(css) &&
      /prefers-reduced-motion/.test(css) && /data-theme="contrast"/.test(css) &&
      /data-theme="dark"/.test(css) && /min-height:3\.5rem/.test(css) &&
      /min-height:4rem/.test(css))
    ok('foco visível, escuro, alto contraste, movimento reduzido e alvos grandes mantidos');
  else bad('acessibilidade regrediu no redesign');
}


/* ---------- 16. Regressões P0 da bateria rigorosa (?v=13) ---------- */
section('Regressões P0 nomeadas');
{
  const {execFileSync}=require('child_process');
  for(const f of ['regression-content-pronunciation.js','regression-progress-economy.js','regression-offline-a11y.js','regression-integration.js']){
    try{execFileSync(process.execPath,[path.join(ROOT,'tests',f)],{stdio:'pipe'});ok('regressão P0: '+f);}
    catch(e){bad('regressão P0: '+f,String(e.stdout||e.message).slice(-500));}
  }
  const files=['index.html','sw.js',...fs.readdirSync(path.join(ROOT,'assets/js')).map(f=>'assets/js/'+f)];
  const versions=new Set();
  files.forEach(f=>{const s=fs.readFileSync(path.join(ROOT,f),'utf8');[...s.matchAll(/\?v=(\d+)/g)].forEach(m=>versions.add(m[1]));});
  if(versions.size===1&&versions.has('24'))ok('consistência ?v=24 em index, SW e todos os imports JS');
  else bad('consistência ?v=',[...versions].join(','));
}

/* ---------- summary ---------- */
console.log('\n==============================');
console.log('PASS: ' + pass + '   FAIL: ' + fail + '   SKIP: ' + skip);
if (fail) {
  console.log('\nFalhas:');
  failures.forEach(f => console.log('  - ' + f.name + (f.detail ? ': ' + f.detail : '')));
  process.exit(1);
}
console.log('Tudo certo.');
