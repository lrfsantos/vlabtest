/* Lógica pura (sem DOM, sem rede): revisão espaçada, correção de produção
   escrita/oral e texto de reportar erro. Testável em Node.
   Tudo roda no aparelho; nada aqui exige servidor, conta ou pagamento. */

/* ---------- Revisão espaçada (SRS) ---------- */
/* Intervalos em dias por estágio: erro volta ao estágio 0 (mesmo dia),
   acertos sobem 1d -> 3d -> 7d -> 21d e ficam em 21d.
   Teto diário da fila: no máximo SRS_DAILY_LIMIT itens por dia; o resto
   continua vencido e entra nos dias seguintes (mais atrasados primeiro). */
export const SRS_INTERVALS=[0,1,3,7,21];
export const SRS_DAILY_LIMIT=10;
export function addDays(dateStr,n){
 const [y,m,d]=String(dateStr).split('-').map(Number);
 const dt=new Date(Date.UTC(y,(m||1)-1,d||1));
 dt.setUTCDate(dt.getUTCDate()+n);
 return dt.toISOString().slice(0,10);
}
/* ---------- Saneamento de tipos (localStorage pode vir corrompido) ---------- */
export const isPlainObject=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
/* Número de verdade: aceita número ou string numérica ("10" -> 10), nunca
   devolve string (sem "10"+10="1010"), NaN/Infinity viram o padrão. */
export function toInt(v,fallback=0,min=-Infinity,max=Infinity){
 const n=typeof v==='number'?v:typeof v==='string'&&v.trim()!==''?Number(v):NaN;
 if(!Number.isFinite(n))return fallback;
 return Math.min(max,Math.max(min,Math.trunc(n)));
}
export function isValidDateStr(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const [y,m,d]=v.split('-').map(Number),dt=new Date(Date.UTC(y,m-1,d));
 return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d;
}
export function sanitizeDateList(list,max=400){
 if(!Array.isArray(list))return[];
 return[...new Set(list.filter(isValidDateStr))].sort().slice(-max);
}
/* Id canônico do SRS: a versão digitada do verbo é o mesmo item
   (go-typed -> go). Sem isso o mesmo verbo entra duas vezes na sessão
   e sobe dois estágios; e go-typed nunca resolve na fila (órfão). */
export function canonicalSrsId(id){
 const s=String(id??'').trim();
 return s.replace(/-typed$/,'');
}
const BAD_IDS=new Set(['__proto__','constructor','prototype']);
export function isValidSrsId(id){
 const s=canonicalSrsId(id);
 return s.length>0&&s.length<=200&&!BAD_IDS.has(s)&&!/[\u0000-\u001f\u007f]/.test(s);
}
/* Id de exemplo/produção: "<lição>-ex<índice>" (ex.: present-simple-ex0).
   Resolve a partir de lesson.examples[índice] — ver buildValidSrsIds e
   a integração em missedQuiz; índice fora da lição é órfão e sai no prune. */
export function parseExampleSrsId(id){
 const m=/^(.+)-ex(\d+)$/.exec(canonicalSrsId(id));
 return m?{lessonId:m[1],index:Number(m[2])}:null;
}
export function srsIdKind(id){
 const s=canonicalSrsId(id);
 if(parseExampleSrsId(s))return'example';
 if(s.startsWith('micro-'))return'micro';
 return'item';
}
export function sanitizeSrsEntry(v,todayStr){
 if(!isPlainObject(v))return null;
 const due=isValidDateStr(v.due)?v.due:(isValidDateStr(todayStr)?todayStr:null);
 if(!due)return null;
 return{stage:toInt(v.stage,0,0,SRS_INTERVALS.length-1),due,
  last:isValidDateStr(v.last)?v.last:'',
  lapses:toInt(v.lapses,0,0,100000),reps:toInt(v.reps,0,0,100000)};
}
/* Duas entradas do mesmo item (go + go-typed): fica a leitura conservadora
   — menor estágio, vencimento mais cedo, mais erros — para a duplicidade
   antiga não virar promoção dupla nem esconder um erro recente. */
export function mergeSrsEntries(a,b){
 if(!a)return b;if(!b)return a;
 return{stage:Math.min(a.stage,b.stage),due:a.due<b.due?a.due:b.due,
  last:a.last>b.last?a.last:b.last,lapses:Math.max(a.lapses,b.lapses),
  reps:Math.max(a.reps,b.reps)};
}
/* Mapa SRS saneado: chaves canônicas (duplicadas fundidas), ids inválidos
   e entradas quebradas fora, tipos sempre número/data válida. */
export function sanitizeSrs(srs,todayStr){
 const out={};
 if(!isPlainObject(srs))return out;
 for(const [rawId,v] of Object.entries(srs)){
  if(!isValidSrsId(rawId))continue;
  const entry=sanitizeSrsEntry(v,todayStr);if(!entry)continue;
  const id=canonicalSrsId(rawId);
  out[id]=out[id]?mergeSrsEntries(out[id],entry):entry;
 }
 return out;
}
export function dedupeSrsIds(ids){
 const seen=new Set(),out=[];
 for(const raw of Array.isArray(ids)?ids:[]){
  if(!isValidSrsId(raw))continue;
  const id=canonicalSrsId(raw);
  if(!seen.has(id)){seen.add(id);out.push(id)}
 }
 return out;
}
/* Conjunto completo de ids que a fila consegue resolver hoje: perguntas
   das lições, exemplos de produção, verbos, combinações e micro.
   Só prune com o conjunto completo (todas as lições carregadas);
   conjunto parcial apagaria revisão válida de lição ainda não lida. */
export function buildValidSrsIds({lessons=[],verbs=[],prep=[],micro=[]}={}){
 const valid=new Set();
 const lessonList=Array.isArray(lessons)?lessons:Object.values(isPlainObject(lessons)?lessons:{});
 for(const l of lessonList){
  if(!isPlainObject(l)||!l.id)continue;
  for(const q of [...(Array.isArray(l.guidedPractice)?l.guidedPractice:[]),
                 ...(Array.isArray(l.reviewQuiz)?l.reviewQuiz:[])])
   if(q&&q.id)valid.add(canonicalSrsId(q.id));
  (Array.isArray(l.examples)?l.examples:[]).forEach((e,i)=>valid.add(l.id+'-ex'+i));
 }
 for(const v of Array.isArray(verbs)?verbs:[])if(v&&v.id)valid.add(canonicalSrsId(v.id));
 for(const p of Array.isArray(prep)?prep:[])if(p&&p.id)valid.add(canonicalSrsId(p.id));
 for(const m of Array.isArray(micro)?micro:[])if(m&&m.prompt)valid.add('micro-'+m.prompt);
 return valid;
}
const asValidFn=valid=>typeof valid==='function'?valid
 :id=>(valid instanceof Set?valid:new Set(Array.isArray(valid)?valid:[])).has(id);
/* Remove órfãos (id que não resolve mais) de um mapa id->valor qualquer
   (srs ou wrong), canonizando chaves. Devolve o que saiu para a UI/teste. */
export function pruneIdMap(map,validIds){
 const isValid=asValidFn(validIds),out={},removed=[];
 if(!isPlainObject(map))return{map:out,removed};
 for(const [rawId,v] of Object.entries(map)){
  const id=canonicalSrsId(rawId);
  if(!isValidSrsId(rawId)||!isValid(id)){removed.push(rawId);continue}
  if(id in out&&isPlainObject(out[id])&&isPlainObject(v))out[id]=mergeSrsEntries(out[id],v);
  else if(id in out&&typeof out[id]==='number'&&typeof v==='number')out[id]=Math.max(out[id],v);
  else out[id]=v;
 }
 return{map:out,removed};
}
/* outcome: 'correct' (acerto direto) | 'hard' (acerto na 2ª chance) | 'wrong'.
   Outcome desconhecido não promove: trata como 'hard'. */
export function scheduleSrs(prev,outcome,todayStr){
 const p=sanitizeSrsEntry(prev,todayStr)||{stage:0,lapses:0,reps:0};
 const oc=['correct','hard','wrong'].includes(outcome)?outcome:'hard';
 let stage=p.stage,lapses=p.lapses;
 if(oc==='wrong'){stage=0;lapses++}
 else if(oc==='hard'){/* mantém o estágio, mas volta amanhã (ou hoje se novo) */}
 else stage=Math.min(SRS_INTERVALS.length-1,stage+1);
 const wait=oc==='wrong'?0:oc==='hard'?(stage===0?0:1):SRS_INTERVALS[stage];
 return{stage,due:addDays(todayStr,wait),last:todayStr,lapses,reps:p.reps+1};
}
/* Itens vencidos (due <= hoje), mais atrasados e com mais erros primeiro,
   sem duplicar o mesmo item (go/go-typed). limit corta o lote do dia. */
export function dueIds(srs,todayStr,limit){
 const clean=sanitizeSrs(srs,todayStr);
 const ids=Object.entries(clean)
  .filter(([,v])=>v.due<=todayStr)
  .sort((a,b)=>a[1].due<b[1].due?-1:a[1].due>b[1].due?1:
   (b[1].lapses-a[1].lapses)||(a[0]<b[0]?-1:1))
  .map(([id])=>id);
 return limit===undefined?ids:ids.slice(0,Math.max(0,toInt(limit,0,0)));
}
/* Fila do dia com teto visível: dueTotal é tudo que venceu, batch é o lote
   de hoje (até o teto) e remaining é o que fica para os próximos dias.
   Badge e texto da revisão devem usar estes números, não contar à mão. */
export function srsQueue(srs,todayStr,limit=SRS_DAILY_LIMIT){
 const clean=sanitizeSrs(srs,todayStr);
 const all=Object.values(clean);
 const due=dueIds(clean,todayStr);
 const cap=Math.max(0,toInt(limit,SRS_DAILY_LIMIT,0));
 const future=all.filter(v=>v.due>todayStr).map(v=>v.due).sort();
 return{total:all.length,dueTotal:due.length,batch:due.slice(0,cap),
  batchCount:Math.min(cap,due.length),remaining:Math.max(0,due.length-cap),
  limit:cap,future:future.length,nextDue:future[0]||null};
}
export function srsSummary(srs,todayStr,limit=SRS_DAILY_LIMIT){
 const q=srsQueue(srs,todayStr,limit);
 return{...q,due:q.dueTotal};
}

/* ---------- Correção de produção (escrita e oral) ---------- */
const CONTRACTIONS={
 dont:'do not',doesnt:'does not',didnt:'did not',cant:'cannot',wont:'will not',
 havent:'have not',hasnt:'has not',hadnt:'had not',isnt:'is not',arent:'are not',
 wasnt:'was not',werent:'were not',wouldnt:'would not',couldnt:'could not',
 shouldnt:'should not',mustnt:'must not',im:'i am',ive:'i have',ill:'i will',
 id:'i would',youre:'you are',youve:'you have',youll:'you will',youd:'you would',
 hes:'he is',shes:'she is',its:'it is',were2:'we are',weve:'we have',well:'we will',
 theyre:'they are',theyve:'they have',theyll:'they will',thats:'that is',
 whats:'what is',lets:'let us',aint:'is not',
};
export function normalizeSentence(s){
 return String(s||'').toLowerCase().replace(/[’‘]/g,"'")
  .replace(/n't\b/g,'nt').replace(/'(m|ve|ll|d|re|s)\b/g,'$1').replace(/'/g,'')
  .replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
}
export function sentenceTokens(s){
 const out=[];
 for(const w of normalizeSentence(s).split(' ').filter(Boolean)){
  const exp=CONTRACTIONS[w==='were'?'were2':w];
  if(exp&&!(w==='were'))out.push(...exp.split(' '));
  else if(w==='cannot')out.push('cannot');
  else out.push(w);
 }
 /* "can not" e "cannot" são a mesma resposta */
 const joined=out.join(' ').replace(/\bcan not\b/g,'cannot');
 return joined?joined.split(' '):[];
}
const sameTokens=(a,b)=>a.length===b.length&&a.every((w,i)=>w===b[i]);
function editDistance(a,b){
 const dp=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);
 for(let j=0;j<=b.length;j++)dp[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
  dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
 return dp[a.length][b.length];
}
const AUX=new Set(['am','is','are','was','were','be','been','being','have','has','had',
 'do','does','did','will','would','can','could','should','must','may','might','not','to']);
/* Compara a frase do aluno com a frase-alvo (e variações aceitas).
   Retorna {correct, kind, hint} — kind: ok|spelling|order|missing|extra|word|structure. */
export function checkProduction(attempt,target,accept=[]){
 const got=sentenceTokens(attempt);
 const targets=[target,...accept].filter(Boolean).map(sentenceTokens);
 /* advérbio de tempo no começo ou no fim é variação legítima */
 const TIME=new Set(['yesterday','today','tomorrow','tonight','now']);
 [...targets].forEach(t=>{
  if(TIME.has(t[t.length-1]))targets.push([t[t.length-1],...t.slice(0,-1)]);
  if(TIME.has(t[0]))targets.push([...t.slice(1),t[0]]);
 });
 if(!got.length)return{correct:false,kind:'structure',hint:'Escreva a frase inteira em inglês.'};
 if(targets.some(t=>sameTokens(got,t)))return{correct:true,kind:'ok',hint:''};
 const want=targets[0];
 const bag=a=>{const m={};a.forEach(w=>m[w]=(m[w]||0)+1);return m};
 const gb=bag(got),wb=bag(want);
 const missing=want.filter(w=>{if(gb[w]>0){gb[w]--;return false}return true});
 const gb2=bag(want);
 const extra=got.filter(w=>{if(gb2[w]>0){gb2[w]--;return false}return true});
 if(!missing.length&&!extra.length)
  return{correct:false,kind:'order',hint:'As palavras estão certas, mas a ordem não. Em inglês: sujeito + verbo + resto da frase.'};
 if(missing.length===1&&extra.length===1){
  const [m]=missing,[e]=extra;
  if(e===m+'s'||m===e+'s'||e===m+'es'||m===e+'es'||e===m+'ed'||m===e+'ed'||e===m+'ing'||m===e+'ing')
   return{correct:false,kind:'word',hint:'Confira a forma do verbo: o final da palavra muda com quem faz a ação e com o tempo da frase.'};
  if(editDistance(e,m)<=2||m.startsWith(e)||e.startsWith(m))
   return{correct:false,kind:'spelling',hint:'Você chegou perto: confira a grafia de uma palavra — você escreveu “'+e+'”.'};
  return{correct:false,kind:'word',hint:'Uma palavra não combina com o sentido da frase. Pense no verbo e no tempo da lição.'};
 }
 if(missing.length&&!extra.length){
  if(missing.every(w=>w==='a'||w==='an'||w==='the'))
   return{correct:false,kind:'missing',hint:'Faltou o artigo (a/an/the) antes do substantivo.'};
  const aux=missing.find(w=>AUX.has(w));
  if(aux)return{correct:false,kind:'missing',hint:'Faltou uma palavra de ligação: “'+aux+'”.'};
  return{correct:false,kind:'missing',hint:'Faltou '+(missing.length===1?'uma palavra':'parte')+' da frase. Compare com o comando em português.'};
 }
 if(extra.length&&!missing.length)
  return{correct:false,kind:'extra',hint:'Sobrou '+(extra.length===1?'uma palavra':'palavras')+' na frase: “'+extra[0]+'” não entra aqui.'};
 return{correct:false,kind:'structure',hint:'Compare palavra por palavra com o comando: quem faz a ação, o verbo no tempo certo e o resto da frase.'};
}
/* Fala reconhecida pelo navegador × frase-alvo: aceita contrações e
   pequenas diferenças do reconhecedor, sem fingir precisão de pronúncia. */
export function spokenMatch(transcript,target){
 const got=sentenceTokens(transcript),want=sentenceTokens(target);
 if(!got.length||!want.length)return{score:0,correct:false,near:false};
 const dp=Array.from({length:got.length+1},(_,i)=>[i,...Array(want.length).fill(0)]);
 for(let j=0;j<=want.length;j++)dp[0][j]=j;
 for(let i=1;i<=got.length;i++)for(let j=1;j<=want.length;j++)
  dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(got[i-1]===want[j-1]?0:1));
 const score=1-dp[got.length][want.length]/Math.max(got.length,want.length);
 return{score,correct:score>=0.8,near:score>=0.5};
}

/* ---------- Reportar erro (sem servidor) ---------- */
export function reportText(q){
 const lines=['Verb Lab — acho que há um erro nesta pergunta:'];
 if(q.label)lines.push('Lição: '+q.label);
 if(q.prompt)lines.push('Pergunta: '+q.prompt);
 if(q.full)lines.push('Frase: '+q.full);
 if(q.answer)lines.push('Resposta do app: '+q.answer);
 if(q.pt)lines.push('Tradução: '+q.pt);
 return lines.join('\n');
}

/* ---------- Mapa de níveis (currículo) ---------- */
/* levels: [{id,name,order,desc}] globais; path: [{id,track,level,order,
   prerequisites}] na ordem de estudo recomendada. Trilha futura (vocabulário,
   escuta, leitura) entra como itens novos no path com outro track, reusando
   os mesmos níveis — sem tela vazia: só aparece trilha que tem lição. */
export function pathByLevel(levels,path,track){
 const items=(path||[]).filter(p=>!track||p.track===track)
  .slice().sort((a,b)=>a.order-b.order);
 return (levels||[]).slice().sort((a,b)=>a.order-b.order)
  .map(level=>({level,items:items.filter(p=>p.level===level.id)}))
  .filter(g=>g.items.length);
}
export function levelProgress(levels,path,doneIds,track){
 const done=new Set(doneIds||[]);
 return pathByLevel(levels,path,track).map(({level,items})=>({
  level,items,total:items.length,
  done:items.filter(p=>done.has(p.id)).length,
  next:items.find(p=>!done.has(p.id))||null,
 }));
}
/* Nível atual = nível da próxima lição não concluída na ordem recomendada.
   Tudo concluído: último nível, com next=null. */
export function currentLevel(levels,path,doneIds,track){
 const prog=levelProgress(levels,path,doneIds,track);
 if(!prog.length)return null;
 return prog.find(g=>g.next)||prog[prog.length-1];
}
export function nextInPath(path,doneIds,track){
 const done=new Set(doneIds||[]);
 const items=(path||[]).filter(p=>!track||p.track===track)
  .slice().sort((a,b)=>a.order-b.order);
 return items.find(p=>!done.has(p.id))||items[0]||null;
}

/* ---------- Conclusão, prática e economia honesta ---------- */
/* Regras (uma fonte só, testável):
   - Lição conclui só no quiz da lição (mode 'lesson') com desempenho
     mínimo proporcional: pelo menos 2/3 dos acertos (4/6, 3/4, 4/5).
     Errar tudo (0/6) NÃO conclui, mas conta como prática do dia.
   - Estudar, prática guiada, escrever e falar contam como prática
     (sequência e dia praticado), nunca concluem sozinhos e nunca
     sobrescrevem o melhor placar nem uma conclusão já feita.
   - XP: acerto direto vale 10, na 2ª chance vale 5. O mesmo item só
     rende XP uma vez por dia (repetir rende 0, mas continua prática e
     SRS). Teto de 100 XP por sessão de quiz e de 200 XP por dia.
   - Meta diária ajustável de 10 a 100 XP, de 5 em 5 (padrão 20).
   XP só vem de acerto: errar tudo não cumpre a meta de XP, mas o dia
   conta como praticado para a sequência. */
export const COMPLETION_RATIO=2/3;
export const XP_FIRST_TRY=10;
export const XP_SECOND_TRY=5;
export const XP_SESSION_CAP=100;
export const XP_DAILY_CAP=200;
export const DAILY_GOAL_DEFAULT=20;
export const DAILY_GOAL_MIN=10;
export const DAILY_GOAL_MAX=100;
export const DAILY_GOAL_STEP=5;
/* Sequência tolerante: 1 moedinha a cada 20 XP ganhos (XP já tem trava
   anti-farm e tetos), congelamento custa 5 moedinhas, estoque máximo 2.
   O congelamento cobre dias faltados inteiros; se o buraco é maior que o
   estoque, nada é gasto e a sequência recomeça — sem punição escondida. */
export const COIN_PER_XP=20;
export const FREEZE_PRICE=5;
export const FREEZE_MAX=2;
export function coinEarn(xp,watermark){
 const total=toInt(xp,0,0),mark=Math.min(toInt(watermark,0,0),total);
 const coins=Math.floor((total-mark)/COIN_PER_XP);
 return{coins,watermark:mark+coins*COIN_PER_XP};
}
export function freezePlan(lastPractice,todayStr,freezes){
 if(!isValidDateStr(lastPractice)||!isValidDateStr(todayStr))return[];
 const stock=Math.min(toInt(freezes,0,0),FREEZE_MAX);
 if(!stock||lastPractice>=addDays(todayStr,-1))return[];
 const missed=[];let d=addDays(lastPractice,1);
 while(d<todayStr){missed.push(d);d=addDays(d,1)}
 return missed.length<=stock?missed:[];
}
export const COMPLETING_MODES=['lesson'];
export const PRACTICE_MODES=['lesson','guided','write','speak','study','keep','missed','future','daily','review'];
export function completionThreshold(total){
 const t=toInt(total,0,0);
 return t>0?Math.ceil(t*COMPLETION_RATIO):0;
}
export function meetsCompletion(score,total){
 const t=toInt(total,0,0),s=toInt(score,0,0,t||undefined);
 return t>0&&s>=completionThreshold(t);
}
export function evaluateAttempt({mode='lesson',score=0,total=0}={}){
 const t=toInt(total,0,0),s=t>0?toInt(score,0,0,t):0;
 const practiced=t>0||mode==='study';
 return{mode,score:s,total:t,threshold:completionThreshold(t),
  completed:practiced&&COMPLETING_MODES.includes(mode)&&meetsCompletion(s,t),
  practiced,countsAsPractice:practiced};
}
export function parseScore(v){
 if(isPlainObject(v)){
  const total=toInt(v.total,0,0);
  return total>0?{score:toInt(v.score,0,0,total),total}:null;
 }
 const m=/^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(String(v??''));
 if(!m)return null;
 const total=Number(m[2]);
 return total>0?{score:Math.min(Number(m[1]),total),total}:null;
}
export const formatScore=(score,total)=>toInt(score,0,0)+' / '+toInt(total,0,0);
/* Melhor placar: maior proporção; empate, mais acertos. Nunca rebaixa. */
export function mergeBestScore(a,b){
 const pa=parseScore(a),pb=parseScore(b);
 if(!pa)return pb;if(!pb)return pa;
 const ra=pa.score/pa.total,rb=pb.score/pb.total;
 if(rb!==ra)return rb>ra?pb:pa;
 return pb.score>pa.score?pb:pa;
}
export function emptyLessonProgress(){
 return{studied:false,completed:false,bestScore:0,bestTotal:0,
  lastScore:0,lastTotal:0,lastDate:'',completedDate:'',
  attempts:0,guidedAttempts:0,productionAttempts:0,studyCount:0};
}
export function sanitizeLessonProgress(v){
 const p=emptyLessonProgress();
 if(v===true){p.completed=true;return p}
 if(!isPlainObject(v))return p;
 p.studied=v.studied===true;
 p.completed=v.completed===true;
 p.bestTotal=toInt(v.bestTotal,0,0,1000);
 p.bestScore=p.bestTotal?toInt(v.bestScore,0,0,p.bestTotal):0;
 p.lastTotal=toInt(v.lastTotal,0,0,1000);
 p.lastScore=p.lastTotal?toInt(v.lastScore,0,0,p.lastTotal):0;
 p.lastDate=isValidDateStr(v.lastDate)?v.lastDate:'';
 p.completedDate=isValidDateStr(v.completedDate)?v.completedDate:'';
 p.attempts=toInt(v.attempts,0,0,100000);
 p.guidedAttempts=toInt(v.guidedAttempts,0,0,100000);
 p.productionAttempts=toInt(v.productionAttempts,0,0,100000);
 p.studyCount=toInt(v.studyCount,0,0,100000);
 return p;
}
/* Registra uma tentativa na lição sem perder o que já foi conquistado:
   conclusão é permanente, melhor placar só sobe, e guiada/produção/estudo
   só somam prática. Devolve {progress, evaluation}. */
export function recordLessonAttempt(prev,{mode='lesson',score=0,total=0,date=''}={}){
 const p=sanitizeLessonProgress(prev);
 const ev=evaluateAttempt({mode,score,total});
 if(!ev.practiced)return{progress:p,evaluation:ev};
 if(isValidDateStr(date))p.lastDate=date;
 if(mode==='study'){p.studied=true;p.studyCount++}
 else if(mode==='guided')p.guidedAttempts++;
 else if(mode==='write'||mode==='speak')p.productionAttempts++;
 else if(mode==='lesson'){
  p.attempts++;p.lastScore=ev.score;p.lastTotal=ev.total;
  const best=mergeBestScore(
   p.bestTotal?{score:p.bestScore,total:p.bestTotal}:null,
   {score:ev.score,total:ev.total});
  p.bestScore=best.score;p.bestTotal=best.total;
  if(ev.completed&&!p.completed){
   p.completed=true;
   if(isValidDateStr(date))p.completedDate=date;
  }
 }
 return{progress:p,evaluation:ev};
}
export function clampDailyGoal(v){
 const n=typeof v==='number'?v:typeof v==='string'&&v.trim()!==''?Number(v):NaN;
 if(!Number.isFinite(n))return DAILY_GOAL_DEFAULT;
 const stepped=Math.round(n/DAILY_GOAL_STEP)*DAILY_GOAL_STEP;
 return Math.min(DAILY_GOAL_MAX,Math.max(DAILY_GOAL_MIN,stepped));
}
/* Decisão de XP de um acerto, sem efeito colateral. reason explica o 0:
   'repeat-item' (já rendeu hoje), 'daily-cap', 'session-cap', 'no-xp'. */
export function xpAwardDecision({base,firstTry=true,itemId=null,
 earnedItemIds=[],dailyXp=0,sessionXp=null}={}){
 const wanted=Math.min(XP_FIRST_TRY,
  Math.max(0,toInt(base,firstTry?XP_FIRST_TRY:XP_SECOND_TRY,0)));
 const id=itemId?canonicalSrsId(itemId):null;
 const earned=new Set(dedupeSrsIds(
  earnedItemIds instanceof Set?[...earnedItemIds]:earnedItemIds));
 if(wanted<=0)return{gained:0,wanted,reason:'no-xp'};
 if(id&&earned.has(id))return{gained:0,wanted,reason:'repeat-item'};
 const dailyLeft=Math.max(0,XP_DAILY_CAP-toInt(dailyXp,0,0));
 if(dailyLeft<=0)return{gained:0,wanted,reason:'daily-cap'};
 const sessionLeft=sessionXp===null||sessionXp===undefined
  ?Infinity:Math.max(0,XP_SESSION_CAP-toInt(sessionXp,0,0));
 if(sessionLeft<=0)return{gained:0,wanted,reason:'session-cap'};
 const gained=Math.min(wanted,dailyLeft,sessionLeft);
 return{gained,wanted,
  reason:gained<wanted?(dailyLeft<=sessionLeft?'daily-cap':'session-cap'):'ok'};
}
/* Sequência derivável dos dias praticados: corrida que termina hoje ou
   ontem. Dia faltado quebra a corrida (sem tolerância inventada aqui:
   janela de tolerância é decisão de produto, não desta lógica). */
export function streakFromDays(days,todayStr){
 const set=new Set(sanitizeDateList(days));
 let cursor=set.has(todayStr)?todayStr:addDays(todayStr,-1);
 if(!set.has(cursor))return 0;
 let n=0;
 while(set.has(cursor)){n++;cursor=addDays(cursor,-1)}
 return n;
}
/* Se há sequência N terminando em `last`, esses N dias foram praticados:
   repõe os dias que o espelho antigo (v36/v40) não guardava. */
export function practicedDaysWithStreak(days,last,streak){
 const out=new Set(sanitizeDateList(days));
 const n=Math.min(toInt(streak,0,0),400);
 if(isValidDateStr(last)&&n>0)
  for(let i=0;i<n;i++)out.add(addDays(last,-i));
 if(isValidDateStr(last))out.add(last);
 return[...out].sort().slice(-400);
}
