/* Regressão da integração final (quiz/app/views/utils/data).
   Uso: node tests/regression-integration.js
   Cada teste é nomeado pelo P0 da bateria rigorosa que ele protege.
   Importa com ?v=24, igual ao navegador, para compartilhar a instância de D. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const json=p=>JSON.parse(read(p));
let passed=0,failed=0;const failures=[];
async function test(name,fn){
 try{await fn();passed++;console.log('ok - '+name)}
 catch(e){failed++;failures.push(name+': '+e.message);
  console.log('FAIL - '+name+'\n  '+e.message)}
}
function ok(cond,label=''){if(!cond)throw new Error(label||'condição falsa')}
function eq(actual,expected,label=''){
 if(JSON.stringify(actual)!==JSON.stringify(expected))
  throw new Error(label+' esperado '+JSON.stringify(expected)+', veio '+JSON.stringify(actual));
}

const {D}=await import('../assets/js/data.js?v=24');
D.verbs=json('data/verbs.json');D.prep=json('data/prep.json');
D.alt=json('data/alt-forms.json');D.brTips=json('data/br-tips.json');
D.pron=json('data/pronunciation.json');D.micro=json('data/micro-keep.json');
D.curriculum=json('data/curriculum.json');
for(const f of fs.readdirSync(path.join(ROOT,'data/lessons')))
 D.lessons[f.replace('.json','')]=json('data/lessons/'+f);
const Q=await import('../assets/js/quiz.js');
const V=await import('../assets/js/views.js');
const quizSrc=read('assets/js/quiz.js'),appSrc=read('assets/js/app.js'),
 viewsSrc=read('assets/js/views.js'),utilsSrc=read('assets/js/utils.js'),
 dataSrc=read('assets/js/data.js'),speechSrc=read('assets/js/speech.js');

await test('P0-1 verbQuestions: 115 verbos × presente/passado/particípio nunca punem a forma certa',()=>{
 eq(D.verbs.length,115,'verbos');
 for(const v of D.verbs)for(const tab of['pres','past','part']){
  const expected=tab==='pres'?v.third:tab==='past'?v.past:v.part;
  for(const kind of['mc','typed']){
   const q=Q.verbQuestion(v,tab,kind);
   eq(q.answer,expected,v.base+'/'+tab);
   ok(q.accept.includes(expected),v.base+'/'+tab+' accept sem a certa');
   ok(q.prompt.includes(v.base)&&q.prompt.includes(v.pt),v.base+' prompt sem base/tradução');
   ok(!/^I ___/.test(q.prompt),v.base+'/'+tab+' voltou ao molde I ___');
   eq(q.id,v.id+'-'+tab,'SRS precisa voltar na forma praticada');
   if(kind==='mc'){
    ok(q.options.includes(expected),v.base+'/'+tab+' opção certa ausente');
    ok(q.options.length>=3,v.base+'/'+tab+' opções de menos');
    eq(new Set(q.options).size,q.options.length,'opções duplicadas');
    for(const o of q.options)if(o!==expected)
     ok(!q.accept.includes(o),v.base+'/'+tab+' distrator também aceito: '+o);
   }
  }
 }
 const have=Q.verbQuestion(D.verbs.find(v=>v.base==='have'),'pres','mc');
 ok(have.prompt.includes('he/she/it')&&have.answer==='has','have presente');
 const bePast=Q.verbQuestion(D.verbs.find(v=>v.base==='be'),'past','typed');
 ok(bePast.accept.includes('was')&&bePast.accept.includes('were'),'be passado aceita was/were');
 const bePres=Q.verbQuestion(D.verbs.find(v=>v.base==='be'),'pres','mc');
 eq(bePres.answer,'is','be presente');
});

await test('P0-1/P0-2 prep: sinônimo fora dos distratores e aceito na resposta',()=>{
 for(const p of D.prep){
  const q=Q.verbQuestion(p,'prep','mc');
  ok(q.prompt.includes('___'),p.id+' sem lacuna');
  ok(q.options.includes(p.base),p.id+' sem a certa');
  for(const synId of p.synonyms||[]){
   const syn=D.prep.find(x=>x.id===synId);
   ok(!q.options.includes(syn.base),p.id+' distrator sinônimo '+syn.base);
   ok(q.accept.includes(syn.base),p.id+' sinônimo não aceito');
  }
 }
 const lookAfter=Q.verbQuestion(D.prep.find(p=>p.id==='look_after'),'prep','mc');
 ok(!lookAfter.options.includes('take care of'),'look after × take care of juntos');
});

await test('P0-4 hintFor usa a dica específica e aposenta a regex que ensinava errado',()=>{
 const q={format:'mc',prompt:'The pizza is ___ (make).',answer:'made',
  hint:'Voz passiva: depois de is vem o particípio.',pt:'A pizza é feita.'};
 eq(Q.hintFor(q,'making'),q.hint,'dica específica primeiro');
 const noHint=Q.hintFor({format:'mc',prompt:'The pizza is ___ (make).',answer:'made',pt:'A pizza é feita.'},'making');
 ok(!/-ing/.test(noHint),'regex antiga ensinava -ing depois de is: '+noHint);
 ok(!quizSrc.includes('em ação em andamento o verbo ganha'),'regex aposentada continua no código');
});

await test('P0-4 dica sem áudio da frase completa antes da 2ª tentativa',()=>{
 const hintBlock=quizSrc.slice(quizSrc.indexOf("if(q.tries<2)"),quizSrc.indexOf("recordSrs(q.id,'wrong')"));
 ok(!hintBlock.includes('speaker('),'dica ainda traz áudio da resposta');
 ok(hintBlock.includes('feedback try'),'dica visível ausente');
});

await test('P0-4/P1 enviar vazio tem feedback visível e anunciado, sem gastar tentativa',()=>{
 ok(quizSrc.includes("emptyFeedback('Monte a frase"),'montar vazio silencioso');
 ok(quizSrc.includes('Resposta vazia.'),'feedback de vazio ausente');
 ok(quizSrc.includes("announce('Resposta vazia. '"),'vazio não anunciado');
 const submit=quizSrc.slice(quizSrc.indexOf('export function submitTyped'),quizSrc.indexOf('export function speakWrite'));
 ok(submit.indexOf('emptyFeedback')<submit.indexOf('handle('),'vazio precisa barrar antes do handle');
});

await test('P1 lixo não recebe “chegou perto”; grafia quase certa recebe',()=>{
 ok(!Q.isNearMiss('asdf123!!!','works'),'lixo virou quase');
 ok(!Q.isNearMiss('xyz','works'),'lixo curto virou quase');
 ok(Q.isNearMiss('wroks','works')||Q.isNearMiss('work','works'),'grafia próxima não reconhecida');
 const hint=Q.hintFor({format:'typed',prompt:'She ___ here.',answer:'works',pt:'Ela trabalha aqui.'},'asdf123!!!');
 ok(!hint.includes('chegou perto'),'dica elogiou lixo: '+hint);
});

await test('P0-5 produção escrita aceita acceptFull e variantes reais',()=>{
 ok(Q.checkWritten("I'm going to call you later",
  {full:"I'll call you later.",acceptFull:["I'm going to call you later."]}).correct,'going to recusado');
 ok(Q.checkWritten('I work in a bank',
  {full:'I work at a bank.',acceptFull:['I work in a bank.']}).correct,'acceptFull ignorado');
 ok(Q.checkWritten("we're at home",{full:'We are at home.'}).correct,"we're ≠ we are");
 ok(!Q.checkWritten('we were at home',{full:"We're at home."}).correct,"were aceito como we're");
 ok(Q.checkWritten("he's finished",{full:'He has finished.'}).correct,"he's como has recusado");
 ok(Q.checkWritten("he's tired",{full:'He is tired.'}).correct,"he's como is recusado");
 ok(Q.checkWritten("it's finished",{full:'It has finished.'}).correct,"it's como has recusado");
 ok(Q.checkWritten("I'd finished",{full:'I had finished.'}).correct,"I'd como had recusado");
 ok(Q.checkWritten("I'd go",{full:'I would go.'}).correct,"I'd como would recusado");
});

await test('P0-6 produção escrita/oral nunca aprova negação invertida',()=>{
 const affirm={full:'I have seen that movie.',acceptFull:[]};
 ok(!Q.checkWritten('I have not seen that movie',affirm).correct,'escrita aprovou negação inserida');
 ok(!Q.spokenAnswerMatch('I have not seen that movie',affirm).correct,'oral aprovou negação inserida');
 const neg={full:"She doesn't work here.",acceptFull:[]};
 ok(!Q.checkWritten('She does work here',neg).correct,'escrita aprovou negação removida');
 ok(!Q.spokenAnswerMatch('She does work here',neg).correct,'oral aprovou negação removida');
 ok(Q.spokenAnswerMatch("She doesn't work here",neg).correct,'oral recusou a frase certa');
 ok(Q.spokenAnswerMatch('I have seen that movie',affirm).correct,'oral recusou afirmativa certa');
 /* varredura: inserir not nas frases reais nunca pode aprovar */
 let checked=0;
 for(const l of Object.values(D.lessons))
  for(const q of[...l.guidedPractice,...l.reviewQuiz]){
   if(!q.full||Q.isNegated(q.full))continue;
   const words=q.full.replace(/[.!?]$/,'').split(/\s+/);
   if(words.length<3)continue;
   const inverted=[words[0],words[1],'not',...words.slice(2)].join(' ');
   ok(!Q.spokenAnswerMatch(inverted,{full:q.full,acceptFull:q.acceptFull||[]}).correct,
    'oral aprovou negação invertida em: '+q.full);
   checked++;
  }
 ok(checked>100,'varredura de negação pequena demais: '+checked);
});

await test('P0-6 oral não aprova troca de sentido por palavra crítica',()=>{
 ok(!Q.spokenAnswerMatch('I will go tomorrow',{full:'I will go today.'}).correct,'today→tomorrow aprovado');
 ok(!Q.spokenAnswerMatch('She can swim very well',{full:'She could swim very well.'}).correct,'could→can aprovado');
});

await test('P0-5 micro e exemplos repassam hint/accept/acceptFull',()=>{
 ok(quizSrc.includes('acceptFull:m.acceptFull')&&quizSrc.includes('hint:m.hint'),'micro perde campos');
 ok(quizSrc.includes('acceptFull:e.acceptFull'),'exemplo perde acceptFull');
 ok(quizSrc.includes('acceptFull:q.acceptFull')&&quizSrc.includes('hint:q.hint'),'pergunta perde campos');
});

await test('P0-7 missedQuiz resolve exemplos e verbo+aba; prune com conjunto completo',()=>{
 ok(quizSrc.includes('parseExampleSrsId'),'exemplo não resolvido');
 ok(quizSrc.includes('pruneSrs(validSrsIds())'),'prune sem conjunto completo');
 ok(quizSrc.includes("srsQueueToday().batch"),'fila sem lote do dia');
 const valid=Q.validSrsIds();
 ok(valid.has('present-simple-ex0'),'exemplo fora do conjunto válido');
 ok(valid.has('go-past')&&valid.has('go-pres'),'verbo+aba fora do conjunto válido');
 ok(valid.has('look_after'),'prep fora do conjunto válido');
});

await test('P0-10/P0-11 progresso: finishAttempt em todos os modos, recordStudy, meta e reset',()=>{
 ok(quizSrc.includes('finishAttempt({formId,mode,score,total:quiz.length})'),'finishAttempt não cobre os modos');
 ok(!quizSrc.includes('S.lessonsDone[formId]=true'),'conclusão manual sem critério continua');
 ok(appSrc.includes('recordStudy(el.dataset.id)'),'estudar não registra');
 ok(appSrc.includes('setDailyGoal(')&&appSrc.includes('data-action="goal"'),'meta não ajustável na UI');
 ok(appSrc.includes('resetProgress()')&&!appSrc.includes('localStorage.clear'),'reset ainda apaga a origem');
 ok(quizSrc.includes('sessionId')&&quizSrc.includes('awardXp({itemId:q.id'),'XP sem sessão/item');
 ok(quizSrc.includes('XP_REASON')&&quizSrc.includes('award.gained'),'gained/reason não mostrados');
 ok(!quizSrc.includes('gainXp('),'gainXp antigo continua');
});

await test('P1 um só conceito visível de nível; contadores de uma fonte só',()=>{
 ok(appSrc.includes('Dificuldade das perguntas'),'opções ainda chamam dificuldade de nível');
 ok(!viewsSrc.includes('Nv '),'XP ainda vira Nv');
 ok(!quizSrc.includes('próximo nível'),'marco de pontos ainda é nível');
 ok(viewsSrc.includes('progressSummary()'),'views recalculam contadores');
 ok(appSrc.includes('V.header(false)'),'abertura pode piscar 0 XP/badge órfão');
});

await test('P0-13/P0-15 confiança: sem autoteste, sem protótipo, sem style inline',()=>{
 for(const[src,name]of[[quizSrc,'quiz'],[appSrc,'app'],[viewsSrc,'views'],[utilsSrc,'utils'],[dataSrc,'data']]){
  ok(!src.includes('style='),name+'.js ainda tem style=');
  ok(!src.includes('selftest')&&!src.includes('Autoteste'),name+'.js ainda expõe autoteste');
  ok(!src.includes('test=1'),name+'.js ainda tem gatilho ?test=1');
  ok(!src.includes('protótipo'),name+'.js ainda diz protótipo');
 }
 ok(!quizSrc.includes('qbar'),'qbar removido do HTML continua no quiz');
 ok(quizSrc.includes("$('qProgress')")&&quizSrc.includes('bar.value='),'barra do quiz não usa #qProgress.value');
 ok(viewsSrc.includes('progressBar('),'barras das views sem <progress>');
});

await test('P0-14 acessibilidade dinâmica: skip, aria-current, trap/inert/foco',()=>{
 ok(appSrc.includes("a==='skip-to-main'")&&appSrc.includes("$('main').focus"),'skip não foca o main');
 ok(appSrc.includes("setAttribute('aria-current','page')")&&appSrc.includes("removeAttribute('aria-current')"),
  'aria-current não é page/removido');
 ok(utilsSrc.includes('el.inert=open')&&utilsSrc.includes('dataset.dialogOpen'),'inert/data-dialog-open ausentes');
 ok(utilsSrc.includes('trapDialogTab')&&appSrc.includes('trapDialogTab(e)'),'trap de Tab não ligado');
 ok(quizSrc.includes('openDialog($(\'quiz\')')&&quizSrc.includes('closeDialog($(\'quiz\'),lastFocus)'),
  'quiz sem diálogo gerenciado');
 ok(appSrc.includes('openDialog($(\'sheet\')')&&appSrc.includes('closeDialog($(\'sheet\'),lastFocus)'),
  'sheet sem diálogo gerenciado');
 ok(appSrc.includes('document.title='),'título por rota ausente');
 ok(viewsSrc.includes('tabindex="0" role="region"'),'tabela sem rolagem por teclado');
 ok(quizSrc.includes('focusBankOrSubmit'),'montar frase pode jogar foco no body');
 ok(!quizSrc.includes('role="alert"'),'feedback duplica anúncio com role=alert');
});

await test('P0-3/P0-16..20 views: também-correto, pronForForm, legenda, estudada × concluída',()=>{
 ok(viewsSrc.includes("e.kind==='also-correct'")&&viewsSrc.includes('Também correto'),'also-correct sem rótulo');
 const alsoBlock=viewsSrc.slice(viewsSrc.indexOf("e.kind==='also-correct'"),viewsSrc.indexOf("acc('Não confunda'"));
 ok(!alsoBlock.split(':`<p><strong>')[0].includes('wrong-line'),'also-correct com classe de erro');
 ok(viewsSrc.includes('pronForForm(v.base,form)'),'ficha sem pronúncia por forma');
 ok(speechSrc.includes('pronLegend()')&&speechSrc.includes('Como ler a pronúncia')&&viewsSrc.includes('pronLegendHtml()')&&quizSrc.includes('pronLegendHtml()'),'legenda ausente');
 ok(viewsSrc.includes('Estudada — pratique para concluir'),'estudada/concluída confundidas');
 ok(viewsSrc.includes('em 5 passos'),'Ajuda ainda diz 4 passos');
 const read=D.verbs.find(v=>v.base==='read');
 const sheet=V.verbSheet(read);
 ok(sheet.includes('RÉD')&&sheet.includes('RÍID'),'ficha do read sem RÍID/RÉD: '+sheet.slice(0,200));
 ok(sheet.includes('Como ler a pronúncia'),'ficha sem legenda');
});

await test('P0-14 diálogo simulado: inert liga/desliga e foco volta',async()=>{
 /* DOM mínimo para exercitar openDialog/closeDialog/trapDialogTab de verdade */
 const mkEl=id=>({id,hidden:true,inert:false,dataset:{},children:[],
  focus(){globalThis.document.activeElement=this},
  querySelector(){return null},querySelectorAll(){return[]},contains(){return false}});
 const els={topbar:mkEl('topbar'),main:mkEl('main'),tabbar:mkEl('tabbar'),dlg:mkEl('dlg')};
 els.dlg.hidden=true;
 const opener=mkEl('opener');
 globalThis.document={activeElement:opener,body:{dataset:{}},
  getElementById:id=>els[id]||null,contains:()=>true};
 const U=await import('../assets/js/utils.js?dom-test');
 const prev=U.openDialog(els.dlg,els.dlg);
 eq(prev,opener,'openDialog não devolve quem abriu');
 ok(els.topbar.inert&&els.main.inert&&els.tabbar.inert,'fundo sem inert');
 eq(globalThis.document.body.dataset.dialogOpen,'true','sem data-dialog-open');
 ok(!els.dlg.hidden,'diálogo continua hidden');
 U.closeDialog(els.dlg,prev);
 ok(!els.topbar.inert&&els.dlg.hidden,'fechar não desfaz inert/hidden');
 eq(globalThis.document.activeElement,opener,'foco não voltou');
 delete globalThis.document;
});

console.log('\n'+passed+' passed, '+failed+' failed');
if(failed){console.log(failures.join('\n'));process.exit(1)}
