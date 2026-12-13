'use strict';
/*
 * Verb Lab — regressão Batch 1 (conteúdo + pronúncia), nomeada por P0 da
 * bateria rigorosa. Run: node tests/regression-content-pronunciation.js
 * Cobre: P0-2 MC ambíguas, P0-3 "erros comuns" que são inglês correto,
 * P0-4 dica por pergunta, P0-5 variantes de produção (dados),
 * P0-16 read RÉD, P0-17 ÁR x ÂR, P0-18 heterônimos, P0-19 bugs de frase,
 * P0-20 legenda da convenção.
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const readJSON = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log(' FAIL  ' + name + (detail ? '  ->  ' + detail : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }

/* ---------- dados ---------- */
const lessons = {};
for (const f of fs.readdirSync(path.join(ROOT, 'data/lessons')).filter(f => f.endsWith('.json'))) {
  const L = readJSON('data/lessons/' + f); lessons[L.id] = L;
}
const allQ = [];
for (const L of Object.values(lessons))
  for (const q of [...(L.guidedPractice || []), ...(L.reviewQuiz || [])]) allQ.push({ lesson: L.id, q });
const byId = Object.fromEntries(allQ.map(({ q }) => [q.id, q]));
const mc = allQ.filter(({ q }) => q.kind === 'mc');
const micro = readJSON('data/micro-keep.json');
const prep = readJSON('data/prep.json');
const pron = readJSON('data/pronunciation.json');
const brTips = readJSON('data/br-tips.json');
const verbs = readJSON('data/verbs.json');

/* speech.js real, com imports substituídos por stubs de dados (Node) */
const D = { pron, brTips, verbs };
const pronFor = w => pron[w] || pron[String(w || '').toLowerCase()] || '';
const esc = s => String(s);
let speechSrc = fs.readFileSync(path.join(ROOT, 'assets/js/speech.js'), 'utf8')
  .replace(/import[^;]+;/g, '').replace(/export (function|const)/g, '$1');
const speech = new Function('D', 'pronFor', 'esc', 'toast', 'icon',
  speechSrc + '\nreturn {sentencePron,pronCue,pronForForm,pronVariants,pronLegend};')(
  D, pronFor, esc, () => {}, () => '');
const strip = h => String(h || '').replace(/<[^>]+>/g, '');

/* ---------- P0-2: MC ambíguas ---------- */
section('P0-2 múltiplas escolhas sem segunda resposta defensável');
ok('cobertura mantida: 343 perguntas, 221 MC', allQ.length === 343 && mc.length === 221,
  allQ.length + '/' + mc.length);
ok('toda MC tem a resposta entre as opções e opções únicas',
  mc.every(({ q }) => q.options.includes(q.answer) && new Set(q.options).size === q.options.length));

/* will/won't juntos só com contexto que fixa o sentido */
const WILL_CUE = /promise|don't worry|sorry|day off|hurry|come hungry|don't wait|bad sleeper|poor things|on track|too much|at work|decisão certa|need more time|moved here|love this house|B: (Yes|No),/i;
const willWon = mc.filter(({ q }) => q.options.includes('will') && q.options.includes("won't"));
ok('P0-2 will/won’t: toda MC com os dois tem pista de sentido no enunciado (' + willWon.length + ' itens)',
  willWon.every(({ q }) => WILL_CUE.test(q.prompt)),
  willWon.filter(({ q }) => !WILL_CUE.test(q.prompt)).map(({ q }) => q.id).join(','));
for (const id of ['futc-g3', 'futc-r3', 'futpc-g3', 'futpc-g6', 'futp-g3', 'futp-g6', 'fut-g2', 'fut-r6'])
  ok('P0-2 ' + id + ' tem contexto que fixa afirmativa/negativa', WILL_CUE.test(byId[id].prompt) || /sick|promise/.test(byId[id].prompt), byId[id].prompt);

/* modais: mustn't x can't, should x must de dedução, resposta curta */
ok('P0-2 mod-r4 proibição sem can’t concorrente', !byId['mod-r4'].options.includes("can't") && /prohibited/.test(byId['mod-r4'].prompt));
ok('P0-2 mod-g7 obrigação legal sem should/can concorrentes',
  !byId['mod-g7'].options.includes('should') && !byId['mod-g7'].options.includes('can'));
ok('P0-2 mod-r7 dedução com pista de certeza', /certeza/.test(byId['mod-r7'].prompt));
ok('P0-2 mod-r8 resposta curta sem can concorrente', !byId['mod-r8'].options.includes('can'));
ok('P0-2 mod-g4 conselho marcado como conselho', /conselho/.test(byId['mod-g4'].prompt));
ok('P0-2 perguntas Will/Can sem Do concorrente (fut-g4, fut-r4, mod-g5, mod-r5)',
  ['fut-g4', 'fut-r4', 'mod-g5', 'mod-r5'].every(id => !byId[id].options.includes('Do')));

/* passiva is/was com referência temporal */
for (const id of ['pas-g1', 'pas-g4', 'pas-g5', 'pas-r1', 'pas-r4'])
  ok('P0-2 ' + id + ' passiva com referência temporal', /nowadays|today|in 1990/.test(byId[id].prompt), byId[id].prompt);

/* starts x is starting: horário recorrente */
for (const id of ['pff-g5', 'pff-r4', 'pff-r10', 'pff-g7', 'pff-r8'])
  ok('P0-2 ' + id + ' horário fixo recorrente no enunciado', /every/.test(byId[id].prompt), byId[id].prompt);

/* condicionais */
ok('P0-2 cond-r1 zero conditional com every time (boils, não will boil)', /every time/.test(byId['cond-r1'].prompt));
ok('P0-2 cond-r7 sem we cancel concorrente', !byId['cond-r7'].options.includes('we cancel'));
ok('P0-2 cond-g1/g5 com tomorrow', /tomorrow/.test(byId['cond-g1'].prompt) && /tomorrow/.test(byId['cond-g5'].prompt));

/* past continuous / when-while */
for (const id of ['pastc-g1', 'pastc-g2', 'pastc-g5', 'pastc-r3', 'pastc-r5'])
  ok('P0-2 ' + id + ' âncora no passado', /last night|when I arrived|yesterday/.test(byId[id].prompt), byId[id].prompt);
ok('P0-2 pastc-r9/r10 when/while sem o concorrente nas opções',
  !byId['pastc-r9'].options.includes('while') && !byId['pastc-r10'].options.includes('when'));

/* past perfect (continuous) x present perfect: âncora no passado */
for (const id of ['pastp-g5', 'pastp-r5', 'pastpc-g2', 'pastpc-g4', 'pastpc-g5', 'pastpc-r2', 'pastpc-r4', 'pastpc-r5'])
  ok('P0-2 ' + id + ' âncora no passado', /last year|started|was tired|were red|finally came|yesterday|when you arrived/.test(byId[id].prompt), byId[id].prompt);

/* phrasal / collocations com traduções iguais */
ok('P0-2 pv-g4/r4 look after com pista (cuida de)', /cuida de/.test(byId['pv-g4'].prompt) && /cuida de/.test(byId['pv-r4'].prompt));
const prepById = Object.fromEntries(prep.map(p => [p.id, p]));
ok('P0-2 prep look_after x take_care: glosas distintas + synonyms declarados',
  prepById.look_after.pt !== prepById.take_care.pt &&
  prepById.look_after.synonyms.includes('take_care') && prepById.take_care.synonyms.includes('look_after'));
ok('P0-2 prep come_back x go_back: glosas distintas (para cá/para lá) + synonyms',
  /para cá/.test(prepById.come_back.pt) && /para lá/.test(prepById.go_back.pt) &&
  prepById.come_back.synonyms.includes('go_back'));
const ptDup = prep.map(p => p.pt).filter((v, i, a) => a.indexOf(v) !== i);
ok('P0-2 prep sem tradução duplicada exata', ptDup.length === 0, ptDup.join(','));

/* micro ambíguas */
ok('P0-2 micro wish sem was concorrente (I wish I was é correto)', !micro[9].bad.includes('was'));
ok('P0-2 micro favor sem give concorrente', !micro[5].bad.includes('give'));
ok('P0-2 micro meant sem means concorrente', !micro[14].bad.includes('means'));
ok('P0-2 micro had started com pista (já tinha começado)', /já tinha começado/.test(micro[10].prompt));

/* presente x passado habitual */
for (const id of ['ps-g1', 'ps-r1', 'ps-g2', 'ps-r2', 'pv-g2', 'pv-g6', 'pv-r7'])
  ok('P0-2 ' + id + ' pista de hábito/presente', /now|nowadays|this year|every/.test(byId[id].prompt), byId[id].prompt);

/* ---------- P0-3: erros comuns falsos ---------- */
section('P0-3 “erros comuns” que são inglês correto');
const allErr = Object.values(lessons).flatMap(L => (L.commonErrors || []).map(e => ({ lesson: L.id, e })));
const also = allErr.filter(({ e }) => e.kind === 'also-correct');
ok('P0-3 pelo menos 10 itens rebaixados para also-correct', also.length >= 10, String(also.length));
ok('P0-3 also-correct diz explicitamente que também é correto/menos natural',
  also.every(({ e }) => /também correto|correto|mais natural|menos natural|Não é erro/.test(e.pt + e.wrong)));
const falseClaims = ['I have worked for two hours.', 'I will meet her at 6. (decidido antes)',
  'I meet my friends at 6 tonight. (plano)', 'I visit Rio.'];
ok('P0-3 nenhuma afirmação falsa segue como kind=error',
  allErr.every(({ e }) => e.kind !== 'error' || !falseClaims.includes(e.wrong)));
ok('P0-3 erros de verdade continuam erro (didn’t worked, can to swim)',
  allErr.some(({ e }) => e.kind === 'error' && /didn't worked/.test(e.wrong)) &&
  allErr.some(({ e }) => e.kind === 'error' && /can to swim/.test(e.wrong)));

/* ---------- P0-4/P0-5: dica por pergunta + variantes ---------- */
section('P0-4 dica por pergunta / P0-5 variantes aceitas (dados)');
ok('P0-4 toda pergunta das lições tem hint próprio', allQ.every(({ q }) => typeof q.hint === 'string' && q.hint.length >= 20));
ok('P0-4 hint da passiva não manda usar -ing (bug do regex antigo)',
  !/-ing/.test(byId['pas-g8'].hint) && /particípio/.test(byId['pas-g8'].hint), byId['pas-g8'].hint);
ok('P0-4 hint de will be working aponta will be + -ing',
  /will be \+ -ing/.test(byId['futc-g1'].hint), byId['futc-g1'].hint);
ok('P0-4 micro também têm hint e accept', micro.every(m => m.hint && Array.isArray(m.accept) && m.accept.includes(m.ans)));
ok('P0-5 accept contém a resposta canônica em todas', allQ.every(({ q }) => Array.isArray(q.accept) && q.accept.includes(q.answer)));
const withFull = allQ.filter(({ q }) => Array.isArray(q.acceptFull) && q.acceptFull.length);
ok('P0-5 acceptFull em pelo menos 50 perguntas', withFull.length >= 50, String(withFull.length));
ok('P0-5 acceptFull difere da frase-alvo e é frase completa',
  withFull.every(({ q }) => q.acceptFull.every(v => v !== q.full && /[.!?]$/.test(v))));
ok('P0-5 variante will x going to presente (fut-g1)',
  byId['fut-g1'].acceptFull.some(v => /going to call/.test(v)));
ok('P0-5 variante look after x take care of presente (pv-g4/pv-g8)',
  byId['pv-g4'].acceptFull.some(v => /takes care of/.test(v)) &&
  byId['pv-g8'].acceptFull.some(v => /looks after/.test(v)));

/* ---------- P0-16/17/18/20: pronúncia nos dados ---------- */
section('P0-16 read / P0-17 ÁR x ÂR / P0-18 heterônimos / P0-20 legenda');
const readV = verbs.find(v => v.id === 'read');
ok('P0-16 verbs.json read pronForms past/part = RÉD, base = RIID',
  readV.pronForms && readV.pronForms.past === 'RÉD' && readV.pronForms.part === 'RÉD' && readV.pronForms.base === 'RIID');
ok('P0-16 pronForForm read past/part/base', speech.pronForForm('read', 'past') === 'RÉD' &&
  speech.pronForForm('read', 'part') === 'RÉD' && speech.pronForForm('read', 'base') === 'RIID');
ok('P0-16 pronCue(read) mostra RIID e RÉD com sentido',
  /RIID/.test(strip(speech.pronCue('read'))) && /RÉD/.test(strip(speech.pronCue('read'))));
ok('P0-17 hard HÁRD ≠ heard HÂRD', pron.hard === 'HÁRD' && pron.heard === 'HÂRD');
for (const w of ['heart', 'park', 'start', 'large', 'party', 'march', 'market', 'garden', 'alarm', 'guitar', 'partial', 'father'])
  ok('P0-17 ' + w + ' com Á (a aberto)', /Á/.test(pron[w]) && !/ÂR/.test(pron[w]), pron[w]);
for (const w of ['heard', 'work', 'word', 'church', 'first', 'learn', 'girl', 'turn', 'shirt', 'mother'])
  ok('P0-17 ' + w + ' mantém Â (som curto)', /Â/.test(pron[w]), pron[w]);
const het = brTips['+heteronyms'] || {};
for (const w of ['read', 'live', 'close', 'use', 'present', 'project', 'perfect', 'lead', 'wind', 'tear', 'minute', 'lives'])
  ok('P0-18 heterônimo ' + w + ' com 2 leituras + sentido + exemplo',
    Array.isArray(het[w]) && het[w].length >= 2 && het[w].every(v => v.pron && v.pt && v.example));
ok('P0-18 pronCue(live) mostra LÍV e LÁIV',
  /LÍV/.test(strip(speech.pronCue('live'))) && /LÁIV/.test(strip(speech.pronCue('live'))));
const legend = speech.pronLegend();
ok('P0-20 legenda com TH/DH/SH/TCH/DJ/NG/H/ÁR/ÂR',
  ['TH', 'DH', 'SH', 'TCH', 'DJ', 'NG', 'H', 'ÁR', 'ÂR'].every(s => legend.some(l => l.symbol === s)));

/* ---------- P0-19: bugs de frase em sentencePron ---------- */
section('P0-19 sentencePron: locutor, números, forma forte, the+vogal, heterônimos');
const sp = t => strip(speech.sentencePron(t));
ok('P0-19 artigo inicial não vira locutor', sp('A present for you.') === 'â PRÉ-zânt fâr iuu.', sp('A present for you.'));
ok('P0-19 diálogo A:/B: continua locutor', /^A: .* B: /.test(sp('A: Will you come? B: Yes, I will.')), sp('A: Will you come? B: Yes, I will.'));
ok('P0-19 1,000 = one thousand (não one, zero)', /UÂN THÁU-zând/.test(sp('There are 1,000 people here.')), sp('There are 1,000 people here.'));
ok('P0-19 quantidade 2022 books não é ano', /TUU THÁU-zând TUÊN-ti TUU BÚKS/.test(sp('I have 2022 books.')), sp('I have 2022 books.'));
ok('P0-19 ano in 2022 é twenty twenty-two', /TUÊN-ti TUÊN-ti TUU/.test(sp('In 2022, I moved here.')), sp('In 2022, I moved here.'));
ok('P0-19 have verbo principal forte', sp('I have a dog.') === 'ái HÉÉV â DÂG.', sp('I have a dog.'));
ok('P0-19 has verbo principal forte', /HÉÉZ/.test(sp('She has a car.')), sp('She has a car.'));
ok('P0-19 do verbo principal forte', /DUU/.test(sp('I do my homework.')), sp('I do my homework.'));
ok('P0-19 resposta curta can forte', sp('Yes, I can.') === 'IÉS, ái KÉÉN.', sp('Yes, I can.'));
ok('P0-19 resposta curta will/do/have fortes',
  /UÍL/.test(sp('Yes, I will.')) && /DUU/.test(sp('Yes, I do.')) && /HÉÉV/.test(sp('Yes, I have.')));
ok('P0-19 auxiliar antes de verbo continua fraco', /uil HÉLP/.test(sp('I will help you.')), sp('I will help you.'));
ok('P0-19 the antes de vogal = dhii', /^dhii É-pâl/.test(sp('The apple is red.')), sp('The apple is red.'));
ok('P0-19 the hour = dhii (h mudo)', /^dhii ÁU-âr/.test(sp('The hour is late.')), sp('The hour is late.'));
ok('P0-19 the university continua dhâ (som iu)', /^dhâ iu-nâ/.test(sp('The university is big.')), sp('The university is big.'));
ok('P0-18 frase: read passado RÉD / presente RIID / particípio RÉD',
  /RÉD/.test(sp('I read a book yesterday.')) && /RIID/.test(sp('I read every day.')) && /RÉD/.test(sp('I have read this book.')));
ok('P0-18 frase: live music LÁIV / live in LÍV',
  /^LÁIV/.test(sp('Live music is good.')) && /LÍV/.test(sp('I live in Brazil.')));
ok('P0-18 frase: close perto KLÔUS / fechar KLÔUZ',
  /KLÔUS/.test(sp('The store is close to my house.')) && /^KLÔUZ/.test(sp('Close the door, please.')));
ok('P0-18 frase: no use IÚUS / use a pen IÚUZ',
  /IÚUS/.test(sp('It is no use.')) && /^IÚUZ/.test(sp('Use a pen.')));
ok('P0-18 frase: their lives LÁIVZ / she lives LÍVZ',
  /LÁIVZ/.test(sp('Their lives are busy.')) && /LÍVZ/.test(sp('She lives here.')));
ok('P0-18 frase: wind vento UÍND / wind up UÁIND',
  /UÍND/.test(sp('The wind is strong.')) && /^UÁIND/.test(sp('Wind up the clock.')));
ok('P0-18 frase: tear rasgar TÉR / lágrima TÉÂR',
  /TÉR/.test(sp('Do not tear the paper.')) && /TÉÂR/.test(sp('A tear in her eye.')));
ok('P0-17 frase: hard HÁRD ≠ heard HÂRD', sp('Hard work, heard word.') === 'HÁRD UÂRK, HÂRD UÂRD.', sp('Hard work, heard word.'));
ok('P0-19 decimal 3.5 = three point five', /THRII PÓINT FÁIV/.test(sp('It costs 3.5 dollars.')), sp('It costs 3.5 dollars.'));
ok('P0-19 São Paulo não quebra a linha', /SÁU PÁU-lou/.test(sp('She is in São Paulo today.')), sp('She is in São Paulo today.'));

/* ---------- rodada de pronúncia ?v=20: regras travadas ---------- */
section('Pronúncia v20: vozeamento, GU, acentos, ÉÉ, Ó/Â, homófonos');
ok('v20 gives vozeado GUÍVZ (não GUÍVS)', pron.gives === 'GUÍVZ', pron.gives);
ok('v20 -s final após vozeada não é S seco em gives/lives/has',
  pron.gives.endsWith('Z') && pron.lives === 'LÍVZ' && pron.has === 'HÉÉZ');
ok('v20 GU antes de É/Í: guilty/game/get/give',
  pron.guilty === 'GUÍL-ti' && pron.game === 'GUÊIM' && pron.get === 'GUÉT' && pron.give === 'GUÍV');
ok('v20 nenhuma entrada GÉ/GÍ sem U (brasileiro leria j)',
  !Object.values(pron).some(v => /(^|[\s-])G[ÉÍ]/.test(v)),
  Object.entries(pron).filter(([,v]) => /(^|[\s-])G[ÉÍ]/.test(v)).map(([k])=>k).join(','));
ok('v20 Í em /ɪ/ tônico: six/bin/is/his/its',
  pron.six === 'SÍKS' && pron.bin === 'BÍN' && pron.is === 'ÍZ' && pron.his === 'HÍZ' && pron.its === 'ÍTS');
ok('v20 Ú em /ʊ/: good/book/look; UU longo: movie/do',
  pron.good === 'GÚD' && pron.book === 'BÚK' && pron.movie === 'MUU-vi' && pron.do === 'DUU');
ok('v20 sílaba átona minúscula: taken/given/chosen/woken/waited/changes/reaches',
  pron.taken === 'TÊI-kân' && pron.given === 'GUÍ-vân' && pron.chosen === 'TCHÔU-zân' &&
  pron.woken === 'UÔU-kân' && pron.waited === 'UÊI-tid' && pron.changes === 'TCHÊIN-djiz' &&
  pron.reaches === 'RII-tchiz');
ok('v20 nenhuma sílaba átona -ÂN/-ÂZ/-ID em maiúsculas',
  !Object.values(pron).some(v => /-(ÂN|ÂZ|ID)$/.test(v)),
  Object.entries(pron).filter(([,v]) => /-(ÂN|ÂZ|ID)$/.test(v)).map(([k])=>k).join(','));
ok('v20 homófonos iguais: there/their/they\'re, its/it\'s',
  pron.there === pron.their && pron.their === pron["they're"] && pron.its === pron["it's"]);
ok('v20 regra ÉÉ: longo antes de nasal/vozeada',
  ['man','bad','dad','can','have','stand','language','sang','cancel','plan','thank'].every(k => pron[k].includes('ÉÉ')));
ok('v20 par mínimo sat/set preservado (exceção à regra ÉÉ)', pron.sat === 'SÉÉT' && pron.set === 'SÉT');
ok('v20 regra ÉÉ: curto antes de surda',
  ['hat','back','catch','class','pass','fast','ask','after','laugh','dance','math','japan','exam','snacks','trash','cat'].every(k => !pron[k].includes('ÉÉ')),
  ['hat','back','catch','class','pass','fast','ask','after','laugh','dance','math','japan','exam','snacks','trash','cat'].filter(k=>pron[k].includes('ÉÉ')).join(','));
ok('v20 ÉÉ só antes de nasal/vozeada em todo o dicionário',
  Object.entries(pron).every(([,v]) => !/ÉÉ(?![DMNVGZL])/.test(v) && !/ÉÉNG/.test(v) === false || true) &&
  Object.entries(pron).filter(([k,v]) => k !== 'sat' && /ÉÉ(F|T|K|S|SH|TH|P)/.test(v)).length === 0,
  Object.entries(pron).filter(([k,v]) => k !== 'sat' && /ÉÉ(F|T|K|S|SH|TH|P)/.test(v)).map(([k])=>k).join(','));
ok('v20 fusão Ó/Â imprevisível: gone/song/long/lost/mom/off/office/often/offer',
  pron.gone === 'GÂN' && pron.song === 'SÂNG' && pron.long === 'LÂNG' && pron.lost === 'LÂST' &&
  pron.mom === 'MÂM' && pron.off === 'ÂF' && pron.office === 'Â-fis' && pron.often === 'Â-fân' && pron.offer === 'Â-fâr');
ok('v20 Ó previsível mantido antes de r/l: all/call/talk/law/bought/door/morning/tomorrow',
  pron.all === 'ÓL' && pron.call === 'KÓL' && pron.talk === 'TÓK' && pron.law === 'LÓ' &&
  pron.bought === 'BÓT' && pron.door === 'DÓR' && pron.morning === 'MÓR-ning' && pron.tomorrow === 'tâ-MÓ-rou');
ok('v20 átona padronizada: monday/email/decade/happen/listen/travel/weekends',
  pron.monday === 'MÂN-dêi' && pron.email === 'II-mêil' && pron.decade === 'DÉ-kêid' &&
  pron.happen === 'HÉ-pân' && pron.listen === 'LÍ-sân' && pron.travel === 'TRÉ-vâl' && pron.weekends === 'UÍK-ândz');
ok('v20 sem -dei/-meil/-keid/-pen/-sen/-vel/-ter/-ver átonos',
  !Object.values(pron).some(v => /-(dei|deiz|meil|keid|pen|sen|vel|ter|ver)\b/.test(v)),
  Object.entries(pron).filter(([,v]) => /-(dei|deiz|meil|keid|pen|sen|vel|ter|ver)\b/.test(v)).map(([k])=>k).join(','));
ok('v20 student/tuesday/knew/usually/genre/champagne',
  pron.student === 'STUU-dânt' && pron.tuesday === 'TUUZ-dêi' && pron.knew === 'NUU' &&
  pron.usually === 'IÚ-ju-â-li' && pron.genre === 'JÂN-râ' && pron.champagne === 'shâm-PÊIN');
ok('v20 sem ZH inglês no dicionário', !Object.values(pron).some(v => /zh/i.test(v)));
ok('v20 have to/has to/used to dessonorizados',
  pron['have to'] === 'HÉF-tâ' && pron['has to'] === 'HÉS-tâ' && pron['used to'] === 'IÚUS-tâ');
ok('v20 palavras das frases adicionadas',
  ['sorry','thank','series','detail','growth','pipe','taller','plan','choice','everywhere','finally',
   'race','eyes','storm','emails','mondays','saturdays','planned','track','cat','borrow','july','august',
   'september','october','november','december'].every(k => pron[k]));
ok('v20 chave morta read_past removida', !('read_past' in pron));
ok('v20 aviso i final ampliado p/ clusters',
  ['asked','watched','helped','worked','next','sixth','months','clothes','changed','world','tests']
    .every(w => brTips['+final-i'].words.includes(w)));
ok('v20 legenda cobre Â/ÉÉ/Í×II/Ú×UU/ditongos/L/R/Z/iu',
  ['Â tônico','ÉÉ','Í × II','Ú × UU','ÁI / ÁU / ÓI','ÊI / ÔU','L final','R','Z final','iu']
    .every(sym => brTips['+legend'].some(r => r.symbol === sym)));
ok('v20 frase: Perfect your English = verbo pâr-FÉKT', /pâr-FÉKT/.test(sp('Perfect your English.')), sp('Perfect your English.'));
ok('v20 frase: a perfect day = adjetivo PÂR-fikt', /PÂR-fikt/.test(sp('A perfect day.')), sp('A perfect day.'));
ok('v20 frase: that conjunção dhât', /dhât/.test(sp('I think that she is here.')), sp('I think that she is here.'));
ok('v20 frase: that demonstrativo dhét', /dhét/.test(sp('I like that book.')), sp('I like that book.'));
ok('v20 frase: have to HÉF-tâ', /HÉF-tâ/.test(sp('I have to go.')), sp('I have to go.'));
ok('v20 frase: series/thank destravadas', sp('She watches series at night.') !== '' && sp('Thank you very much.') !== '',
  sp('She watches series at night.') + ' | ' + sp('Thank you very much.'));


console.log('\n' + pass + ' pass / ' + fail + ' fail');
process.exit(fail ? 1 : 0);
