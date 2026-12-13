import {$,esc,toast,announce} from './utils.js?v=10';
import {D,loadData,loadAllLessons} from './data.js?v=10';
import {S,save,setPref,levelName} from './store.js?v=10';
import {speak} from './speech.js?v=10';
import * as V from './views.js?v=10';
import * as Q from './quiz.js?v=10';
const TS=[1,1.15,1.35,1.6,2];let tsIdx=Math.max(0,TS.indexOf(parseFloat(S.ts)||1));
let verbQ='',verbCat='Todos',lessonQ='',deferredInstall=null,lastFocus=null;
function applyPrefs(){document.documentElement.dataset.theme=S.theme||'auto';
 document.documentElement.dataset.transparency=S.transparency||'auto';
 document.documentElement.style.setProperty('--ts',TS[tsIdx]);
 document.documentElement.style.setProperty('--space',S.spacing==='roomy'?1.25:1)}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e});
function optionsPage(){const seg=(name,opts,cur)=>`<div class="seg" role="group" aria-label="${name}">${opts.map(([v,l])=>
 `<button data-action="pref" data-key="${name}" data-value="${v}" aria-pressed="${cur===v}">${l}</button>`).join('')}</div>`;
 return `<h1>Opções</h1><section class="card">
 <div class="option-row"><div><h2>Nível</h2><p class="muted">Ajusta a dificuldade das perguntas.</p></div>
 ${seg('level',[['basic','Começando'],['intermediate','Construindo'],['advanced','Avançado']],S.level)}</div>
 <div class="option-row"><div><h2>Tamanho do texto</h2><p class="muted">Também fica no topo: A− e A+.</p></div>
 <div class="seg"><button data-action="ts-down">A− menor</button><button data-action="ts-up">A+ maior</button><button data-action="ts-reset">Tamanho normal</button></div></div>
 <div class="option-row"><div><h2>Tema</h2></div>${seg('theme',[['auto','Automático'],['light','Claro'],['dark','Escuro'],['contrast','Alto contraste']],S.theme)}</div>
 <div class="option-row"><div><h2>Fundo das telas</h2><p class="muted">Reduza se o fundo transparente atrapalhar a leitura.</p></div>
 ${seg('transparency',[['auto','Automático'],['reduced','Mais sólido']],S.transparency)}</div>
 <div class="option-row"><div><h2>Espaçamento</h2></div>${seg('spacing',[['normal','Normal'],['roomy','Amplo']],S.spacing||'normal')}</div>
 <div class="option-row"><div><h2>Confete ao terminar</h2></div>${seg('noConfetti',[['false','Ligado'],['true','Desligado']],String(S.noConfetti))}</div>
 </section>
 <section class="card" style="margin-top:1rem"><h2>Para professores</h2>
 <p class="muted">Monte um link que abre o app já nas áreas escolhidas.</p>
 ${[['pres','Presente'],['past','Passado'],['part','Particípio'],['prep','Combinações']].map(([id,n])=>
  `<label style="display:flex;gap:.8rem;align-items:center;min-height:56px;font-weight:800"><input type="checkbox" id="cl_${id}" checked style="width:28px;height:28px"> ${n}</label>`).join('')}
 <div class="actions"><button class="btn-primary" data-action="copy-class-link">Copiar link da turma</button></div></section>
 <section class="card" style="margin-top:1rem"><h2>App e dados</h2>
 <div class="actions">
 ${deferredInstall?'<button class="btn-primary" data-action="install">Instalar o app</button>':''}
 <a class="btn-soft" href="#/ajuda">Ajuda e guia</a>
 <button class="btn-soft" data-action="selftest">Autoteste do conteúdo</button>
 <button class="btn-soft" data-action="reset">Apagar meu progresso</button></div>
 <p class="muted">Verb Lab v41 (protótipo overhaul) • estudo livre e não comercial • progresso salvo só neste aparelho.</p></section>`}
async function route(){const h=(location.hash||'#/inicio').replace(/^#\//,'');const [page,a,b]=h.split('/');
 const main=$('main');document.querySelectorAll('[data-nav]').forEach(x=>
  x.toggleAttribute('aria-current',x.dataset.nav===({inicio:'inicio',licoes:'licoes',licao:'licoes',verbos:'verbos',dia:'verbos',erros:'erros',opcoes:'opcoes',tabela:'verbos',ajuda:'opcoes'}[page]||'')));
 try{
  if(page==='inicio'||page==='')main.innerHTML=V.home();
  else if(page==='licoes'){main.innerHTML=V.lessonsPage(lessonQ);
   const inp=$('lessonSearch');inp.addEventListener('input',()=>{lessonQ=inp.value;const pos=inp.selectionStart;route().then(()=>{const n=$('lessonSearch');n.focus();n.setSelectionRange(pos,pos)})})}
  else if(page==='licao'){main.innerHTML='<div class="loading">Carregando lição…</div>';main.innerHTML=await V.lessonPage(a);save()}
  else if(page==='verbos'){main.innerHTML=V.verbsPage(verbQ,verbCat);
   const inp=$('verbSearch');inp.addEventListener('input',()=>{verbQ=inp.value;const pos=inp.selectionStart;route().then(()=>{const n=$('verbSearch');n.focus();n.setSelectionRange(pos,pos)})})}
  else if(page==='dia')main.innerHTML=V.dailyPage(a||'pres',parseInt(b||'0',10)||0);
  else if(page==='erros')main.innerHTML=V.errorsPage();
  else if(page==='tabela')main.innerHTML=V.chartPage();
  else if(page==='ajuda')main.innerHTML=V.helpPage();
  else if(page==='opcoes')main.innerHTML=optionsPage();
  else main.innerHTML=V.home();
 }catch(e){main.innerHTML=`<section class="card"><h1>Não consegui carregar</h1><p>Abra o app por um servidor (GitHub Pages ou localhost). Erro: ${esc(e.message)}</p></section>`}
 V.header();window.scrollTo(0,0)}
function openSheet(html){lastFocus=document.activeElement;$('sheetBody').innerHTML=html;$('sheet').hidden=false;$('sheet').style.display='flex';
 $('sheet').querySelector('button')?.focus()}
function closeSheet(){$('sheet').hidden=true;$('sheet').style.display='none';lastFocus?.focus?.()}
async function selftest(){await loadAllLessons();let bad=0,total=0;
 for(const l of Object.values(D.lessons))for(const q of [...l.guidedPractice,...l.reviewQuiz]){total++;
  if(!q.prompt?.includes('___')||!q.options?.includes(q.answer))bad++}
 toast(bad?`Autoteste: ${bad} problema(s) em ${total} perguntas`:`Autoteste OK: ${total} perguntas`)}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-action]');if(!el)return;
 const a=el.dataset.action;
 if(a==='speak')speak(el.dataset.text,el,1);
 else if(a==='speak-slow')speak(el.dataset.text,el,.72);
 else if(a==='ts-reset'){tsIdx=0;setPref('ts',1);applyPrefs();toast('Texto em 100%')}
 else if(a==='ts-up'||a==='ts-down'){tsIdx=Math.min(TS.length-1,Math.max(0,tsIdx+(a==='ts-up'?1:-1)));setPref('ts',TS[tsIdx]);applyPrefs();toast('Texto em '+Math.round(TS[tsIdx]*100)+'%')}
 else if(a==='keep')Q.startQuiz(await Q.keepQuiz(),{mode:'keep',done:route});
 else if(a==='quiz-lesson')Q.startQuiz(await Q.lessonQuiz(el.dataset.id),{mode:'lesson',form:el.dataset.id,reviewMode:!!S.done.scores[el.dataset.id],done:route});
 else if(a==='quiz-guided')Q.startQuiz(await Q.lessonQuiz(el.dataset.id,'guided'),{mode:'guided',form:el.dataset.id,done:route});
 else if(a==='quiz-missed')Q.startQuiz(await Q.missedQuiz(),{mode:'missed',done:route});
 else if(a==='quiz-future')Q.startQuiz(await Q.missedQuiz('future'),{mode:'future',done:route});
 else if(a==='quiz-write')Q.startQuiz(await Q.productionQuiz(el.dataset.id),{mode:'write',form:el.dataset.id,format:'write',done:route});
 else if(a==='quiz-speak')Q.startQuiz(await Q.productionQuiz(el.dataset.id),{mode:'speak',form:el.dataset.id,format:'speak',done:route});
 else if(a==='speak-answer')Q.speakAnswer();
 else if(a==='speak-write')Q.speakWrite();
 else if(a==='report-share')Q.reportShare();
 else if(a==='report-copy')Q.reportCopy();
 else if(a==='quiz-daily'){const tab=el.dataset.tab;Q.startQuiz(Q.verbQuestions(V.dailyRound(tab),tab),{mode:'daily',form:tab,reviewMode:!!S.done.scores[tab],done:route})}
 else if(a==='new-round'){V.newRound(el.dataset.tab);location.hash='#/dia/'+el.dataset.tab+'/0';route();toast('Novos verbos!')}
 else if(a==='answer')Q.answer(parseInt(el.dataset.i,10));
 else if(a==='submit-typed')Q.submitTyped();
 else if(a==='build-word')Q.buildWord(parseInt(el.dataset.i,10));
 else if(a==='build-remove')Q.buildRemove(parseInt(el.dataset.pos,10));
 else if(a==='study-lesson'){const s=$('lessonStudy');if(s){s.scrollIntoView({behavior:'smooth',block:'start'});s.focus({preventScroll:true})}}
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
  S.keep=false;save();closeSheet();toast('Nível: '+levelName());route()}
 else if(a==='pref'){const k=el.dataset.key,v=el.dataset.value;
  if(k==='level'){S.level=v;save()}else if(k==='noConfetti'){S.noConfetti=v==='true';setPref('noConfetti',v)}
  else setPref(k,v);applyPrefs();route()}
 else if(a==='print')print();
 else if(a==='install'&&deferredInstall){deferredInstall.prompt();deferredInstall=null}
 else if(a==='copy-class-link'){const t=['pres','past','part','prep'].filter(id=>$('cl_'+id)?.checked);
  if(!t.length)return toast('Escolha pelo menos uma área');
  const url=location.origin+location.pathname+'?tabs='+t.join(',');
  navigator.clipboard?.writeText(url).then(()=>toast('Link copiado!'),()=>toast(url))}
 else if(a==='selftest')selftest();
 else if(a==='reset'){if(confirm('Apagar XP, sequência e escolhas deste aparelho?')){localStorage.clear();location.reload()}}
});
document.addEventListener('keydown',e=>{
 if(Q.buildKey(e))return;
 if(e.key==='Enter'&&e.target.id==='typed')Q.submitTyped();
 if(e.key==='Escape'){if(!$('quiz').hidden)Q.quit();else if(!$('sheet').hidden)closeSheet()}});
$('sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
addEventListener('hashchange',route);
(async()=>{applyPrefs();
 const tabs=new URLSearchParams(location.search).get('tabs');
 if(tabs){const a=tabs.split(',').filter(t=>['pres','past','part','prep'].includes(t));
  if(a.length){S.tabs=a;save();location.hash='#/dia/'+a[0]}}
 try{await loadData();await route();
  if(!S.tabs&&!localStorage.getItem('verb-lab-v41-level')&&!localStorage.getItem('verb-lab-v36-level'))
   setTimeout(()=>openSheet(V.welcomeSheet()),400);
  if(/[?&]test=1/.test(location.search))selftest();
 }catch(e){$('main').innerHTML=`<section class="card"><h1>Não consegui carregar os dados</h1><p>${esc(e.message)}</p></section>`}
 if('serviceWorker' in navigator&&location.protocol.startsWith('http'))
  navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
