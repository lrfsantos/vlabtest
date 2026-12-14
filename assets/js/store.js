import {dayStr} from './utils.js?v=25';
import {scheduleSrs,sanitizeSrs,canonicalSrsId,isValidSrsId,dedupeSrsIds,
 pruneIdMap,srsQueue,isPlainObject,toInt,isValidDateStr,sanitizeDateList,
 evaluateAttempt,recordLessonAttempt,sanitizeLessonProgress,parseScore,
 formatScore,mergeBestScore,meetsCompletion,clampDailyGoal,xpAwardDecision,
 streakFromDays,practicedDaysWithStreak,SRS_DAILY_LIMIT,XP_DAILY_CAP,
 XP_SESSION_CAP,DAILY_GOAL_DEFAULT,DAILY_GOAL_MIN,DAILY_GOAL_MAX,
 COIN_PER_XP,FREEZE_PRICE,FREEZE_MAX,coinEarn,freezePlan}
 from './study.js?v=25';
/* Compatibilidade máxima: lê v35/v36 (live v39) e v40, grava em v41
   E espelha o progresso principal de volta em v36/v40, para rollback
   sem perda. Tudo roda no aparelho; sem servidor, conta ou pagamento.

   Rollback-e-volta sem perder nem ressuscitar:
   - Cada save grava em verb-lab-v41-meta a assinatura (hash) do núcleo
     espelhado. Na volta, se um espelho (v36/v40) difere da assinatura,
     ele foi alterado pelo app antigo durante o rollback: esse espelho
     vence campo a campo (wrong/seen/level/preferências espelhadas).
   - Sem assinatura (primeira vez neste código), vale a recência:
     a fonte com `last` mais recente (desempate: mais XP, depois v41)
     é a dona de wrong/seen/level. Erro apagado na fonte recente não
     ressuscita da fonte velha; progresso da fonte recente não some.
   - XP é o maior valor (só sobe); `last` é a data mais recente e a
     sequência é a da fonte desse `last` (nunca o maior streak solto
     com um `last` velho, que era o bug sequência 9 -> 0).
   - Conclusões: lessonsDone v41 + placares de `done` que cumprem o
     critério (>=2/3) + estudadas derivadas de `seen`. Conclusão antiga
     já marcada é preservada; o critério novo vale daqui em diante.
   Todo campo lido é saneado por tipo: localStorage parcialmente
   corrompido nunca quebra a home nem vira string concatenada. */
const IS_TEST=typeof location!=='undefined'&&/\/vlabtest(\/|$)/.test(location.pathname||'');
export const P=IS_TEST?'verb-lab-test-v41-':'verb-lab-v41-';
const OLD=IS_TEST?['verb-lab-v41-','verb-lab-v36-','verb-lab-v40-','verb-lab-v35-']
 :['verb-lab-v36-','verb-lab-v40-','verb-lab-v35-'];
const MIRRORS=IS_TEST?[]:['verb-lab-v36-','verb-lab-v40-'];
export const DAILY_GOAL=DAILY_GOAL_DEFAULT;
export const GOAL_MIN=DAILY_GOAL_MIN;
export const GOAL_MAX=DAILY_GOAL_MAX;
export {SRS_DAILY_LIMIT,XP_DAILY_CAP,XP_SESSION_CAP,COIN_PER_XP,FREEZE_PRICE,FREEZE_MAX};
const storageOf=name=>{try{return globalThis[name]||null}catch{return null}};
const get=(p,k)=>{try{const s=storageOf('localStorage');
 return s?s.getItem(p+k):null}catch{return null}};
let saveFailed=false;
export const lastSaveFailed=()=>saveFailed;
const set=(p,k,v)=>{try{const s=storageOf('localStorage');
 if(!s)throw new Error('sem armazenamento');s.setItem(p+k,String(v));return true}
 catch{saveFailed=true;
  try{globalThis.dispatchEvent?.(new Event('verb-lab-save-failed'))}catch{}
  return false}};
const parse=(v,f)=>{try{const r=JSON.parse(v??'');return r??f}catch{return f}};
const hash=str=>{let h=5381;const s=String(str);
 for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;
 return h.toString(36)+':'+s.length};
export const today=dayStr(), yesterday=dayStr(-1);

/* ---------- saneamento por campo ---------- */
const LEVELS=['basic','intermediate','advanced'];
const TABS=['pres','past','part','prep'];
const enumOr=(v,list,f)=>list.includes(v)?v:f;
const slugOrNull=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9-]{0,60}$/i.test(v)?v:null;
function sanitizeTabs(v){
 if(!Array.isArray(v))return null;
 const out=[...new Set(v.filter(t=>TABS.includes(t)))];
 return out.length?out:null;
}
function sanitizeSeen(v){
 const out={};
 if(!isPlainObject(v))return out;
 for(const [k,val] of Object.entries(v)){
  if(!isValidSrsId(k)&&!/^\d{4}-\d{2}-\d{2}_.+_seen$/.test(k))continue;
  if(typeof val==='boolean'||typeof val==='number')out[k]=val;
  else if(typeof val==='string'&&val.length<=100)out[k]=val;
 }
 return out;
}
/* wrong: chaves canônicas (go-typed funde em go pelo maior valor),
   contagens sempre número inteiro > 0. */
function sanitizeWrong(v){
 const out={};
 if(!isPlainObject(v))return out;
 for(const [rawId,n] of Object.entries(v)){
  if(!isValidSrsId(rawId))continue;
  const count=toInt(n,0,0,100000);if(count<=0)continue;
  const id=canonicalSrsId(rawId);
  out[id]=Math.max(out[id]||0,count);
 }
 return out;
}
function sanitizeDone(v){
 const out={date:today,scores:{}};
 if(!isPlainObject(v))return out;
 if(isValidDateStr(v.date))out.date=v.date;
 if(isPlainObject(v.scores))
  for(const [k,val] of Object.entries(v.scores)){
   const s=parseScore(val);
   if(s&&isValidSrsId(k))out.scores[k]=formatScore(s.score,s.total);
  }
 if(out.date!==today)out.scores={};
 return out;
}
function sanitizeBoolMap(v){
 const out={};
 if(!isPlainObject(v))return out;
 for(const [k,val] of Object.entries(v))
  if(slugOrNull(k)&&(val===true||isPlainObject(val)))out[k]=true;
 return out;
}
function sanitizeProgressMap(v){
 const out={};
 if(!isPlainObject(v))return out;
 for(const [k,val] of Object.entries(v))
  if(slugOrNull(k))out[k]=sanitizeLessonProgress(val);
 return out;
}
function sanitizeDaily(v,goal){
 const base={date:today,xp:0,goal,celebrated:false,
  earnedItemIds:[],practiceCount:0,practiced:false};
 if(!isPlainObject(v)||v.date!==today)return base;
 base.xp=toInt(v.xp,0,0,100000);
 base.celebrated=v.celebrated===true||base.xp>=goal;
 base.earnedItemIds=dedupeSrsIds(Array.isArray(v.earnedItemIds)?v.earnedItemIds:[]);
 base.practiceCount=toInt(v.practiceCount,0,0,100000);
 base.practiced=v.practiced===true||base.practiceCount>0||base.xp>0;
 return base;
}

/* ---------- leitura das fontes e merge por recência ---------- */
const CORE=['seen','wrong','xp','streak','last','done','level'];
const sources=[P,...OLD].map((prefix,i)=>{
 const raw={};for(const k of [...CORE,'tabs','keep','theme','ts','spacing'])
  raw[k]=get(prefix,k);
 return{prefix,priority:OLD.length-i,raw,
  last:isValidDateStr(raw.last)?raw.last:'',
  xp:toInt(raw.xp,0,0,10000000),
  streak:toInt(raw.streak,0,0,100000)};
});
const byRecency=(a,b)=>a.last!==b.last?(a.last>b.last?1:-1)
 :a.xp!==b.xp?a.xp-b.xp:a.priority-b.priority;
const metaRaw=parse(get(P,'meta'),null);
const metaHashes=isPlainObject(metaRaw)&&isPlainObject(metaRaw.hashes)
 ?metaRaw.hashes:null;
const diverged=(src,k)=>!!metaHashes&&metaHashes[k]!==undefined
 &&src.prefix!==P&&src.raw[k]!==null&&hash(src.raw[k])!==metaHashes[k];
/* Dona de um campo espelhado: espelho divergido (rollback) vence;
   senão, sem assinatura, a fonte mais recente que tem o campo. */
function pickSource(k,valid){
 const cands=sources.filter(s=>s.raw[k]!==null&&(!valid||valid(s.raw[k])));
 if(!cands.length)return null;
 const rolled=cands.filter(s=>diverged(s,k));
 if(rolled.length)return rolled.sort(byRecency).at(-1);
 if(metaHashes)return cands.find(s=>s.prefix===P)||cands.sort(byRecency).at(-1);
 return cands.sort(byRecency).at(-1);
}
const pickRaw=(k,valid)=>{const s=pickSource(k,valid);return s?s.raw[k]:null};
const firstRaw=k=>{let v=get(P,k);if(v!==null)return v;
 for(const p of OLD){v=get(p,k);if(v!==null)return v}return null};

const mergedLast=sources.map(s=>s.last).filter(Boolean).sort().at(-1)||'';
const streakAtLast=mergedLast?Math.max(0,...sources
 .filter(s=>s.last===mergedLast).map(s=>s.streak)):0;
const doneMerged=(()=>{ /* placar do dia mais recente, melhor por forma */
 let bestDate='',scores={};
 for(const s of sources){
  const d=parse(s.raw.done,null);
  if(!isPlainObject(d)||!isValidDateStr(d.date)||!isPlainObject(d.scores))continue;
  if(d.date<bestDate)continue;
  if(d.date>bestDate){bestDate=d.date;scores={}}
  for(const [k,val] of Object.entries(d.scores)){
   const merged=mergeBestScore(scores[k],val);
   if(merged&&isValidSrsId(k))scores[k]=formatScore(merged.score,merged.total);
  }
 }
 return{date:bestDate||today,scores:bestDate===today?scores:{},allScores:scores};
})();
const seen=sanitizeSeen(parse(pickRaw('seen'),{}));
const wrong=sanitizeWrong(parse(pickRaw('wrong'),{}));
const lessonProgress=sanitizeProgressMap(parse(get(P,'lesson-progress'),{}));
const lessonsDone=sanitizeBoolMap(parse(get(P,'lessons-done'),{}));
const lessonsStudied=sanitizeBoolMap(parse(get(P,'lessons-studied'),{}));
/* Derivações defensáveis: estudada de `seen` (data_lição_seen ou lição_seen)
   e conclusão de placar que cumpre o critério. Aba de verbos não é lição. */
for(const k of Object.keys(seen)){
 const m=/^(?:\d{4}-\d{2}-\d{2}_)?(.+)_seen$/.exec(k);
 if(m&&slugOrNull(m[1])&&!TABS.includes(m[1]))lessonsStudied[m[1]]=true;
}
for(const [id,score] of Object.entries(doneMerged.allScores)){
 if(TABS.includes(id)||!slugOrNull(id))continue;
 const s=parseScore(score);
 if(s&&meetsCompletion(s.score,s.total))lessonsDone[id]=true;
}
for(const [id,p] of Object.entries(lessonProgress)){
 if(p.completed)lessonsDone[id]=true;
 if(p.studied)lessonsStudied[id]=true;
}
for(const id of Object.keys(lessonsDone)){
 lessonProgress[id]=lessonProgress[id]||sanitizeLessonProgress(true);
 lessonProgress[id].completed=true;
}
for(const id of Object.keys(lessonsStudied)){
 lessonProgress[id]=lessonProgress[id]||sanitizeLessonProgress(null);
 lessonProgress[id].studied=true;
}
const dailyGoal=clampDailyGoal(get(P,'goal')??parse(get(P,'daily'),{}).goal);
const daily=sanitizeDaily(parse(get(P,'daily'),null),dailyGoal);
let practicedDays=sanitizeDateList(parse(get(P,'practiced-days'),[]));
practicedDays=practicedDaysWithStreak(practicedDays,mergedLast,streakAtLast);
if(daily.practiced&&!practicedDays.includes(today))
 practicedDays=[...practicedDays,today].sort().slice(-400);
let coins=toInt(get(P,'coins'),0,0,100000);
let coinXp=toInt(get(P,'coin-xp'),0,0,10000000);
let freezes=Math.min(toInt(get(P,'freezes'),0,0),FREEZE_MAX);
let frozenDays=sanitizeDateList(parse(get(P,'frozen-days'),[]));
/* Uso automático ao abrir: cobre os dias faltados se o estoque alcança. */
const freezeCover=freezePlan(daily.practiced?today:mergedLast,today,freezes);
if(freezeCover.length){
 frozenDays=[...new Set([...frozenDays,...freezeCover])].sort().slice(-400);
 freezes-=freezeCover.length;
}
/* daily de hoje com prática/XP prova prática hoje mesmo se `last`
   ficou em ontem (rollback/corrupção): last e sequência acompanham,
   sem somar de novo na próxima prática. */
const lastPractice=daily.practiced||mergedLast>today?today:mergedLast;
const baseStreak=mergedLast===today?streakAtLast
 :mergedLast===yesterday?streakAtLast+(daily.practiced?1:0)
 :daily.practiced?1:0;
let streak=(lastPractice===today||lastPractice===yesterday||frozenDays.includes(yesterday)||frozenDays.includes(today))
 ?Math.max(baseStreak,streakFromDays([...practicedDays,...frozenDays],today)):0;
const xpTotal=Math.max(0,...sources.map(s=>s.xp),daily.xp);
const tsRaw=pickRaw('ts');
export const S={
 level:enumOr(pickRaw('level'),LEVELS,'basic'),
 keep:pickRaw('keep')==='1',
 tabs:sanitizeTabs(parse(pickRaw('tabs'),null)),
 groups:(()=>{const g=parse(firstRaw('groups'),null);
  return Array.isArray(g)?g.filter(x=>typeof x==='string').slice(0,50):null})(),
 tab:enumOr(firstRaw('tab'),TABS,'pres'),
 form:slugOrNull(firstRaw('form')),
 seen,wrong,xp:xpTotal,streak,last:lastPractice,
 done:{date:doneMerged.date===today?today:today,scores:doneMerged.scores},
 lessonsDone,lessonsStudied,lessonProgress,
 theme:enumOr(pickRaw('theme'),['auto','light','dark','contrast'],'auto'),
 ts:['1','1.15','1.35','1.6','2'].includes(String(tsRaw))?String(tsRaw):'1',
 spacing:enumOr(pickRaw('spacing'),['normal','roomy'],'normal'),
 noConfetti:firstRaw('no-confetti')==='1',
 guide:typeof firstRaw('guide')==='string'?firstRaw('guide').slice(0,100):null,
 transparency:enumOr(get(P,'transparency'),['auto','reduced'],'auto'),
 daily,dailyGoal,practicedDays,coins,coinXp,freezes,frozenDays,
 srs:sanitizeSrs(parse(get(P,'srs'),{}),today),
 skill:toInt(get(P,'skill'),0,0,5),
 seenQuestions:dedupeSrsIds(parse(get(P,'seen-questions'),[])).slice(-300),
};
if(S.last===today&&!S.daily.practiced){S.daily.practiced=true;
 S.daily.practiceCount=Math.max(1,S.daily.practiceCount)}
/* SRS só em chave v41 nova (verb-lab-v41-srs): rollback para v36/v40 não
   perde XP/erros, só a fila de revisão. Erros antigos entram vencendo hoje,
   já com id canônico (go-typed vira go, sem órfão duplicado). */
for(const [id,n] of Object.entries(S.wrong))
 if(n>0&&!S.srs[id])S.srs[id]={stage:0,due:today,last:'',lapses:n,reps:0};

/* Sessão da aba: item já registrado nesta sessão não sobe outro estágio
   nem conta de novo; XP por sessão também persiste na aba (recarregar
   a página não zera a trava). */
const SESSION_SRS_KEY=P+'session-srs';
const SESSION_XP_KEY=P+'session-xp';
const sessionGet=k=>{try{const s=storageOf('sessionStorage');
 return s?s.getItem(k):null}catch{return null}};
const sessionSet=(k,v)=>{try{const s=storageOf('sessionStorage');
 if(s)s.setItem(k,String(v))}catch{}};
const sessionRecorded=new Set(dedupeSrsIds(parse(sessionGet(SESSION_SRS_KEY),[])));
const sessionXp=(()=>{const v=parse(sessionGet(SESSION_XP_KEY),{});
 const out={};if(isPlainObject(v))for(const [k,n] of Object.entries(v).slice(-20))
  out[String(k).slice(0,80)]=toInt(n,0,0,XP_SESSION_CAP);return out})();
const persistSession=()=>{
 sessionSet(SESSION_SRS_KEY,JSON.stringify([...sessionRecorded].slice(-500)));
 sessionSet(SESSION_XP_KEY,JSON.stringify(sessionXp));
};

/* ---------- persistência ---------- */
function sanitizeState(){
 S.level=enumOr(S.level,LEVELS,'basic');
 S.tab=enumOr(S.tab,TABS,'pres');
 S.form=slugOrNull(S.form);
 S.tabs=sanitizeTabs(S.tabs);
 S.seen=sanitizeSeen(S.seen);
 S.wrong=sanitizeWrong(S.wrong);
 S.xp=toInt(S.xp,0,0,10000000);
 S.streak=toInt(S.streak,0,0,100000);
 S.last=isValidDateStr(S.last)&&S.last<=today?S.last:'';
 S.done=sanitizeDone(S.done);
 S.lessonProgress=sanitizeProgressMap(S.lessonProgress);
 S.lessonsDone=sanitizeBoolMap(S.lessonsDone);
 S.lessonsStudied=sanitizeBoolMap(S.lessonsStudied);
 for(const [id,p] of Object.entries(S.lessonProgress)){
  if(p.completed)S.lessonsDone[id]=true;
  if(p.studied)S.lessonsStudied[id]=true;
 }
 S.dailyGoal=clampDailyGoal(S.dailyGoal);
 S.daily=sanitizeDaily(S.daily,S.dailyGoal);
 S.practicedDays=sanitizeDateList(S.practicedDays);
 S.coins=toInt(S.coins,0,0,100000);S.coinXp=toInt(S.coinXp,0,0,10000000);
 S.freezes=Math.min(toInt(S.freezes,0,0),FREEZE_MAX);
 S.frozenDays=sanitizeDateList(S.frozenDays);
 S.srs=sanitizeSrs(S.srs,today);
 S.theme=enumOr(S.theme,['auto','light','dark','contrast'],'auto');
 S.spacing=enumOr(S.spacing,['normal','roomy'],'normal');
 S.transparency=enumOr(S.transparency,['auto','reduced'],'auto');
 S.keep=S.keep===true;S.noConfetti=S.noConfetti===true;
 S.skill=toInt(S.skill,0,0,5);
 S.seenQuestions=dedupeSrsIds(S.seenQuestions||[]).slice(-300);
}
export function save(){
 saveFailed=false;sanitizeState();
 const core={seen:JSON.stringify(S.seen),wrong:JSON.stringify(S.wrong),
  xp:String(S.xp),streak:String(S.streak),last:S.last,
  done:JSON.stringify(S.done),level:S.level};
 for(const [k,v] of Object.entries(core)){set(P,k,v);for(const m of MIRRORS)set(m,k,v)}
 set(P,'lessons-done',JSON.stringify(S.lessonsDone));
 set(P,'lessons-studied',JSON.stringify(S.lessonsStudied));
 set(P,'lesson-progress',JSON.stringify(S.lessonProgress));
 set(P,'daily',JSON.stringify(S.daily));
 set(P,'goal',String(S.dailyGoal));
 set(P,'practiced-days',JSON.stringify(S.practicedDays.slice(-400)));
 set(P,'coins',String(S.coins));set(P,'coin-xp',String(S.coinXp));
 set(P,'freezes',String(S.freezes));
 set(P,'frozen-days',JSON.stringify(S.frozenDays.slice(-400)));
 set(P,'srs',JSON.stringify(S.srs));
 if(S.form)set(P,'form',S.form);set(P,'tab',S.tab);
 if(S.tabs){set(P,'tabs',JSON.stringify(S.tabs));if(!IS_TEST)set('verb-lab-v36-','tabs',JSON.stringify(S.tabs))}
 set(P,'keep',S.keep?'1':'0');if(!IS_TEST)set('verb-lab-v36-','keep',S.keep?'1':'0');
 set(P,'no-confetti',S.noConfetti?'1':'0');
 set(P,'transparency',S.transparency);
 for(const k of ['theme','ts','spacing']){set(P,k,S[k]);for(const m of MIRRORS)set(m,k,S[k])}
 if(S.guide!==null&&S.guide!==undefined)set(P,'guide',S.guide);
 const hashes={};for(const k of CORE)hashes[k]=hash(core[k]);
 for(const k of ['keep','theme','ts','spacing'])
  hashes[k]=hash(k==='keep'?(S.keep?'1':'0'):S[k]);
 if(S.tabs)hashes.tabs=hash(JSON.stringify(S.tabs));
 set(P,'skill',String(S.skill));
 set(P,'seen-questions',JSON.stringify(S.seenQuestions));
 set(P,'meta',JSON.stringify({v:1,updatedAt:new Date().toISOString(),hashes}));
 return !saveFailed;
}
export function exportProgress(){
 save();
 const data={app:'verb-lab',version:1,exportedAt:new Date().toISOString(),state:{
  level:S.level,xp:S.xp,streak:S.streak,last:S.last,seen:S.seen,wrong:S.wrong,
  lessonsDone:S.lessonsDone,lessonsStudied:S.lessonsStudied,
  lessonProgress:S.lessonProgress,dailyGoal:S.dailyGoal,
  practicedDays:S.practicedDays,srs:S.srs,skill:S.skill,
  coins:S.coins,coinXp:S.coinXp,freezes:S.freezes,frozenDays:S.frozenDays}};
 return JSON.stringify(data,null,2);
}
export function importProgress(text){
 const data=parse(text,null);
 if(!isPlainObject(data)||data.app!=='verb-lab'||!isPlainObject(data.state))
  return{ok:false,error:'Arquivo de progresso inválido.'};
 const st=data.state;
 S.level=enumOr(st.level,LEVELS,S.level);
 S.xp=toInt(st.xp,0,0,10000000);S.streak=toInt(st.streak,0,0,100000);
 S.last=isValidDateStr(st.last)?st.last:'';
 S.seen=sanitizeSeen(st.seen);S.wrong=sanitizeWrong(st.wrong);
 S.lessonsDone=sanitizeBoolMap(st.lessonsDone);
 S.lessonsStudied=sanitizeBoolMap(st.lessonsStudied);
 S.lessonProgress=sanitizeProgressMap(st.lessonProgress);
 S.dailyGoal=clampDailyGoal(st.dailyGoal);
 S.practicedDays=sanitizeDateList(st.practicedDays);
 S.srs=sanitizeSrs(st.srs,today);S.skill=toInt(st.skill,0,0,5);
 S.coins=toInt(st.coins,0,0,100000);S.coinXp=toInt(st.coinXp,0,0,10000000);
 S.freezes=Math.min(toInt(st.freezes,0,0),FREEZE_MAX);
 S.frozenDays=sanitizeDateList(st.frozenDays);
 const ok=save();
 return{ok,error:ok?'':'Não consegui salvar neste aparelho.'};
}
/* Migração na primeira abertura com progresso existente: grava o merge
   saneado e a assinatura. Usuário novo não grava nada (boas-vindas). */
const hadExisting=sources.some(s=>Object.values(s.raw).some(v=>v!==null))
 ||get(P,'daily')!==null||get(P,'srs')!==null;
if(hadExisting)save();

export function setPref(k,v){
 if(k==='level')S.level=enumOr(v,LEVELS,S.level);
 else if(k==='theme')S.theme=enumOr(v,['auto','light','dark','contrast'],S.theme);
 else if(k==='spacing')S.spacing=enumOr(v,['normal','roomy'],S.spacing);
 else if(k==='transparency')S.transparency=enumOr(v,['auto','reduced'],S.transparency);
 else if(k==='ts')S.ts=['1','1.15','1.35','1.6','2'].includes(String(v))?String(v):S.ts;
 else if(k==='noConfetti')S.noConfetti=v===true||v==='true'||v==='1';
 else if(k==='keep')S.keep=v===true||v==='true'||v==='1';
 else if(k==='tab')S.tab=enumOr(v,TABS,S.tab);
 else if(k==='form')S.form=slugOrNull(v);
 else if(k==='guide')S.guide=v===null?null:String(v).slice(0,100);
 else return;
 set(P,k==='noConfetti'?'no-confetti':k,
  k==='noConfetti'||k==='keep'?(S[k]?'1':'0'):S[k]??'');
 if(['theme','ts','spacing'].includes(k))for(const m of MIRRORS)set(m,k,S[k]);
 if(k==='level'||k==='keep')save();
}
export const levelName=()=>({basic:'Começando',intermediate:'Construindo',
 advanced:'Avançado'}[S.level]||'Começando');
export const xpLevel=()=>Math.floor(toInt(S.xp,0,0)/100)+1;
export const isLessonCompleted=id=>!!S.lessonsDone[id];
export const isLessonStudied=id=>!!S.lessonsStudied[id];
export function lessonState(id){
 const p=sanitizeLessonProgress(S.lessonProgress[id]);
 return{id,studied:p.studied||!!S.lessonsStudied[id],
  completed:p.completed||!!S.lessonsDone[id],
  bestScore:p.bestScore,bestTotal:p.bestTotal,
  lastScore:p.lastScore,lastTotal:p.lastTotal,lastDate:p.lastDate,
  attempts:p.attempts,guidedAttempts:p.guidedAttempts,
  productionAttempts:p.productionAttempts,studyCount:p.studyCount};
}
/* Contadores de uma fonte só (S saneado): home/quiz leem daqui em vez
   de recalcular cada um do seu jeito. */
export function progressSummary(){
 sanitizeState();
 const q=srsQueue(S.srs,today);
 return{xp:S.xp,xpLevel:xpLevel(),xpInLevel:S.xp%100,
  xpToNextLevel:100-(S.xp%100),streak:S.streak,last:S.last,
  practicedToday:S.daily.practiced||S.last===today,
  dailyXp:S.daily.xp,dailyGoal:S.dailyGoal,
  goalMet:S.daily.xp>=S.dailyGoal,
  goalRemaining:Math.max(0,S.dailyGoal-S.daily.xp),
  practiceCountToday:S.daily.practiceCount,
  coins:S.coins,freezes:S.freezes,freezePrice:FREEZE_PRICE,freezeMax:FREEZE_MAX,
  frozenToday:S.frozenDays.includes(today),
  lessonsCompleted:Object.keys(S.lessonsDone).length,
  lessonsStudied:Object.keys(S.lessonsStudied).length,
  srsDueTotal:q.dueTotal,srsBatch:q.batch,srsBatchCount:q.batchCount,
  srsRemaining:q.remaining,srsLimit:q.limit,srsFuture:q.future,
  srsNextDue:q.nextDue,srsTotal:q.total};
}
export const srsQueueToday=(limit=SRS_DAILY_LIMIT)=>srsQueue(S.srs,today,limit);

/* ---------- prática, sequência e XP ---------- */
function markPracticeToday(){
 const firstToday=S.last!==today;
 if(firstToday){
  S.streak=(S.last===yesterday||S.frozenDays.includes(yesterday))?S.streak+1:1;
  S.last=today;
 }
 if(!S.practicedDays.includes(today))
  S.practicedDays=[...S.practicedDays,today].sort().slice(-400);
 S.daily.practiced=true;
 S.daily.practiceCount=toInt(S.daily.practiceCount,0,0)+1;
 return firstToday;
}
/* Qualquer prática real conta para sequência/dia: estudar, escrever,
   falar, guiada e até errar tudo. Não conclui lição nem dá XP sozinha. */
export function recordPractice(kind='practice'){
 const firstPracticeToday=markPracticeToday();
 save();
 return{kind,streak:S.streak,practicedToday:true,firstPracticeToday,
  dailyXp:S.daily.xp,dailyGoal:S.dailyGoal};
}
export function recordStudy(lessonId){
 const id=slugOrNull(lessonId);
 if(id){
  const {progress}=recordLessonAttempt(S.lessonProgress[id],
   {mode:'study',date:today});
  S.lessonProgress[id]=progress;S.lessonsStudied[id]=true;
 }
 const r=recordPractice('study');
 return{...r,lessonId:id,studied:!!id,completed:id?isLessonCompleted(id):false};
}
export const markLessonStudied=recordStudy;
/* XP de um acerto com trava anti-farm (regra em study.js). Quiz deve
   passar itemId e sessionId e mostrar `gained`, não o valor pedido. */
export function awardXp({itemId=null,firstTry=true,base,sessionId=null}={}){
 sanitizeState();
 const before=S.daily.xp;
 const sid=sessionId?String(sessionId).slice(0,80):null;
 const decision=xpAwardDecision({base,firstTry,itemId,
  earnedItemIds:S.daily.earnedItemIds,dailyXp:S.daily.xp,
  sessionXp:sid?(sessionXp[sid]||0):null});
 S.xp+=decision.gained;S.daily.xp+=decision.gained;
 const earned=coinEarn(S.xp,S.coinXp);
 S.coins+=earned.coins;S.coinXp=earned.watermark;
 if(decision.gained>0&&itemId)
  S.daily.earnedItemIds=dedupeSrsIds([...S.daily.earnedItemIds,itemId]);
 if(sid&&decision.gained>0){
  sessionXp[sid]=(sessionXp[sid]||0)+decision.gained;persistSession();
 }
 markPracticeToday();
 const goalJustMet=before<S.dailyGoal&&S.daily.xp>=S.dailyGoal
  &&!S.daily.celebrated;
 if(S.daily.xp>=S.dailyGoal)S.daily.celebrated=true;
 save();
 return{...decision,goalJustMet,coinsEarned:earned.coins,coins:S.coins,xp:S.xp,dailyXp:S.daily.xp,
  dailyGoal:S.dailyGoal,streak:S.streak};
}
/* Compatibilidade: gainXp(g) antigo continua, já com teto diário.
   Com {itemId,sessionId} ganha também a trava por item/sessão. */
export function gainXp(g,opts={}){
 return awardXp({base:g,itemId:opts.itemId||null,
  sessionId:opts.sessionId||null,firstTry:opts.firstTry!==false});
}
export function buyFreeze(){
 sanitizeState();
 if(S.freezes>=FREEZE_MAX)return{ok:false,reason:'full',coins:S.coins,freezes:S.freezes};
 if(S.coins<FREEZE_PRICE)return{ok:false,reason:'coins',coins:S.coins,freezes:S.freezes};
 S.coins-=FREEZE_PRICE;S.freezes+=1;save();
 return{ok:true,coins:S.coins,freezes:S.freezes};
}
export function setDailyGoal(v){
 S.dailyGoal=clampDailyGoal(v);
 S.daily.goal=S.dailyGoal;
 S.daily.celebrated=S.daily.xp>=S.dailyGoal;
 save();
 return{goal:S.dailyGoal,met:S.daily.xp>=S.dailyGoal,
  dailyXp:S.daily.xp,goalJustMet:false};
}
/* Fim de uma tentativa (quiz/guiada/escrever/falar/estudo): aplica
   critério de conclusão, melhor placar e prática de uma vez.
   mode 'lesson' é o único que conclui; guiada/produção não sobrescrevem
   placar nem conclusão. Errar tudo conta prática sem concluir. */
export function finishAttempt({formId=null,lessonId=null,mode='lesson',
 score=0,total=0}={}){
 const ev=evaluateAttempt({mode,score,total});
 const id=slugOrNull(lessonId||(TABS.includes(formId)?null:formId));
 const wasCompleted=id?isLessonCompleted(id):false;
 let state=id?lessonState(id):null;
 if(ev.practiced){
  if(id){
   const {progress}=recordLessonAttempt(S.lessonProgress[id],
    {mode,score:ev.score,total:ev.total,date:today});
   S.lessonProgress[id]=progress;
   if(progress.completed)S.lessonsDone[id]=true;
   if(progress.studied)S.lessonsStudied[id]=true;
   state=lessonState(id);
  }
  if(formId&&(mode==='lesson'||mode==='daily')&&ev.total>0){
   const best=mergeBestScore(S.done.scores[formId],
    {score:ev.score,total:ev.total});
   S.done={date:today,scores:{...S.done.scores,
    [formId]:formatScore(best.score,best.total)}};
  }
  markPracticeToday();
  save();
 }
 return{...ev,lessonId:id,formId,wasCompleted,
  completed:id?isLessonCompleted(id):ev.completed,
  newlyCompleted:id?!wasCompleted&&isLessonCompleted(id):false,
  bestScore:state?state.bestScore:ev.score,
  bestTotal:state?state.bestTotal:ev.total,
  studied:state?state.studied:false,
  streak:S.streak,dailyXp:S.daily.xp,dailyGoal:S.dailyGoal};
}

/* ---------- SRS: registro, órfãos e reset ---------- */
/* Registra o resultado final de um item. Id canônico, uma vez por sessão
   da aba (segunda vez devolve duplicate:true e não muda estágio/erros),
   e mantém S.wrong em sincronia — quiz não deve mexer em S.wrong à mão. */
export function recordSrs(id,outcome,opts={}){
 if(!isValidSrsId(id)||!['correct','hard','wrong'].includes(outcome))
  return{id:null,recorded:false,duplicate:false,entry:null};
 const key=canonicalSrsId(id);
 if(sessionRecorded.has(key)&&!(outcome!=='wrong'&&S.srs[key]&&S.srs[key].due<=today))
  return{id:key,recorded:false,duplicate:true,
   entry:S.srs[key]||null,wrongCount:S.wrong[key]||0};
 S.srs[key]=scheduleSrs(S.srs[key],outcome,today);
 if(outcome==='wrong')S.wrong[key]=(S.wrong[key]||0)+1;
 else if(S.wrong[key]){S.wrong[key]--;if(S.wrong[key]<=0)delete S.wrong[key]}
 sessionRecorded.add(key);persistSession();
 if(opts.save!==false)save();
 return{id:key,recorded:true,duplicate:false,
  entry:S.srs[key],wrongCount:S.wrong[key]||0};
}
/* Remove órfãos do SRS e de wrong. validIds precisa ser o conjunto
   COMPLETO resolvível (buildValidSrsIds com todas as lições); depois
   do prune, badge/fila zeram de verdade quando não sobra item válido. */
export function pruneSrs(validIds){
 const a=pruneIdMap(S.srs,validIds),b=pruneIdMap(S.wrong,validIds);
 S.srs=sanitizeSrs(a.map,today);S.wrong=sanitizeWrong(b.map);
 if(a.removed.length||b.removed.length)save();
 const q=srsQueue(S.srs,today);
 return{removed:a.removed,removedWrong:b.removed,
  kept:Object.keys(S.srs).length,dueTotal:q.dueTotal,
  batch:q.batch,batchCount:q.batchCount,remaining:q.remaining};
}
/* Apaga só chaves verb-lab-* (todas as versões), nunca o localStorage
   inteiro: projetos vizinhos na mesma origem ficam intactos.
   Não recarrega a página; quem chama decide. */
export function resetProgress(opts={}){
 const removed=[];
 const wipe=store=>{
  if(!store)return;
  const keys=[];
  try{
   if(typeof store.key==='function'&&typeof store.length==='number')
    for(let i=0;i<store.length;i++)keys.push(store.key(i));
   else keys.push(...Object.keys(store));
  }catch{}
  for(const k of keys)
   if(typeof k==='string'&&(IS_TEST?k.startsWith(P)
    :k.startsWith('verb-lab-')&&!k.startsWith('verb-lab-test-'))){
    try{store.removeItem(k);removed.push(k)}catch{}
   }
 };
 wipe(opts.storage!==undefined?opts.storage:storageOf('localStorage'));
 wipe(opts.sessionStorage!==undefined?opts.sessionStorage
  :storageOf('sessionStorage'));
 sessionRecorded.clear();
 for(const k of Object.keys(sessionXp))delete sessionXp[k];
 Object.assign(S,{level:'basic',keep:false,tabs:null,groups:null,tab:'pres',
  form:null,seen:{},wrong:{},xp:0,streak:0,last:'',
  done:{date:today,scores:{}},lessonsDone:{},lessonsStudied:{},
  lessonProgress:{},theme:'auto',ts:'1',spacing:'normal',noConfetti:false,
  guide:null,transparency:'auto',dailyGoal:DAILY_GOAL_DEFAULT,
  daily:sanitizeDaily(null,DAILY_GOAL_DEFAULT),practicedDays:[],srs:{},skill:0,seenQuestions:[]});
 return{removed};
}
export const clearProgress=resetProgress;
export function last7Days(){
 const names=['dom','seg','ter','qua','qui','sex','sáb'],out=[];
 const days=new Set(sanitizeDateList(S.practicedDays));
 for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);
  const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')
   +'-'+String(d.getDate()).padStart(2,'0');
  out.push({key,label:names[d.getDay()],practiced:days.has(key),isToday:i===0})}
 return out;
}
