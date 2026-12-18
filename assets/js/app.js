import {$,esc,toast,openDialog,closeDialog,trapDialogTab} from './utils.js?v=30';
import {D,loadData,loadAllLessons} from './data.js?v=30';
import {S,save,setPref,recordStudy,pruneSrs,resetProgress,setDailyGoal,progressSummary,exportProgress,importProgress,buyFreeze,last7Days} from './store.js?v=30';
import {speak,playDialogue} from './speech.js?v=30';
import * as V from './views.js?v=30';
import * as Q from './quiz.js?v=30';
import * as X from './extras.js?v=30';
const TS=[1,1.15,1.35,1.6,2];let tsIdx=Math.max(0,TS.indexOf(parseFloat(S.ts)||1));
let verbQ='',verbCat='Todos',lessonQ='',deferredInstall=null,lastFocus=null;
function applyPrefs(){document.documentElement.dataset.theme=S.theme||'auto';
 document.documentElement.dataset.transparency=S.transparency||'auto';
 document.documentElement.dataset.ts=String(TS[tsIdx]);
 document.documentElement.style.setProperty('--ts',TS[tsIdx]);
 document.documentElement.style.setProperty('--space',S.spacing==='roomy'?1.25:1)}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e});
function optionsPage(){const seg=(name,opts,cur)=>`<div class="seg" role="group" aria-label="${name}">${opts.map(([v,l])=>
 `<button data-action="pref" data-key="${name}" data-value="${v}" aria-pressed="${cur===v}">${l}</button>`).join('')}</div>`;
 return `<h1>Opções</h1><section class="card">
 <div class="option-row"><div><h2>Dificuldade das perguntas</h2><p class="muted">Não muda o nível do currículo.</p></div>
 ${seg('level',[['basic','Começando'],['intermediate','Construindo'],['advanced','Avançado']],S.level)}</div>
 <div class="option-row"><div><h2>Meta de XP por dia</h2><p class="muted">Hoje: ${progressSummary().dailyXp} de ${progressSummary().dailyGoal} XP.</p></div>
 <div class="seg" role="group" aria-label="Meta de XP por dia">${[10,20,30,50,80,100].map(v=>
  `<button data-action="goal" data-value="${v}" aria-pressed="${progressSummary().dailyGoal===v}">${v} XP</button>`).join('')}</div></div>
 <div class="option-row"><div><h2>Tamanho do texto</h2><p class="muted">Também fica no topo: A− e A+.</p></div>
 <div class="seg"><button data-action="ts-down">A− menor</button><button data-action="ts-up">A+ maior</button><button data-action="ts-reset">Tamanho normal</button></div></div>
 <div class="option-row"><div><h2>Tema</h2></div>${seg('theme',[['auto','Automático'],['light','Claro'],['dark','Escuro'],['contrast','Alto contraste']],S.theme)}</div>
 <div class="option-row"><div><h2>Espaçamento</h2></div>${seg('spacing',[['normal','Normal'],['roomy','Amplo']],S.spacing||'normal')}</div>
 </section>
 <section class="card mt-1"><h2>Sequência tolerante</h2>
 <p class="week-dots" role="img" aria-label="Últimos 7 dias: ${last7Days().filter(d=>d.practiced).length} com prática">${last7Days().map(d=>`<span class="day-dot${d.practiced?' on':''}${d.isToday?' today':''}" title="${d.label}"></span>`).join('')}</p>
 <p>Nos últimos 7 dias você praticou em <strong>${last7Days().filter(d=>d.practiced).length}</strong>. O último quadrado é hoje.</p>
 <p class="muted">Você ganha 1 moedinha a cada 20 XP. Um congelamento custa ${progressSummary().freezePrice} moedinhas, você guarda no máximo ${progressSummary().freezeMax}, e ele é usado sozinho num dia que você não estudar — viagem, cansaço, imprevisto — sem quebrar a sequência. Se faltar mais dias do que você tem guardado, nada é gasto e a sequência recomeça.</p>
 <p>Moedinhas: <strong>${progressSummary().coins}</strong> • Congelamentos guardados: <strong>${progressSummary().freezes} de ${progressSummary().freezeMax}</strong></p>
 <div class="actions"><button class="btn-primary" data-action="buy-freeze" ${progressSummary().coins<progressSummary().freezePrice||progressSummary().freezes>=progressSummary().freezeMax?'disabled':''}>Comprar congelamento por ${progressSummary().freezePrice} moedinhas</button></div></section>
 <section class="card mt-1"><h2>Para professores</h2>
 <p class="muted">Monte um link que abre o app já nas áreas escolhidas.</p>
 ${[['pres','Presente'],['past','Passado'],['part','Particípio'],['prep','Combinações']].map(([id,n])=>
  `<label class="check-row"><input class="check-input" type="checkbox" id="cl_${id}" checked> ${n}</label>`).join('')}
 <div class="actions"><button class="btn-primary" data-action="copy-class-link">Copiar link da turma</button></div></section>
 <section class="card mt-1"><h2>App e dados</h2>
 <div class="actions">
 ${deferredInstall?'<button class="btn-primary" data-action="install">Instalar o app</button>':''}
 <a class="btn-soft" href="#/ajuda">Ajuda e guia</a>
 <button class="btn-soft" data-action="export-progress">Exportar progresso</button>
 <label class="btn-soft" for="importFile">Importar progresso</label>
 <input id="importFile" type="file" accept="application/json,.json" hidden>
 <button class="btn-soft" data-action="reset">Apagar meu progresso</button></div>
 <p class="muted">Verb Lab • estudo livre e não comercial • progresso salvo só neste aparelho.</p></section>`}
const PAGE_TITLES={explorar:'Explorar',inicio:'Início',licoes:'Lições',licao:'Lição',verbos:'Verbos',dia:'Verbos de hoje',
 erros:'Revisar',opcoes:'Opções',tabela:'Tabela de irregulares',ajuda:'Ajuda e guia',phrasal:'Phrasal verbs',vocab:'Vocabulário por tema',escuta:'Escuta'};
async function route({focus=false}={}){const h=(location.hash||'#/inicio').replace(/^#\//,'');const [page,a,b]=h.split('/');
 const main=$('main');const nav={inicio:'inicio',licoes:'licoes',licao:'licoes',explorar:'explorar',verbos:'explorar',dia:'explorar',erros:'erros',opcoes:'opcoes',tabela:'explorar',ajuda:'opcoes',phrasal:'explorar',vocab:'explorar',escuta:'explorar'}[page];
 document.querySelectorAll('[data-nav]').forEach(x=>{
  if(x.dataset.nav===nav)x.setAttribute('aria-current','page');
  else x.removeAttribute('aria-current')});
 document.title=(PAGE_TITLES[page]?PAGE_TITLES[page]+' • ':'')+'Verb Lab';
 try{
  if(page==='inicio'||page==='')main.innerHTML=V.home();
  else if(page==='licoes'){main.innerHTML=V.lessonsPage(lessonQ);
   const inp=$('lessonSearch');inp.addEventListener('input',()=>{lessonQ=inp.value;const pos=inp.selectionStart;route().then(()=>{const n=$('lessonSearch');n.focus();n.setSelectionRange(pos,pos)})})}
  else if(page==='licao'){main.innerHTML='<div class="loading">Carregando lição…</div>';
   main.innerHTML=await V.lessonPage(a)}
  else if(page==='explorar')main.innerHTML=V.explorePage();
  else if(page==='verbos'){main.innerHTML=V.verbsPage(verbQ,verbCat);
   const inp=$('verbSearch');inp.addEventListener('input',()=>{verbQ=inp.value;const pos=inp.selectionStart;route().then(()=>{const n=$('verbSearch');n.focus();n.setSelectionRange(pos,pos)})})}
  else if(page==='dia')main.innerHTML=V.dailyPage(a||'pres',parseInt(b||'0',10)||0);
  else if(page==='erros')main.innerHTML=V.errorsPage();
  else if(page==='tabela')main.innerHTML=V.chartPage();
  else if(page==='phrasal')main.innerHTML=a?X.phrasalGroupPage(a):X.phrasalPage();
  else if(page==='vocab')main.innerHTML=a?X.vocabThemePage(a):X.vocabPage();
  else if(page==='escuta')main.innerHTML=a?X.listeningDialoguePage(a):X.listeningPage();
  else if(page==='ajuda')main.innerHTML=V.helpPage();
  else if(page==='opcoes')main.innerHTML=optionsPage();
  else main.innerHTML=V.home();
 }catch(e){main.innerHTML=`<section class="card"><h1>Não consegui carregar</h1><p>Confira a internet e tente de novo.</p><div class="actions"><button class="btn-primary" data-action="retry-route">Tentar de novo</button></div></section>`}
 V.header();window.scrollTo(0,0);
 if(focus)main.focus({preventScroll:true})}
function openSheet(html){const wasInside=$('sheet').contains(document.activeElement);
 $('sheetBody').innerHTML=html;
 const prev=openDialog($('sheet'),$('sheetTitle')||$('sheetDialog'));
 if(!wasInside)lastFocus=prev}
function closeSheet(){closeDialog($('sheet'),lastFocus)}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-action]');if(!el)return;
 const a=el.dataset.action;
 if(a==='skip-to-main')$('main').focus({preventScroll:true});
 else if(a==='retry-route')route({focus:true});
 else if(a==='buy-freeze'){const r=buyFreeze();
  toast(r.ok?'Congelamento guardado. Ele cobre um dia sem estudar.'
   :r.reason==='full'?'Você já tem o máximo de congelamentos guardados.'
   :'Moedinhas insuficientes: um congelamento custa 5.');route()}
 else if(a==='goal'){const r=setDailyGoal(parseInt(el.dataset.value,10));
  toast('Meta de hoje: '+r.goal+' XP');route()}
 else if(a==='speak')speak(el.dataset.text,el,1);
 else if(a==='speak-slow')speak(el.dataset.text,el,.35);
 else if(a==='play-dialogue')playDialogue(el.dataset.id,el,1,el.dataset.text);
 else if(a==='play-dialogue-slow')playDialogue(el.dataset.id,el,.7,el.dataset.text);
 else if(a==='ts-reset'){tsIdx=0;setPref('ts',1);applyPrefs();toast('Texto em 100%')}
 else if(a==='ts-up'||a==='ts-down'){tsIdx=Math.min(TS.length-1,Math.max(0,tsIdx+(a==='ts-up'?1:-1)));setPref('ts',TS[tsIdx]);applyPrefs();toast('Texto em '+Math.round(TS[tsIdx]*100)+'%')}
 else if(a==='keep')Q.startQuiz(await Q.keepQuiz(),{mode:'keep',done:()=>route({focus:true})});
 else if(a==='quiz-lesson')Q.startQuiz(await Q.lessonQuiz(el.dataset.id),{mode:'lesson',form:el.dataset.id,done:()=>route({focus:true})});
 else if(a==='quiz-guided')Q.startQuiz(await Q.lessonQuiz(el.dataset.id,'guided'),{mode:'guided',form:el.dataset.id,done:()=>route({focus:true})});
 else if(a==='quiz-missed')Q.startQuiz(await Q.missedQuiz(),{mode:'missed',done:()=>route({focus:true})});
 else if(a==='quiz-future')Q.startQuiz(await Q.missedQuiz('future'),{mode:'future',done:()=>route({focus:true})});
 else if(a==='quiz-write')Q.startQuiz(await Q.productionQuiz(el.dataset.id),{mode:'write',form:el.dataset.id,format:'write',done:()=>route({focus:true})});
 else if(a==='quiz-speak')Q.startQuiz(await Q.productionQuiz(el.dataset.id),{mode:'speak',form:el.dataset.id,format:'speak',done:()=>route({focus:true})});
 else if(a==='speak-answer')Q.speakAnswer();
 else if(a==='speak-write')Q.speakWrite();
 else if(a==='report-share')Q.reportShare();
 else if(a==='report-copy')Q.reportCopy();
 else if(a==='quiz-phrasal')Q.startQuiz(X.phrasalQuiz(el.dataset.id),{mode:'phrasal',form:el.dataset.id,done:()=>route({focus:true})});
 else if(a==='quiz-vocab')Q.startQuiz(X.vocabQuiz(el.dataset.id),{mode:'vocab',form:el.dataset.id,done:()=>route({focus:true})});
 else if(a==='quiz-listening')Q.startQuiz(X.listeningQuiz(el.dataset.id),{mode:'listening',form:el.dataset.id,done:()=>route({focus:true})});
 else if(a==='quiz-daily'){const tab=el.dataset.tab;Q.startQuiz(Q.verbQuestions(V.dailyRound(tab),tab),{mode:'daily',form:tab,done:()=>route({focus:true})})}
 else if(a==='new-round'){V.newRound(el.dataset.tab);location.hash='#/dia/'+el.dataset.tab+'/0';route();toast('Novos verbos!')}
 else if(a==='answer')Q.answer(parseInt(el.dataset.i,10));
 else if(a==='submit-typed')Q.submitTyped();
 else if(a==='build-word')Q.buildWord(parseInt(el.dataset.i,10));
 else if(a==='build-remove')Q.buildRemove(parseInt(el.dataset.pos,10));
 else if(a==='study-lesson'){recordStudy(el.dataset.id);V.header();
  const s=$('lessonStudy');if(s){s.scrollIntoView({behavior:'smooth',block:'start'});s.focus({preventScroll:true})}}
 else if(a==='build-undo')Q.buildUndo();
 else if(a==='submit-build')Q.submitBuild();
 else if(a==='listen-show')Q.listenShow();
 else if(a==='next-q')Q.next();
 else if(a==='report-q')Q.report();
 else if(a==='quit-quiz')Q.quit();
 else if(a==='finish-quiz')Q.close();
 else if(a==='reveal'){const p=$('reveal-'+el.dataset.i);p.hidden=!p.hidden;el.setAttribute('aria-expanded',String(!p.hidden))}
 else if(a==='verb-cat'){verbCat=el.dataset.cat;route()}
 else if(a==='verb'||a==='verb-prev'||a==='verb-next'){let i=D.verbs.findIndex(v=>v.id===el.dataset.id);
  if(a==='verb-prev')i=(i-1+D.verbs.length)%D.verbs.length;if(a==='verb-next')i=(i+1)%D.verbs.length;
  openSheet(V.verbSheet(D.verbs[i]))}
 else if(a==='close-sheet'||a==='close-sheet-link')closeSheet();
 else if(a==='welcome-level'){S.level=el.dataset.level;S.tabs={basic:['pres','past'],intermediate:['pres','past','prep'],advanced:['pres','past','part','prep']}[S.level];
  S.keep=false;save();closeSheet();
  toast('Dificuldade: '+({basic:'Começando',intermediate:'Construindo',advanced:'Avançado'}[S.level]));route()}
 else if(a==='pref'){const k=el.dataset.key,v=el.dataset.value;
  if(k==='level'){S.level=v;save()}else if(k==='noConfetti'){S.noConfetti=v==='true';setPref('noConfetti',v)}
  else setPref(k,v);applyPrefs();route()}
 else if(a==='print')print();
 else if(a==='install'&&deferredInstall){deferredInstall.prompt();deferredInstall=null}
 else if(a==='copy-class-link'){const t=['pres','past','part','prep'].filter(id=>$('cl_'+id)?.checked);
  if(!t.length)return toast('Escolha pelo menos uma área');
  const url=location.origin+location.pathname+'?tabs='+t.join(',');
  navigator.clipboard?.writeText(url).then(()=>toast('Link copiado!'),()=>toast(url))}
 else if(a==='export-progress'){const blob=new Blob([exportProgress()],{type:'application/json'});
  const aEl=document.createElement('a');aEl.href=URL.createObjectURL(blob);
  aEl.download='verb-lab-progresso.json';aEl.click();URL.revokeObjectURL(aEl.href);
  toast('Progresso exportado. Guarde o arquivo.')}
 else if(a==='reset'){if(confirm('Apagar XP, sequência e escolhas deste aparelho?')){resetProgress();location.reload()}}
});
document.addEventListener('keydown',e=>{
 if(trapDialogTab(e))return;
 if(Q.buildKey(e))return;
 if(e.key==='Enter'&&e.target.id==='typed')Q.submitTyped();
 if(e.key==='Escape'){if(!$('quiz').hidden)Q.quit();else if(!$('sheet').hidden)closeSheet()}});
$('sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
addEventListener('hashchange',()=>route({focus:true}));
let saveWarned=false;
addEventListener('verb-lab-save-failed',()=>{if(!saveWarned){saveWarned=true;
 toast('Não consegui salvar o progresso neste aparelho. Libere espaço ou saia do modo privado.')}});
document.addEventListener('change',async e=>{
 if(e.target.id!=='importFile'||!e.target.files?.[0])return;
 const r=importProgress(await e.target.files[0].text());
 toast(r.ok?'Progresso importado.':r.error);
 if(r.ok)location.reload();
});
(async()=>{applyPrefs();
 /* Estado síncrono no cabeçalho: sem flash de 0 XP. Badge só após o prune. */
 V.header(false);
 if('serviceWorker' in navigator&&location.protocol.startsWith('http'))
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});
 const tabs=new URLSearchParams(location.search).get('tabs');
 if(tabs){const a=tabs.split(',').filter(t=>['pres','past','part','prep'].includes(t));
  if(a.length){S.tabs=a;save();location.hash='#/dia/'+a[0]}}
 try{await loadData();
  await route();window.__verbLabBooted=true;
  loadAllLessons().then(()=>{pruneSrs(Q.validSrsIds());V.header()}).catch(()=>{});
 }catch(e){$('main').innerHTML=`<section class="card"><h1>Não consegui carregar os dados</h1><p>Confira a internet e tente de novo.</p><div class="actions"><button class="btn-primary" data-action="retry-route">Tentar de novo</button></div></section>`}
})();
