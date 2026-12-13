/* Regressão Batch 2 + lógica do Batch 3 (progresso e economia).
   Executável com Node: node tests/regression-progress-economy.js
   Cada teste é nomeado pelo P0 da bateria rigorosa que ele protege. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as study from '../assets/js/study.js';

const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const pad=n=>String(n).padStart(2,'0');
const now=new Date();
const TODAY=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
const YESTERDAY=study.addDays(TODAY,-1);
const daysAgo=n=>study.addDays(TODAY,-n);

let passed=0,failed=0;
const failures=[];
async function test(name,fn){
 try{await fn();passed++;console.log('ok - '+name)}
 catch(e){failed++;failures.push(name+': '+e.message);
  console.log('FAIL - '+name+'\n  '+e.message)}
}
function eq(actual,expected,label=''){
 const a=JSON.stringify(actual),b=JSON.stringify(expected);
 if(a!==b)throw new Error(label+' esperado '+b+', veio '+a);
}
function ok(cond,label=''){if(!cond)throw new Error(label||'condição falsa')}

class FakeStorage{
 constructor(seed={}){this.map=new Map(Object.entries(seed))}
 get length(){return this.map.size}
 key(i){return [...this.map.keys()][i]??null}
 getItem(k){return this.map.has(k)?this.map.get(k):null}
 setItem(k,v){this.map.set(String(k),String(v))}
 removeItem(k){this.map.delete(k)}
}
/* seed: {prefixo:{chave:valor}} — objeto vira JSON, string fica crua. */
function seedStorage(groups){
 const flat={};
 for(const [prefix,entries] of Object.entries(groups))
  for(const [k,v] of Object.entries(entries))
   flat[prefix+k]=typeof v==='string'?v:JSON.stringify(v);
 return new FakeStorage(flat);
}
let caseNo=0;
async function loadStore(local,session=new FakeStorage()){
 globalThis.localStorage=local;
 globalThis.sessionStorage=session;
 return import('../assets/js/store.js?case='+(++caseNo));
}
const V41='verb-lab-v41-',V36='verb-lab-v36-',V40='verb-lab-v40-';

/* ---------------- P0-7: fila SRS sem órfãos ---------------- */
await test('P0-7 go-typed canoniza para go e não duplica na fila',()=>{
 eq(study.canonicalSrsId('go-typed'),'go');
 eq(study.dedupeSrsIds(['go','go-typed','have-typed'] ),['go','have']);
 const srs={'go-typed':{stage:1,due:TODAY,lapses:0,reps:1},
  go:{stage:0,due:TODAY,lapses:2,reps:3}};
 eq(study.dueIds(srs,TODAY),['go'],'fila sem duplicar');
 const clean=study.sanitizeSrs(srs,TODAY);
 eq(Object.keys(clean),['go']);
 eq(clean.go.stage,0,'merge conservador: menor estágio');
 eq(clean.go.lapses,2,'merge conservador: mais erros');
});
await test('P0-7 id de exemplo resolve pelo conteúdo real e órfão sai no prune',async()=>{
 const lessons=fs.readdirSync(path.join(ROOT,'data/lessons'))
  .filter(f=>f.endsWith('.json'))
  .map(f=>JSON.parse(fs.readFileSync(path.join(ROOT,'data/lessons',f),'utf8')));
 const verbs=JSON.parse(fs.readFileSync(path.join(ROOT,'data/verbs.json'),'utf8'));
 const prep=JSON.parse(fs.readFileSync(path.join(ROOT,'data/prep.json'),'utf8'));
 const micro=JSON.parse(fs.readFileSync(path.join(ROOT,'data/micro-keep.json'),'utf8'));
 const valid=study.buildValidSrsIds({lessons,verbs,prep,micro});
 ok(valid.has('present-simple-ex0'),'exemplo de produção resolve');
 ok(valid.has('go')&&valid.has('micro-'+micro[0].prompt),'verbo e micro resolvem');
 ok(!valid.has('present-simple-ex999'),'índice fora da lição não resolve');
 eq(study.parseExampleSrsId('present-simple-ex0'),
  {lessonId:'present-simple',index:0});
 const local=seedStorage({[V41]:{
  srs:{'present-simple-ex0':{stage:0,due:TODAY,lapses:1,reps:0},
   'present-simple-ex999':{stage:0,due:TODAY,lapses:1,reps:0},
   'lixo-inexistente':{stage:0,due:TODAY,lapses:1,reps:0}},
  wrong:{'lixo-inexistente':2,'present-simple-ex0':1}}});
 const store=await loadStore(local);
 const r=store.pruneSrs(valid);
 eq(r.removed.sort(),['lixo-inexistente','present-simple-ex999']);
 eq(r.removedWrong,['lixo-inexistente']);
 eq(r.dueTotal,1,'só o exemplo válido continua vencido');
 eq(store.progressSummary().srsDueTotal,1);
});
await test('P0-7 badge e fila zeram quando só há órfãos',async()=>{
 const local=seedStorage({[V41]:{
  srs:{'orfao-1':{stage:0,due:TODAY,lapses:3,reps:0}},
  wrong:{'orfao-1':3}}});
 const store=await loadStore(local);
 eq(store.progressSummary().srsDueTotal,1,'antes do prune conta');
 const r=store.pruneSrs(new Set(['go','have']));
 eq(r.dueTotal,0);eq(r.batchCount,0);eq(r.remaining,0);
 eq(store.progressSummary().srsDueTotal,0,'badge zera');
 eq(store.srsQueueToday().batch,[],'fila zera');
});
await test('P0-7 mesmo item não sobe dois estágios na mesma sessão',async()=>{
 const store=await loadStore(new FakeStorage());
 const a=store.recordSrs('go','correct');
 eq(a.entry.stage,1);
 const b=store.recordSrs('go-typed','correct');
 eq(b.duplicate,true);eq(b.entry.stage,1,'segunda vez não sobe');
 const c=store.recordSrs('go','wrong');
 eq(c.duplicate,true);eq(store.S.srs.go.lapses,0,'nem conta de novo');
 eq(store.S.wrong.go,undefined);
});
await test('P0-7 teto diário visível: total vencido, lote de hoje e resto',()=>{
 const srs={};
 for(let i=0;i<47;i++)srs['item-'+i]={stage:0,due:daysAgo(i%5),lapses:i,reps:0};
 const q=study.srsQueue(srs,TODAY);
 eq(q.dueTotal,47);eq(q.batchCount,10);eq(q.remaining,37);eq(q.limit,10);
 eq(study.srsSummary(srs,TODAY).due,47,'compat: due é o total vencido');
 eq(study.dueIds(srs,TODAY,10).length,10);
});

/* ---------------- P0-8: rollback-e-volta ---------------- */
await test('P0-8 rollback legado: sequência 9 preservada, erro apagado não ressuscita',async()=>{
 const local=seedStorage({
  [V41]:{last:daysAgo(11),streak:'2',xp:'100',level:'basic',
   wrong:{apagado:3,velho:1},seen:{},done:{date:daysAgo(11),scores:{}},
   'lessons-done':{'present-simple':true}},
  [V36]:{last:YESTERDAY,streak:'9',xp:'250',level:'intermediate',
   wrong:{novo:1},seen:{[YESTERDAY+'_past-simple_seen']:true},
   done:{date:YESTERDAY,scores:{'past-simple':'5 / 6'}}},
 });
 const store=await loadStore(local);
 eq(store.S.streak,9,'sequência 9 não vira 0');
 eq(store.S.last,YESTERDAY);
 eq(store.S.xp,250);
 eq(store.S.wrong,{novo:1},'erro apagado no rollback não volta');
 eq(store.S.level,'intermediate','nível da fonte recente');
 eq(store.isLessonCompleted('past-simple'),true,'conclusão do rollback entra');
 eq(store.isLessonCompleted('present-simple'),true,'conclusão v41 preservada');
 eq(store.isLessonStudied('past-simple'),true,'estudada derivada de seen');
 ok(store.S.practicedDays.includes(YESTERDAY),'dia praticado reposto');
});
await test('P0-8 rollback com assinatura: espelho alterado vence campo a campo',async()=>{
 const local=seedStorage({
  [V41]:{last:YESTERDAY,streak:'9',xp:'200',level:'basic',
   wrong:{go:2},seen:{},done:{date:YESTERDAY,scores:{}}},
 });
 const session=new FakeStorage();
 let store=await loadStore(local,session);
 store.save(); /* estabelece a assinatura do núcleo espelhado */
 /* app antigo (v36) durante o rollback: acerta go, ganha XP, sobe nível */
 local.setItem(V36+'wrong',JSON.stringify({}));
 local.setItem(V36+'xp','210');
 local.setItem(V36+'last',TODAY);
 local.setItem(V36+'streak','10');
 local.setItem(V36+'level','advanced');
 store=await loadStore(local,new FakeStorage());
 eq(store.S.wrong,{},'erro apagado no rollback não ressuscita');
 eq(store.S.xp,210);eq(store.S.streak,10);eq(store.S.last,TODAY);
 eq(store.S.level,'advanced');
 eq(store.progressSummary().practicedToday,true);
});
await test('P0-8 v41 mais novo vence espelho velho sem ressuscitar erro',async()=>{
 const local=seedStorage({
  [V41]:{last:TODAY,streak:'3',xp:'300',level:'basic',
   wrong:{},seen:{},done:{date:TODAY,scores:{'present-simple':'6 / 6'}}},
  [V36]:{last:daysAgo(5),streak:'3',xp:'200',level:'basic',
   wrong:{go:4},seen:{},done:{date:daysAgo(5),scores:{}}},
 });
 const store=await loadStore(local);
 eq(store.S.wrong,{},'erro velho do espelho não volta');
 eq(store.S.xp,300);eq(store.S.streak,3);
 eq(store.isLessonCompleted('present-simple'),true);
});

await test('P0-8 rollback para v40 e preferências espelhadas também vencem',async()=>{
 const local=seedStorage({[V41]:{last:TODAY,streak:'2',xp:'50',level:'basic',
  wrong:{go:1},seen:{},done:{date:TODAY,scores:{}},tabs:['pres'],theme:'light'}});
 let store=await loadStore(local);
 store.save();
 local.setItem(V40+'wrong','{}');
 local.setItem(V40+'xp','60');
 local.setItem(V36+'tabs',JSON.stringify(['past','part']));
 local.setItem(V36+'theme','dark');
 store=await loadStore(local,new FakeStorage());
 eq(store.S.wrong,{});eq(store.S.xp,60);
 eq(store.S.tabs,['past','part']);eq(store.S.theme,'dark');
});

/* ---------------- P0-9: corrupção parcial e reset seletivo ---------------- */
await test('P0-9 localStorage parcialmente corrompido não quebra a home',async()=>{
 const local=seedStorage({
  [V41]:{xp:'abc',streak:'7',last:YESTERDAY,level:'expert',tabs:'pres',
   theme:'123',seen:'[]',done:'"texto"','lessons-done':'[1,2]',
   daily:{date:TODAY,xp:'10',goal:'abc',earnedItemIds:'go',practiceCount:'2'},
   'practiced-days':'"ontem"',
   srs:{go:{stage:'x',due:'lixo',lapses:'2',reps:null},quebrado:'texto'},
   wrong:{go:'2',have:-1,see:'x'}},
  [V36]:{xp:'120'},
 });
 const store=await loadStore(local);
 const sum=store.progressSummary(); /* home lê daqui: não pode lançar */
 eq(typeof store.S.daily.xp,'number');
 eq(store.S.daily.xp,10,'daily.xp string vira número');
 eq(store.S.xp,120,'XP válido do espelho vence o corrompido');
 eq(store.S.streak,8,'XP de hoje + sequência de ontem = 8, sem somar de novo');
 eq(store.S.last,TODAY);eq(store.S.level,'basic');eq(store.S.tabs,null);
 eq(store.S.done.scores,{});eq(store.S.lessonsDone,{});
 eq(store.S.wrong,{go:2});
 eq(store.S.srs.go,{stage:0,due:TODAY,last:'',lapses:2,reps:0});
 eq(sum.dailyGoal,20,'meta corrompida volta ao padrão');
 const r=store.gainXp(10,{itemId:'have'});
 eq(r.dailyXp,20,'10+10=20, nunca "1010"');
 eq(typeof r.dailyXp,'number');
 eq(store.S.streak,8,'prática seguinte no mesmo dia não soma sequência');
});
await test('P0-9 JSON totalmente inválido também é saneado',async()=>{
 const local=seedStorage({[V41]:{daily:'{quebrado',srs:'[',wrong:'{',
  'lesson-progress':'42','practiced-days':'{"a":1}'}});
 const store=await loadStore(local);
 eq(store.progressSummary().xp,0);
 eq(store.S.srs,{});eq(store.S.practicedDays,[]);
});
await test('P0-9 apagar progresso só remove chaves verb-lab-*',async()=>{
 const local=seedStorage({[V41]:{xp:'500',wrong:{go:1}},
  [V36]:{xp:'500'},'outro-projeto-':{progresso:'intacto'}});
 const session=seedStorage({[V36]:{round:'x'},'outro-':{round:'y'}});
 const store=await loadStore(local,session);
 const {removed}=store.resetProgress();
 ok(removed.length>0&&removed.every(k=>k.startsWith('verb-lab-')),
  'só verb-lab-*: '+removed.join(','));
 eq(local.getItem('outro-projeto-progresso'),'intacto','vizinho intacto');
 eq(session.getItem('outro-round'),'y');
 eq(store.S.xp,0);eq(store.progressSummary().srsDueTotal,0);
});

/* ---------------- P0-10: conclusão e prática ---------------- */
await test('P0-10 critério de conclusão proporcional (>=2/3)',()=>{
 eq(study.completionThreshold(6),4);
 eq(study.completionThreshold(4),3);
 eq(study.completionThreshold(5),4);
 eq(study.evaluateAttempt({mode:'lesson',score:0,total:6}).completed,false);
 eq(study.evaluateAttempt({mode:'lesson',score:3,total:6}).completed,false);
 eq(study.evaluateAttempt({mode:'lesson',score:4,total:6}).completed,true);
 eq(study.evaluateAttempt({mode:'guided',score:4,total:4}).completed,false);
 eq(study.evaluateAttempt({mode:'write',score:5,total:5}).completed,false);
 eq(study.evaluateAttempt({mode:'speak',score:5,total:5}).completed,false);
});
await test('P0-10 errar tudo (0/6) conta prática e sequência, sem concluir',async()=>{
 const store=await loadStore(new FakeStorage());
 const r=store.finishAttempt({formId:'present-simple',mode:'lesson',score:0,total:6});
 eq(r.completed,false);eq(r.practiced,true);eq(r.threshold,4);
 eq(store.isLessonCompleted('present-simple'),false);
 eq(store.S.streak,1,'sequência conta mesmo errando tudo');
 eq(store.progressSummary().practicedToday,true);
 eq(store.S.done.scores['present-simple'],'0 / 6');
});
await test('P0-10 guiada/escrever/falar não sobrescrevem placar nem conclusão',async()=>{
 const store=await loadStore(new FakeStorage());
 let r=store.finishAttempt({formId:'past-simple',mode:'guided',score:4,total:4});
 eq(r.completed,false,'guiada perfeita não conclui');
 eq(store.S.done.scores['past-simple'],undefined,'guiada não grava placar');
 r=store.finishAttempt({formId:'past-simple',mode:'lesson',score:6,total:6});
 eq(r.completed,true);eq(r.newlyCompleted,true);
 r=store.finishAttempt({formId:'past-simple',mode:'guided',score:0,total:4});
 eq(r.completed,true,'conclusão preservada');
 eq(r.bestScore,6,'melhor placar preservado');
 eq(store.S.done.scores['past-simple'],'6 / 6');
 r=store.finishAttempt({formId:'past-simple',mode:'write',score:0,total:5});
 eq(r.completed,true);eq(store.lessonState('past-simple').productionAttempts,1);
 r=store.finishAttempt({formId:'past-simple',mode:'lesson',score:2,total:6});
 eq(r.completed,true,'quiz fraco depois não desconclui');
 eq(r.bestScore,6,'melhor placar não rebaixa');
 eq(store.S.done.scores['past-simple'],'6 / 6','placar do dia é o melhor');
});
await test('P0-10 aba de verbos do dia grava placar sem concluir lição',async()=>{
 const store=await loadStore(new FakeStorage());
 const r=store.finishAttempt({formId:'pres',mode:'daily',score:5,total:6});
 eq(r.completed,false);eq(r.lessonId,null);
 eq(store.S.done.scores.pres,'5 / 6');eq(store.S.lessonsDone,{});
 eq(store.S.streak,1);
});
await test('P0-10 estudar conta prática e marca estudada, sem concluir',async()=>{
 const store=await loadStore(new FakeStorage());
 const r=store.recordStudy('present-continuous');
 eq(r.studied,true);eq(r.completed,false);eq(r.streak,1);
 eq(store.isLessonStudied('present-continuous'),true);
 eq(store.isLessonCompleted('present-continuous'),false);
 const r2=store.recordStudy('present-continuous');
 eq(r2.streak,1,'mesmo dia não soma sequência de novo');
 eq(store.lessonState('present-continuous').studyCount,2);
});

/* ---------------- Batch 3: economia honesta ---------------- */
await test('P0-11 anti-farm: mesmo item só rende XP uma vez por dia',async()=>{
 const store=await loadStore(new FakeStorage());
 eq(store.awardXp({itemId:'go',sessionId:'s1'}).gained,10);
 const repeat=store.awardXp({itemId:'go-typed',sessionId:'s1'});
 eq(repeat.gained,0);eq(repeat.reason,'repeat-item');
 eq(store.awardXp({itemId:'have',firstTry:false,sessionId:'s1'}).gained,5,
  '2ª chance vale 5');
 eq(store.S.daily.xp,15);eq(store.S.xp,15);
 eq(store.progressSummary().practicedToday,true,'repetir continua prática');
});
await test('P0-11 anti-farm: teto por sessão e por dia, mesmo recarregando',async()=>{
 const local=new FakeStorage(),session=new FakeStorage();
 let store=await loadStore(local,session);
 for(let i=0;i<10;i++)
  eq(store.awardXp({itemId:'item-'+i,sessionId:'s1'}).gained,10);
 const capped=store.awardXp({itemId:'item-10',sessionId:'s1'});
 eq(capped.gained,0);eq(capped.reason,'session-cap');
 eq(store.S.daily.xp,100);
 store=await loadStore(local,session); /* recarregar não zera a trava */
 eq(store.awardXp({itemId:'item-11',sessionId:'s1'}).reason,'session-cap');
 for(let i=10;i<20;i++)
  store.awardXp({itemId:'item-'+i,sessionId:'s2'});
 eq(store.S.daily.xp,200,'teto diário');
 const daily=store.awardXp({itemId:'item-99',sessionId:'s3'});
 eq(daily.gained,0);eq(daily.reason,'daily-cap');
 eq(store.S.xp,200);
});
await test('P0-11 meta diária ajustável com limites sãos e persistida',async()=>{
 const local=new FakeStorage();
 let store=await loadStore(local);
 eq(store.setDailyGoal(7).goal,10,'mínimo 10');
 eq(store.setDailyGoal(33).goal,35,'de 5 em 5');
 eq(store.setDailyGoal(500).goal,100,'máximo 100');
 eq(store.setDailyGoal('abc').goal,20,'inválida volta ao padrão');
 store.setDailyGoal(35);
 store=await loadStore(local,new FakeStorage());
 eq(store.S.dailyGoal,35,'meta persiste entre aberturas');
 eq(store.progressSummary().dailyGoal,35);
});
await test('P0-11 meta cumprida avisa uma vez; contadores batem',async()=>{
 const store=await loadStore(new FakeStorage());
 eq(store.awardXp({itemId:'a',sessionId:'s'}).goalJustMet,false);
 eq(store.awardXp({itemId:'b',sessionId:'s'}).goalJustMet,true,'20 XP = meta');
 eq(store.awardXp({itemId:'c',sessionId:'s'}).goalJustMet,false,'não repete');
 const sum=store.progressSummary();
 eq(sum.xp,store.S.xp);eq(sum.dailyXp,store.S.daily.xp);
 eq(sum.goalMet,true);eq(sum.goalRemaining,0);
 eq(sum.xpLevel,1);eq(sum.xpInLevel,30);eq(sum.xpToNextLevel,70);
 eq(sum.streak,1);
});
await test('P0-11 sequência: prática de qualquer tipo conta; falta quebra',async()=>{
 const local=seedStorage({[V41]:{last:daysAgo(3),streak:'5',xp:'50',
  'practiced-days':[daysAgo(7),daysAgo(6),daysAgo(5),daysAgo(4),daysAgo(3)]}});
 const store=await loadStore(local);
 eq(store.S.streak,0,'faltou dia: sequência zera na abertura');
 const r=store.recordPractice('write');
 eq(r.streak,1,'escrever conta como prática');
 eq(store.recordPractice('speak').streak,1,'falar no mesmo dia não soma');
 eq(study.streakFromDays([daysAgo(2),YESTERDAY],TODAY),2);
});

console.log('\n'+passed+' passaram, '+failed+' falharam');
if(failed){console.log(failures.join('\n'));process.exit(1)}
