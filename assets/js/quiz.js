import {$,esc,safeHtml,shuffle,normalize,announce,toast,icon,openDialog,closeDialog,progressBar} from './utils.js?v=25';
import {D,loadLesson,loadAllLessons} from './data.js?v=25';
import {S,save,today,awardXp,recordSrs,finishAttempt,progressSummary,pruneSrs,srsQueueToday} from './store.js?v=25';
import {speaker,pronCue,sentencePron,pronLegendHtml,speak,canRecognize,recognizeOnce} from './speech.js?v=25';
import {checkProduction,spokenMatch,reportText,buildValidSrsIds,canonicalSrsId,parseExampleSrsId,sentenceTokens} from './study.js?v=25';
import {extraItemById,extraValidIds} from './extras.js?v=25';
let quiz=[],idx=0,score=0,xpEarned=0,mode='',formId=null,review=false,opts=[],onDone=null,lastFocus=null,skill=0,bank=[],built=[],listenShown=false,forcedFormat=null,recognition=null,dragBuilt=null,suppressBuildClick=false,sessionId=null,finished=false;
const diffs=()=>S.level==='basic'?['basic']:S.level==='intermediate'?['basic','intermediate']:['basic','intermediate','advanced'];
const fromItem=(q,label)=>({id:q.id,kind:q.kind||'mc',prompt:q.prompt,answer:q.answer,options:q.options||[],
 accept:q.accept||[q.answer],acceptFull:q.acceptFull||[],hint:q.hint||'',full:q.full||q.answer,
 pt:q.pt||'',explanation:q.explanation||'',label,tries:0});
const microItem=m=>{const translation=/=/.test(m.full||'');
 const item=fromItem({id:'micro-'+m.prompt,kind:'mc',prompt:m.prompt,options:[m.ans,...(m.bad||[])],
 answer:m.ans,accept:m.accept||[m.ans],acceptFull:m.acceptFull||[],hint:m.hint||'',full:m.full,pt:m.pt,
 explanation:m.note},'Treino rápido');
 if(translation)item.formats=['mc','typed'];
 return item};
const exampleItem=(lesson,e,i)=>fromItem({id:lesson.id+'-ex'+i,prompt:'',answer:e.en,full:e.en,pt:e.pt,
 acceptFull:e.acceptFull||[],hint:e.hint||'',explanation:''},lesson.namePt);
const RANK={basic:0,intermediate:1,advanced:2};
export async function lessonQuiz(id,scope='review'){const l=await loadLesson(id);
 const byDiff=d=>[...l.reviewQuiz,...(l.guidedPractice||[])].filter(q=>q.difficulty===d);
 const seenQ=new Set(S.seenQuestions||[]);
 const fresh=qs=>shuffle(qs).sort((a,b)=>(seenQ.has(a.id)?1:0)-(seenQ.has(b.id)?1:0));
 if(scope==='guided'){const pool=fresh(byDiff(S.level==='advanced'?'advanced':S.level));
  const fallback=fresh([...l.reviewQuiz,...(l.guidedPractice||[])].filter(q=>RANK[q.difficulty]<=RANK[S.level]));
  return (pool.length?pool:fallback).slice(0,4).map(q=>fromItem(q,l.namePt))}
 /* Dificuldade governa o conjunto: básico nunca recebe advanced;
    avançado sempre recebe advanced. Rodízio: pergunta não vista primeiro. */
 const quotas=S.level==='basic'?[['basic',6],['intermediate',6]]
  :S.level==='intermediate'?[['intermediate',4],['basic',2],['advanced',0]]
  :[['advanced',3],['intermediate',2],['basic',1]];
 const chosen=[],used=new Set();
 const take=(d,n)=>{for(const q of fresh(byDiff(d))){
   if(chosen.length>=6||n<=0)break;
   if(!used.has(q.id)){used.add(q.id);chosen.push(q);n--}}};
 for(const [d,n] of quotas)take(d,n);
 if(chosen.length<6)for(const d of ['basic','intermediate','advanced'])
  if(S.level!=='basic'||d!=='advanced')take(d,6-chosen.length);
 const ordered=chosen.sort((a,b)=>RANK[a.difficulty]-RANK[b.difficulty]);
 S.seenQuestions=[...(S.seenQuestions||[]),...ordered.map(q=>q.id)].slice(-300);save();
 return ordered.slice(0,6).map(q=>fromItem(q,l.namePt))}
export async function keepQuiz(){await loadAllLessons();const pool=[];
 const allowed=S.level==='basic'?['present-simple','present-continuous','past-simple','going-to']
  :S.level==='intermediate'?['present-simple','present-continuous','present-perfect','past-simple','past-continuous','future-simple','going-to','modals']:null;
 for(const l of Object.values(D.lessons)){if(allowed&&!allowed.includes(l.id))continue;
  for(const q of l.reviewQuiz)if(diffs().includes(q.difficulty))pool.push(fromItem(q,'Treino rápido • '+l.namePt))}
 if(S.level!=='basic')for(const m of D.micro)pool.push(microItem(m));
 return shuffle(pool).slice(0,6)}

/* ---------- dica: primeiro a dica específica da pergunta ---------- */
function editDistance(a,b){const dp=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);
 for(let j=0;j<=b.length;j++)dp[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
  dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
 return dp[a.length][b.length]}
/* "Chegou perto" só para grafia quase certa digitada — lixo (asdf123!!!)
   e alternativa errada de múltipla escolha não recebem esse elogio. */
export function isNearMiss(attempted,answer){
 const a=normalize(attempted),b=normalize(answer);
 if(!/^[a-z][a-z' -]*$/.test(a)||a.length<3||!b||a===b)return false;
 const d=editDistance(a,b);
 return a[0]===b[0]&&d<=(b.length<=5?1:2)&&d<b.length/2;
}
export function hintFor(q,attempted){
 if((q.format==='write'||q.format==='speak')&&attempted){
  const prod=checkWritten(attempted,q);
  if(prod.hint)return prod.hint+(q.hint?' '+q.hint:'')}
 if(q.hint)return q.hint;
 if(q.format==='speak')return 'Ouça a frase certa em Devagar depois da segunda tentativa; agora repita devagar, palavra por palavra.'+(q.pt?' A frase significa: '+q.pt:'');
 if(q.format==='listen')return 'Ouça de novo em Devagar e compare palavra por palavra.'+(q.pt?' A frase significa: '+q.pt:'');
 if(q.format==='build'){const w=String(q.full).replace(/[.,!?]/g,'').split(/\s+/);
  return 'Monte na ordem do inglês: sujeito + verbo + resto. A primeira palavra é “'+w[0]+'”.'}
 if(q.format==='typed'&&isNearMiss(attempted,q.answer))
  return 'Você chegou perto: confira a grafia da palavra.';
 return q.pt?'Pense no sentido da frase: '+q.pt
  :'Olhe a pista de tempo e de sentido da frase: só uma forma combina com as duas.'}

/* ---------- produção escrita/oral: variantes sem inverter sentido ---------- */
/* Contrações ambíguas geram variantes; we're é sempre we are (nunca were),
   he's/it's podem ser is ou has, I'd pode ser would ou had. */
const AMBIGUOUS=[
 [/\bwe're\b/gi,['we are']],[/\bwere\b/gi,['were']],
 [/\b(he|she|it)'s\b/gi,m=>[m[1]+' is',m[1]+' has']],
 [/\b(he|she|it)s\b/gi,m=>[m[1]+' is',m[1]+' has']],
 [/\b(i|you|he|she|we|they)'d\b/gi,m=>[m[1]+' would',m[1]+' had']],
 [/\bthere's\b/gi,['there is','there has']],
 [/\bwhat's\b/gi,['what is','what has']],
 [/\bwho's\b/gi,['who is','who has']],
];
export function expandVariants(text){
 let variants=[String(text||'').replace(/[’‘]/g,"'")];
 for(const[re,make]of AMBIGUOUS){
  const next=[];
  for(const v of variants){
   const m=re.exec(v);re.lastIndex=0;
   if(!m){next.push(v);continue}
   const opts=typeof make==='function'?make(m):make;
   for(const o of opts)next.push(v.slice(0,m.index)+o+v.slice(m.index+m[0].length));
  }
  variants=[...new Set(next)].slice(0,16);
 }
 return variants;
}
const NEGATION=new Set(['not','never','no','nobody','nothing','nowhere','neither','nor','cannot',"n't"]);
export function isNegated(text){
 return expandVariants(text).some(v=>sentenceTokens(v).some(t=>NEGATION.has(t)||t.endsWith('nt')&&
  ['dont','doesnt','didnt','cant','wont','havent','hasnt','hadnt','isnt','arent','wasnt','werent',
   'wouldnt','couldnt','shouldnt','mustnt'].includes(t)));
}
const targetsOf=q=>[q.full,...(q.acceptFull||[])].filter(Boolean);
export function checkWritten(attempt,q){
 const targets=targetsOf(q);
 if(!String(attempt||'').trim())
  return{correct:false,kind:'empty',hint:'Escreva a frase inteira em inglês.'};
 /* Negação invertida nunca aprova, mesmo se o resto estiver igual. */
 if(targets.length&&targets.every(t=>isNegated(t)!==isNegated(attempt)))
  return{correct:false,kind:'negation',
   hint:'Sua frase inverteu a negação. Compare com o comando em português: a frase é '+(isNegated(targets[0])?'negativa':'afirmativa')+'.'};
 const expandedTargets=targets.flatMap(expandVariants);
 let best=null;
 for(const variant of expandVariants(attempt)){
  const r=checkProduction(variant,expandedTargets[0],expandedTargets.slice(1));
  if(r.correct)return r;
  if(!best)best=r;
 }
 return best||{correct:false,kind:'structure',hint:'Compare palavra por palavra com o comando em português.'};
}
const CRITICAL=new Set([...NEGATION,'am','is','are','was','were','be','been','have','has','had',
 'do','does','did','will','would','can','could','should','must','may','might',
 'yesterday','today','tomorrow','tonight','before','after','more','less','always','already','yet']);
function tokenDiff(a,b){const bag={};b.forEach(w=>bag[w]=(bag[w]||0)+1);
 const extra=[];a.forEach(w=>{if(bag[w]>0)bag[w]--;else extra.push(w)});
 const missing=Object.entries(bag).flatMap(([w,n])=>Array(n).fill(w));
 return{extra,missing}}
export function spokenAnswerMatch(transcript,q){
 const targets=targetsOf(q);
 if(!String(transcript||'').trim()||!targets.length)return{score:0,correct:false,near:false};
 if(targets.every(t=>isNegated(t)!==isNegated(transcript)))
  return{score:0.49,correct:false,near:true,kind:'negation'};
 let best={score:0,correct:false,near:false};
 for(const attempt of expandVariants(transcript))
  for(const target of targets.flatMap(expandVariants)){
   const r=spokenMatch(attempt,target);
   /* Troca de palavra crítica (modal, auxiliar, tempo) não é "quase":
      o limiar fuzzy não pode aprovar sentido trocado. */
   const{extra,missing}=tokenDiff(sentenceTokens(attempt),sentenceTokens(target));
   const critical=[...extra,...missing].some(w=>CRITICAL.has(w));
   const guarded=critical&&!r.correct?r:{...r,correct:r.correct&&!critical,
    score:critical?Math.min(r.score,0.79):r.score};
   if(guarded.score>best.score)best=guarded;
  }
 return best;
}

/* ---------- Verbos de hoje: forma coerente com sujeito/tempo ---------- */
/* Nunca apagar o verbo do exemplo e cobrar outra forma (I ___ a dog -> has
   punia a certa). A pergunta nomeia a forma pedida; be incluso; o id carrega
   a aba (go-past) para o SRS voltar na forma praticada. Só escolha/digitar:
   montar/ouvir/escrever usariam a frase de exemplo, que é outra tarefa. */
const TAB_LABEL={pres:'Presente',past:'Passado',part:'Particípio',prep:'Combinações'};
export function verbQuestion(v,tab,kind='mc'){
 if(tab==='prep'){
  const synIds=v.synonyms||[];
  const synBases=synIds.map(id=>D.prep.find(p=>p.id===id)?.base).filter(Boolean);
  const blanked=String(v.exEn||'').replace(new RegExp('\\b'+v.base.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i'),'___');
  const sentence=blanked.includes('___')?blanked:'I ___ .';
  const prompt='Complete com a combinação que significa “'+v.pt+'”: '+sentence;
  const distractors=shuffle(D.prep.filter(p=>p.id!==v.id&&!synIds.includes(p.id)
   &&!synBases.includes(p.base))).slice(0,3).map(p=>p.base);
  return{id:v.id,kind,prompt,answer:v.base,
   options:kind==='mc'?shuffle([v.base,...distractors]):[],
   accept:[v.base,...synBases],acceptFull:[],formats:['mc','typed'],
   hint:'Pense no sentido: “'+v.pt+'”. A combinação inteira entra no espaço.',
   full:v.exEn,pt:v.exPt,explanation:v.base+' = '+v.pt,label:TAB_LABEL.prep,tries:0};
 }
 const answer=tab==='pres'?v.third:tab==='past'?v.past:v.part;
 const alt=(D.alt[v.id]||{})[tab==='past'?'past':tab==='part'?'part':'']||[];
 const accept=[...new Set([answer,...alt,...(v.base==='be'&&tab==='past'?['were']:[])])];
 const forms=[...new Set([v.base,v.third,v.past,v.part,v.ing].filter(Boolean))];
 const distractors=forms.filter(f=>!accept.includes(f));
 const frame=tab==='pres'?'Presente com he/she/it: “'+v.base+'” ('+v.pt+') → ___'
  :tab==='past'?'Passado: “'+v.base+'” ('+v.pt+') → ___'
  :'Particípio (have/has + ___): “'+v.base+'” ('+v.pt+') → ___';
 const hint=v.base==='be'?(tab==='pres'?'be com he/she/it é is.'
   :tab==='past'?'be no passado é was (I/he/she/it) ou were (you/we/they).'
   :'Depois de have/has, be vira been.')
  :tab==='pres'?'Com he/she/it no presente, confira o final da forma: -s, -es ou -ies.'
  :v.irr?'É irregular: a forma '+(tab==='past'?'do passado':'do particípio')+' de “'+v.base+'” precisa ser decorada.'
  :'É regular: a forma '+(tab==='past'?'do passado':'do particípio')+' termina em -ed; confira a grafia.';
 return{id:v.id+'-'+tab,kind,
  prompt:kind==='typed'?frame.replace('→ ___','— digite a forma.'):frame,
  answer,options:kind==='mc'?shuffle([answer,...shuffle(distractors).slice(0,3)]):[],
  accept,acceptFull:[],formats:['mc','typed'],hint,full:v.exEn,pt:v.exPt,
  explanation:v.base+' → '+answer+' ('+v.pt+')'+(v.pronNote?' '+v.pronNote:''),
  label:TAB_LABEL[tab],tries:0};
}
export function verbQuestions(verbs,tab){
 const mc=shuffle(verbs.map(v=>verbQuestion(v,tab,'mc')));
 const typed=shuffle(verbs.map(v=>verbQuestion(v,tab,'typed')));
 return [...mc,...typed].slice(0,6);
}
/* Ids válidos completos para o prune, incluindo verbo+aba (go-past). */
export function validSrsIds(){
 const valid=buildValidSrsIds({lessons:Object.values(D.lessons),verbs:D.verbs,prep:D.prep,micro:D.micro});
 for(const v of D.verbs)for(const tab of['pres','past','part'])valid.add(v.id+'-'+tab);
 for(const id of extraValidIds())valid.add(id);
 return valid;
}
export async function productionQuiz(id){
 const l=await loadLesson(id);const seen=new Set(),pool=[];
 const add=q=>{const item=fromItem(q,l.namePt);
  if(producible(item)&&!seen.has(item.full)){seen.add(item.full);pool.push(item)}};
 [...l.reviewQuiz,...l.guidedPractice].filter(q=>diffs().includes(q.difficulty)).forEach(add);
 (l.examples||[]).forEach((e,i)=>{const item=exampleItem(l,e,i);
  if(producible(item)&&!seen.has(item.full)){seen.add(item.full);pool.push(item)}});
 if(pool.length<5)[...l.reviewQuiz,...l.guidedPractice].forEach(add);
 return shuffle(pool).slice(0,5)}
/* Fila do dia: lote de hoje (teto) + restante nos próximos dias. Órfãos são
   podados com o conjunto completo antes de montar a fila; exemplos de
   produção (present-simple-ex0) e verbo+aba resolvem de verdade. */
export async function missedQuiz(scope='due'){await loadAllLessons();pruneSrs(validSrsIds());
 const byId={};
 for(const l of Object.values(D.lessons)){
  for(const q of [...l.guidedPractice,...l.reviewQuiz])byId[q.id]=fromItem(q,l.namePt);
  (l.examples||[]).forEach((e,i)=>{byId[l.id+'-ex'+i]=exampleItem(l,e,i)});
 }
 for(const m of D.micro)byId['micro-'+m.prompt]=microItem(m);
 const resolve=id=>{
  const key=canonicalSrsId(id);
  if(byId[key])return byId[key];
  const extra=extraItemById(key);if(extra)return extra;
  const ex=parseExampleSrsId(key);
  if(ex&&D.lessons[ex.lessonId]?.examples?.[ex.index])
   return exampleItem(D.lessons[ex.lessonId],D.lessons[ex.lessonId].examples[ex.index],ex.index);
  const vm=/^(.+)-(pres|past|part)$/.exec(key);
  if(vm){const v=D.verbs.find(x=>x.id===vm[1]);if(v)return verbQuestion(v,vm[2],'mc')}
  const v=D.verbs.find(x=>x.id===key);
  if(v)return verbQuestion(v,'past','mc'); /* id antigo sem aba: passado */
  const p=D.prep.find(x=>x.id===key);
  if(p)return verbQuestion(p,'prep','mc');
  return null};
 const ids=scope==='future'
  ?Object.entries(S.srs).filter(([,v])=>v.due>today).sort((a,b)=>a[1].due<b[1].due?-1:1).map(([id])=>id).slice(0,10)
  :srsQueueToday().batch;
 const qs=[],used=new Set();
 for(const id of ids){const q=resolve(id);
  if(q&&!used.has(canonicalSrsId(q.id))){used.add(canonicalSrsId(q.id));qs.push(q)}}
 return qs}
export function startQuiz(qs,{mode:m,form=null,reviewMode=false,done=null,format=null}={}){
 if(!qs.length){toast('Nada para praticar aqui ainda');return}
 quiz=qs;idx=0;score=0;xpEarned=0;mode=m;formId=form;review=reviewMode;onDone=done;
 forcedFormat=format;finished=false;
 sessionId='s'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
 skill=Math.max(startSkill(S.level),Math.min(S.skill||0,skillCap()));
 lastFocus=openDialog($('quiz'),$('quiz'));
 show()}
const cleanFull=q=>String(q.full||'').replace(/\s+/g,' ').trim();
const buildable=q=>{const f=cleanFull(q);const w=f.replace(/[.,!?;:"]/g,'').split(/\s+/);
 return w.length>=3&&w.length<=9&&!/[A-Z]:|\//.test(f)};
const producible=q=>buildable(q)&&!!String(q.pt||'').trim()&&!/\(|\//.test(cleanFull(q));
export const startSkill=level=>level==='advanced'?2:level==='intermediate'?1:0;
export const skillCap=(level=S.level)=>level==='basic'?2:level==='intermediate'?4:5;
/* Escada: 0 escolha, 1 digitar, 2 montar, 3 ouvir, 4 escrever, 5 falar. */
export const nextSkill=(sk,correct,firstTry)=>correct&&firstTry?Math.min(5,sk+1):!correct?Math.max(0,sk-1):sk;
export function pickFormatFor(sk,q,canSpeak=false){
 if(q.formats)return q.kind==='typed'||sk>=1?'typed':'mc';
 if(sk>=5&&canSpeak&&producible(q))return'speak';
 if(sk>=4&&producible(q))return'write';
 if(sk>=3&&buildable(q))return'listen';
 if(sk===2&&buildable(q))return'build';
 if(sk>=1)return'typed';
 return q.options?.length?'mc':'typed';
}
function pickFormat(q){
 if(q.formats)return pickFormatFor(skill,q,false);
 if(forcedFormat==='speak'&&!canRecognize())return'write';
 if(forcedFormat)return forcedFormat;
 return pickFormatFor(skill,q,canRecognize())}
function show(){const q=quiz[idx];
 const bar=$('qProgress');if(bar){bar.max=100;bar.value=Math.round(idx/quiz.length*100)}
 $('qcount').textContent=(idx+1)+' de '+quiz.length;
 q.format=pickFormat(q);built=[];listenShown=false;
 let h=`<span class="tag">${esc(q.label||'Prática')}</span>${idx===0?pronLegendHtml():''}`;
 if(q.format==='write'){
  h+=`<p class="q-prompt">Escreva em inglês:</p><p class="q-prompt">${esc(q.pt)}</p>
  <label for="typed">Sua frase em inglês</label><input id="typed" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Digite a frase inteira">
  <div class="actions"><button class="btn-primary" data-action="submit-typed">Verificar</button></div>`;
 }else if(q.format==='speak'){
  h+=`<p class="q-prompt">Fale em inglês:</p><p class="q-prompt">${esc(q.pt)}</p>
  <p class="muted">O reconhecimento de voz é do seu navegador; alguns navegadores processam a voz no serviço deles. O Verb Lab não grava nem guarda sua voz.</p>
  <p id="speakStatus"></p>
  <div class="actions"><button class="btn-primary" data-action="speak-answer" id="speakBtn">${icon('mic')} Falar</button>
  <button class="btn-soft" data-action="speak-write">Não posso falar: escrever</button></div>
  <div id="speakWrite" hidden><label for="typed">Sua frase em inglês</label>
  <input id="typed" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Digite a frase inteira">
  <div class="actions"><button class="btn-primary" data-action="submit-typed">Verificar</button></div></div>`;
 }else if(q.format==='listen'){
  h+=`<p class="q-prompt">Ouça e digite a frase em inglês.</p>
  <div class="actions">${speaker(cleanFull(q))}</div>
  <p id="listenText" class="q-prompt" lang="en" hidden>${esc(cleanFull(q))}</p>
  <label for="typed">Frase que você ouviu</label><input id="typed" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Digite a frase inteira">
  <div class="actions"><button class="btn-primary" data-action="submit-typed">Verificar</button>
  <button class="btn-soft" data-action="listen-show">Não posso ouvir: mostrar a frase</button></div>`;
 }else if(q.format==='build'){
  const words=cleanFull(q).replace(/[.,!?;:"]/g,'').split(/\s+/);
  bank=shuffle(words.map((w,i)=>({w,i})));
  if(words.length>2&&bank.every((b,i)=>b.w===words[i]))bank.reverse();
  h+=`<p class="q-prompt">Monte a frase em inglês.</p>${q.pt?`<p class="muted">${esc(q.pt)}</p>`:''}
  <p class="muted">Toque nas palavras na ordem certa. Para corrigir, arraste uma palavra já colocada ou toque nela para tirar.</p>
  <div class="word-built" id="wordBuilt" aria-label="Frase montada"></div>
  <div class="word-bank" id="wordBank">${bank.map((b,i)=>`<button class="chip" data-action="build-word" data-i="${i}" lang="en">${esc(b.w)}</button>`).join('')}</div>
  <div class="actions"><button class="btn-soft" data-action="build-undo">Desfazer</button>
  <button class="btn-primary" data-action="submit-build">Verificar</button></div>`;
 }else if(q.format==='typed'){
  h+=`<p class="q-prompt" lang="en">${esc(q.prompt)}</p>
  <label for="typed">Sua resposta</label><input id="typed" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Digite aqui">
  <div class="actions"><button class="btn-primary" data-action="submit-typed">Verificar</button></div>`;
 }else{opts=shuffle([...new Set(q.options)]).slice(0,4);
  if(!opts.includes(q.answer))opts[0]=q.answer;
  h+=`<p class="q-prompt" lang="en">${esc(q.prompt)}</p>`;
  h+='<div class="q-opts" role="group" aria-label="Escolha uma resposta">'+opts.map((o,i)=>
   `<button class="q-opt" data-action="answer" data-i="${i}"><span lang="en">${esc(o)}</span>${o.trim().split(/\s+/).length<=2?pronCue(o):''}${icon('arrowRight')}</button>`).join('')+'</div>'}
 $('quizBody').innerHTML=h;
 announce('Pergunta '+(idx+1)+' de '+quiz.length+'. '+(q.format==='listen'?'Ouça e digite a frase.':q.format==='build'?'Monte a frase. '+q.pt:q.format==='write'?'Escreva em inglês: '+q.pt:q.format==='speak'?'Fale em inglês: '+q.pt:q.prompt));
 if(q.format==='listen')speak(cleanFull(q),null,1);
 ($('speakBtn')||($('typed')&&!$('typed').closest('[hidden]')?$('typed'):null)||document.querySelector('.q-opt,.word-bank .chip'))?.focus()}
/* Montar a frase: tocar adiciona; arrastar reordena; setas movem; o foco
   nunca cai no body quando um botão é desabilitado/removido. */
export const moveItem=(arr,from,to)=>{const a=[...arr];if(from<0||to<0||from>=a.length||to>=a.length)return a;
 const[x]=a.splice(from,1);a.splice(to,0,x);return a};
function renderBuilt(focusPos=null){const box=$('wordBuilt');if(!box)return;
 box.innerHTML=built.map((x,pos)=>`<button type="button" class="chip chip-built" data-action="build-remove" data-pos="${pos}" lang="en"
  aria-label="Palavra ${esc(x.w)}, posição ${pos+1} de ${built.length}. Toque para tirar, arraste para mudar de lugar, setas do teclado movem.">${esc(x.w)}</button>`).join('');
 box.querySelectorAll('.chip-built').forEach(el=>el.addEventListener('pointerdown',onBuiltPointerDown));
 if(focusPos!==null&&focusPos>=0)box.querySelector(`[data-pos="${focusPos}"]`)?.focus()}
function syncBank(){bank.forEach((b,i)=>{const el=document.querySelector(`[data-action="build-word"][data-i="${i}"]`);
 if(el){if(b.used)el.setAttribute('disabled','');else el.removeAttribute('disabled')}})}
const builtText=()=>built.map(b=>b.w).join(' ');
function focusBankOrSubmit(){const next=document.querySelector('.word-bank .chip:not([disabled])')
  ||document.querySelector('[data-action="submit-build"]');next?.focus()}
export function buildWord(i){const b=bank[i];if(!b||b.used)return;b.used=true;built.push(b);syncBank();renderBuilt();
 announce('Frase montada: '+builtText());focusBankOrSubmit()}
export function buildUndo(){const b=built.pop();if(!b)return;b.used=false;syncBank();renderBuilt();
 announce(built.length?'Frase montada: '+builtText():'Frase montada vazia.');
 document.querySelector(`[data-action="build-word"][data-i="${bank.indexOf(b)}"]`)?.focus()}
export function buildRemove(pos){if(suppressBuildClick){suppressBuildClick=false;return}
 const b=built[pos];if(!b)return;built.splice(pos,1);b.used=false;syncBank();
 if(built.length)renderBuilt(Math.min(pos,built.length-1));else{renderBuilt();focusBankOrSubmit()}
 announce('Tirei '+b.w+'. '+(built.length?'Frase montada: '+builtText():'Frase montada vazia.'))}
export function buildMove(pos,dir){const to=pos+dir;if(to<0||to>=built.length)return;
 built=moveItem(built,pos,to);renderBuilt(to);
 announce(built[pos].w+' agora é a palavra '+(to+1)+' de '+built.length+'. Frase montada: '+builtText())}
export function buildKey(e){const pos=parseInt(e.target?.dataset?.pos,10);if(Number.isNaN(pos))return false;
 if(e.key==='ArrowLeft'){e.preventDefault();buildMove(pos,-1);return true}
 if(e.key==='ArrowRight'){e.preventDefault();buildMove(pos,1);return true}
 if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();buildRemove(pos);return true}
 return false}
function onBuiltPointerDown(e){if(e.button!==undefined&&e.button!==0)return;
 const el=e.currentTarget,pos=parseInt(el.dataset.pos,10);
 dragBuilt={pos,x:e.clientX,y:e.clientY,to:pos,active:false,el};
 try{el.setPointerCapture(e.pointerId)}catch{}
 el.addEventListener('pointermove',onBuiltPointerMove);
 el.addEventListener('pointerup',onBuiltPointerUp,{once:true});
 el.addEventListener('pointercancel',onBuiltPointerCancel,{once:true})}
function onBuiltPointerMove(e){if(!dragBuilt)return;
 if(!dragBuilt.active&&Math.hypot(e.clientX-dragBuilt.x,e.clientY-dragBuilt.y)<10)return;
 dragBuilt.active=true;dragBuilt.el.classList.add('dragging');
 let best=dragBuilt.pos,bestDist=Infinity;
 document.querySelectorAll('#wordBuilt .chip-built').forEach(el=>{
  const r=el.getBoundingClientRect(),d=Math.hypot(e.clientX-(r.left+r.width/2),e.clientY-(r.top+r.height/2));
  if(d<bestDist){bestDist=d;best=parseInt(el.dataset.pos,10)}});
 dragBuilt.to=best;
 document.querySelectorAll('#wordBuilt .chip-built').forEach(el=>
  el.classList.toggle('drop-target',parseInt(el.dataset.pos,10)===best&&best!==dragBuilt.pos))}
function endBuiltDrag(commit){if(!dragBuilt)return;const{pos,to,active,el}=dragBuilt;dragBuilt=null;
 el.classList.remove('dragging');el.removeEventListener('pointermove',onBuiltPointerMove);
 document.querySelectorAll('#wordBuilt .chip-built').forEach(x=>x.classList.remove('drop-target'));
 if(commit&&active){suppressBuildClick=true;
  if(to!==pos){built=moveItem(built,pos,to);renderBuilt(to);
   announce('Frase montada: '+builtText())}
  setTimeout(()=>{suppressBuildClick=false},350)}}
function onBuiltPointerUp(){endBuiltDrag(true)}
function onBuiltPointerCancel(){endBuiltDrag(false)}
export function listenShow(){listenShown=true;const t=$('listenText');if(t)t.hidden=false;$('typed')?.focus()}
/* Enviar vazio: feedback visível e anunciado, sem gastar a tentativa. */
function emptyFeedback(msg){
 document.querySelector('.feedback.empty')?.remove();
 $('quizBody').insertAdjacentHTML('afterbegin',
  `<div class="feedback try empty"><strong>Resposta vazia.</strong> ${esc(msg)}</div>`);
 announce('Resposta vazia. '+msg);
 const input=$('typed');
 if(input&&!input.closest('[hidden]'))input.focus();else focusBankOrSubmit();
}
export function submitBuild(){const q=quiz[idx];
 if(!built.length)return emptyFeedback('Monte a frase antes de verificar.');
 const attempt=built.map(b=>b.w).join(' ');
 handle(q,checkWritten(attempt,q).correct,attempt)}
export function answer(i){const q=quiz[idx];
 handle(q,opts[i]===q.answer||(q.accept||[]).includes(opts[i]),opts[i])}
export function submitTyped(){const q=quiz[idx],v=$('typed')?.value.trim();
 if(!v)return emptyFeedback(q.format==='typed'?'Digite a forma antes de verificar.':'Escreva a frase antes de verificar.');
 if(['listen','write','speak','build'].includes(q.format))
  handle(q,checkWritten(v,q).correct,v);
 else handle(q,(q.accept||[q.answer]).some(a=>normalize(a)===normalize(v)),v)}
export function speakWrite(){const w=$('speakWrite');if(w){w.hidden=false;$('typed')?.focus()}}
export function speakAnswer(){
 const q=quiz[idx],btn=$('speakBtn'),status=$('speakStatus');
 if(btn)btn.disabled=true;
 if(status)status.textContent='Ouvindo… fale a frase em inglês.';
 announce('Ouvindo. Fale a frase em inglês.');
 recognition=recognizeOnce({
  onResult:alts=>{
   const best=alts.map(a=>({a,...spokenAnswerMatch(a,q)})).sort((x,y)=>y.score-x.score)[0];
   if(!best?.a){if(btn)btn.disabled=false;
    if(status)status.textContent='Não ouvi nada. Toque em Falar e tente de novo, ou escreva a frase.';
    announce('Não ouvi nada. Tente de novo ou escreva a frase.');btn?.focus();return}
   if(status)status.textContent='Você falou: “'+best.a+'”';
   handle(q,!!best.correct,best.a);
  },
  onError:err=>{
   if(btn)btn.disabled=false;
   const msg=err==='not-allowed'||err==='service-not-allowed'
    ?'O navegador não liberou o microfone. Você pode escrever a frase.'
    :err==='no-speech'?'Não ouvi nada. Toque em Falar e tente de novo, ou escreva a frase.'
    :'O reconhecimento de voz não funcionou aqui. Você pode escrever a frase.';
   if(status)status.textContent=msg;announce(msg);speakWrite();
  },
  onEnd:()=>{recognition=null;if(btn&&document.body.contains(btn))btn.disabled=false},
 });
}
const XP_REASON={'repeat-item':'Este item já rendeu XP hoje.',
 'daily-cap':'Teto de XP de hoje atingido. A prática continua valendo.',
 'session-cap':'Teto de XP desta sessão atingido. A prática continua valendo.',
 'no-xp':'Sem XP desta vez. A prática continua valendo.',
 review:'Revisão livre, sem XP.'};
function handle(q,correct,attempted){
 let award={gained:0,reason:review?'review':'no-xp',goalJustMet:false};
 if(correct){score++;skill=Math.min(skillCap(),nextSkill(skill,true,!q.tries));S.skill=skill;
  recordSrs(q.id,q.tries?'hard':'correct');
  if(!review){award=awardXp({itemId:q.id,firstTry:!q.tries,sessionId});
   xpEarned+=award.gained;
   const pill=$('xpPill');if(pill)pill.textContent=progressSummary().xp+' XP'}}
 else{q.tries++;if(q.tries===1)skill=nextSkill(skill,false,false);
  if(q.tries<2){const hint=hintFor(q,attempted);
   document.querySelector('.feedback.try')?.remove();
   /* Sem áudio da frase completa antes da 2ª tentativa: entregaria a resposta. */
   $('quizBody').insertAdjacentHTML('afterbegin',
    `<div class="feedback try"><strong>Ainda não.</strong> ${esc(hint)} Tente mais uma vez.</div>`);
   announce('Ainda não. '+hint+' Tente mais uma vez.');
   const input=$('typed');
   if(input&&!input.closest('[hidden]')){input.focus();input.select?.()}
   else if(q.format==='build')focusBankOrSubmit();
   else if(q.format==='speak')$('speakBtn')?.focus();
   return}
  recordSrs(q.id,'wrong')}
 save();
 const xpLine=correct?(award.gained>0
   ?`<p><span class="tag">+${award.gained} XP</span></p>`
   :`<p class="muted">${esc(XP_REASON[award.reason]||XP_REASON['no-xp'])}</p>`):'';
 $('quizBody').innerHTML=`<div class="feedback ${correct?'good':'bad'}">
  <h2>${correct?'Boa! Você acertou.':'Não foi dessa vez.'}</h2>
  ${xpLine}
  ${award.goalJustMet?`<p class="${S.noConfetti?'':'goal-done'}"><span class="tag">Meta de hoje cumprida: ${progressSummary().dailyGoal} XP</span></p>`:''}
  ${!correct&&!['write','speak','listen','build'].includes(q.format)?`<p>A resposta certa é <strong lang="en">${esc(q.answer)}</strong>.</p>`:''}
  <p class="q-prompt" lang="en">${esc(q.full)}</p>${sentencePron(q.full)}<p>${esc(q.pt)}</p>
  <p>${safeHtml(q.explanation||'')}</p>${pronCue(q.answer)}
  <div class="actions">${speaker(q.full)}</div></div>
  <div class="actions"><button class="btn-primary" data-action="next-q">Continuar</button>
  <button class="btn-soft" data-action="report-q" aria-expanded="false">Reportar erro nesta pergunta</button></div>
  <div id="reportPanel" hidden><h3>Reportar erro ao professor</h3>
  <p class="muted">Envie esta mensagem para o seu professor pelo WhatsApp ou cole onde ele pediu. Nada é enviado automaticamente: você escolhe o contato.</p>
  <div class="actions">
  <a class="btn-primary" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text=${encodeURIComponent(reportText(q))}">Enviar pelo WhatsApp</a>
  <button class="btn-soft" data-action="report-copy">Copiar mensagem</button>
  ${navigator.share?'<button class="btn-soft" data-action="report-share">Compartilhar</button>':''}</div></div>`;
 announce(correct?'Correto. '+q.full:'Resposta certa: '+q.full);
 document.querySelector('[data-action="next-q"]')?.focus()}
export function next(){idx++;if(idx<quiz.length)return show();
 const bar=$('qProgress');if(bar){bar.max=100;bar.value=100}
 /* Todos os modos contam prática; só o quiz da lição conclui (≥2/3). */
 const result=finished?null:finishAttempt({formId,mode,score,total:quiz.length});
 finished=true;
 const sum=progressSummary();
 const completion=mode==='lesson'&&result
  ?(result.newlyCompleted?'<p><span class="tag">Lição concluída</span></p>'
   :result.completed?'<p class="muted">Lição já concluída. Esta prática conta para a sequência.</p>'
   :`<p class="muted">Para concluir a lição, acerte pelo menos ${result.threshold} de ${quiz.length}. Estude e pratique de novo quando quiser.</p>`)
  :(mode==='write'||mode==='speak')&&result&&!result.completed
   ?'<p class="muted">Produção registrada como prática. A conclusão da lição vem do quiz da lição.</p>':'';
 const remaining=mode==='missed'&&sum.srsRemaining>0
  ?`<p class="muted">Lote de hoje feito. ${sum.srsRemaining} ${sum.srsRemaining===1?'item fica':'itens ficam'} para os próximos dias.</p>`:'';
 $('quizBody').innerHTML=`<div class="card solid text-center"><p class="finish-mark" aria-hidden="true">${icon('check')}</p>
  <h2>Você fez ${score} de ${quiz.length}</h2>${completion}${remaining}
  <p>${review?'Revisão livre, sem XP.':'+'+xpEarned+' XP • Total: '+sum.xp+' XP'}</p>
  <p>Sequência: ${sum.streak} ${sum.streak===1?'dia':'dias'}</p>
  <div class="actions"><button class="btn-primary" data-action="finish-quiz">Continuar</button></div></div>`;
 announce('Fim do exercício. Você fez '+score+' de '+quiz.length);
 document.querySelector('[data-action="finish-quiz"]')?.focus()}
export function report(){const panel=$('reportPanel');if(!panel)return;
 panel.hidden=!panel.hidden;
 document.querySelector('[data-action="report-q"]')?.setAttribute('aria-expanded',String(!panel.hidden));
 if(!panel.hidden)panel.querySelector('button,a')?.focus()}
export function reportShare(){const text=reportText(quiz[idx]);
 if(navigator.share)navigator.share({title:'Verb Lab',text}).catch(()=>{});
 else reportCopy()}
export function reportCopy(){const text=reportText(quiz[idx]);
 if(navigator.clipboard)navigator.clipboard.writeText(text).then(()=>toast('Mensagem copiada. Cole no WhatsApp do seu professor ou onde ele pediu.'),()=>toast(text));
 else toast(text)}
export function quit(){try{recognition?.abort()}catch{}close()}
export function close(){closeDialog($('quiz'),lastFocus);onDone&&onDone()}
