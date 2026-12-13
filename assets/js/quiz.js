import {$,esc,shuffle,normalize,announce,toast,icon} from './utils.js?v=12';
import {D,loadLesson,loadAllLessons} from './data.js?v=12';
import {S,save,today,yesterday,gainXp,recordSrs} from './store.js?v=12';
import {speaker,pronCue,sentencePron,speak,canRecognize,recognizeOnce} from './speech.js?v=12';
import {dueIds,checkProduction,spokenMatch,reportText} from './study.js?v=12';
let quiz=[],idx=0,score=0,xpEarned=0,mode='',formId=null,review=false,opts=[],onDone=null,lastFocus=null,skill=0,bank=[],built=[],listenShown=false,forcedFormat=null,recognition=null,dragBuilt=null,suppressBuildClick=false;
const diffs=()=>S.level==='basic'?['basic']:S.level==='intermediate'?['basic','intermediate']:['basic','intermediate','advanced'];
const fromItem=(q,label)=>({id:q.id,kind:q.kind||'mc',prompt:q.prompt,answer:q.answer,options:q.options||[],accept:q.accept||[q.answer],full:q.full||q.answer,pt:q.pt||'',explanation:q.explanation||'',label,tries:0});
const RANK={basic:0,intermediate:1,advanced:2};
export async function lessonQuiz(id,scope='review'){const l=await loadLesson(id);
 if(scope==='guided')return shuffle(l.guidedPractice.filter(q=>diffs().includes(q.difficulty))).slice(0,4).map(q=>fromItem(q,l.namePt));
 /* Quiz da lição com 6 perguntas para a escada de formatos ser alcançável
    (escolha -> digitar -> montar -> ouvir -> escrever -> falar): no básico só há 3
    "basic" por lição, então completamos com a prática guiada do mesmo nível e,
    se ainda faltar, com o degrau seguinte de dificuldade — em ordem crescente. */
 const seen=new Set(),pool=[];
 const add=qs=>qs.forEach(q=>{if(!seen.has(q.id)){seen.add(q.id);pool.push(q)}});
 add(shuffle(l.reviewQuiz.filter(q=>diffs().includes(q.difficulty))));
 if(pool.length<6)add(shuffle((l.guidedPractice||[]).filter(q=>diffs().includes(q.difficulty))));
 if(pool.length<6)add(shuffle(l.reviewQuiz.filter(q=>!diffs().includes(q.difficulty)))
   .sort((a,b)=>RANK[a.difficulty]-RANK[b.difficulty]));
 pool.sort((a,b)=>RANK[a.difficulty]-RANK[b.difficulty]);
 /* garante frases montáveis/ouvíveis nos últimos degraus, se existirem */
 const chosen=pool.slice(0,6),rest=pool.slice(6);
 for(let i=chosen.length-1;i>=2&&rest.length;i--){
  if(!buildable(fromItem(chosen[i],''))){const j=rest.findIndex(q=>buildable(fromItem(q,'')));
   if(j>=0)[chosen[i],rest[j]]=[rest[j],chosen[i]]}}
 return chosen.map(q=>fromItem(q,l.namePt))}
export async function keepQuiz(){await loadAllLessons();const pool=[];
 const allowed=S.level==='basic'?['present-simple','present-continuous','past-simple','going-to']
  :S.level==='intermediate'?['present-simple','present-continuous','present-perfect','past-simple','past-continuous','future-simple','going-to','modals']:null;
 for(const l of Object.values(D.lessons)){if(allowed&&!allowed.includes(l.id))continue;
  for(const q of l.reviewQuiz)if(diffs().includes(q.difficulty))pool.push(fromItem(q,'Revisão rápida • '+l.namePt))}
 if(S.level!=='basic')for(const m of D.micro)pool.push(fromItem({id:'micro-'+m.prompt,kind:'mc',prompt:m.prompt,options:[m.ans,...(m.bad||[])],answer:m.ans,full:m.full,pt:m.pt,explanation:m.note},'Revisão rápida'));
 return shuffle(pool).slice(0,6)}
function hintFor(q,attempted){
 if(q.format==='write')return checkProduction(attempted,cleanFull(q)).hint;
 if(q.format==='speak')return 'Ouça a frase certa em Devagar e repita devagar, palavra por palavra.';
 if(q.format==='listen')return 'Ouça de novo em Devagar e compare palavra por palavra.'+(q.pt?' A frase significa: '+q.pt:'');
 if(q.format==='build'){const w=String(q.full).replace(/[.,!?]/g,'').split(/\s+/);
  return 'Monte na ordem do inglês: sujeito + verbo + resto. A primeira palavra é “'+w[0]+'”.'}
 const a=String(attempted||'').toLowerCase(),ans=String(q.answer||'').toLowerCase();
 if(a&&ans&&Math.abs(a.length-ans.length)<=2&&[...a].filter((c,i)=>c!==ans[i]).length<=2)
  return 'Você chegou perto: confira a grafia da palavra.';
 const p=q.prompt.toLowerCase();
 if(/\b(have|has|had)\b/.test(p))return 'Depois de have/has/had vem o particípio: a terceira forma do verbo (go → gone, see → seen).';
 if(/\b(does|do|did)\b/.test(p))return 'Com do/does/did, o verbo principal fica na forma base, sem -s e sem passado.';
 if(/\b(will|would|can|could|should|must|may|might)\b/.test(p))return 'Depois de will/can/should/must, o verbo fica na forma base, sem to e sem -s.';
 if(/\b(am|is|are|was|were|be|been)\b/.test(p))return 'Depois de am/is/are/was/were, em ação em andamento o verbo ganha -ing.';
 if(ans.endsWith('ies'))return 'Verbo terminado em consoante + y troca o y por -ies com he/she/it.';
 if(ans.endsWith('es'))return 'Com he/she/it, verbo terminado em ch, sh, s, x ou o ganha -es.';
 if(ans.endsWith('s'))return 'Com he/she/it no presente, o verbo ganha -s.';
 return q.pt?'Pense no sentido da frase: '+q.pt:'Olhe a palavra antes do espaço: ela indica o tempo da frase.'}
export function verbQuestions(verbs,tab){const qs=[];
 for(const v of verbs){const ans=tab==='pres'?v.third:tab==='past'?v.past:tab==='part'?v.part:null;
  if(tab==='prep'){qs.push({id:v.id,kind:'mc',prompt:'Complete: I ___ . ('+v.pt+')',answer:v.base,options:shuffle([v.base,...shuffle(D.prep.filter(p=>p.id!==v.id)).slice(0,3).map(p=>p.base)]),accept:[v.base],full:v.exEn,pt:v.exPt,explanation:v.base+' = '+v.pt,label:'Combinações',tries:0});continue}
  const forms=[v.base,v.third,v.past,v.part,v.ing].filter(Boolean);
  const sentence=(v.exEn||'').replace(new RegExp('\\b('+(v.third||v.base)+'|'+v.base+'|'+v.past+'|'+v.part+')\\b','i'),'___');
  qs.push({id:v.id,kind:'mc',prompt:(sentence.includes('___')?sentence:'Complete com a forma certa de “'+v.base+'”: I ___ .'),answer:ans,
   options:shuffle([...new Set([ans,...forms.filter(f=>f!==ans)])]).slice(0,4),accept:[ans,...((D.alt[v.id]||{})[tab==='past'?'past':'part']||[])],
   full:v.exEn,pt:v.exPt,explanation:v.base+' → '+ans+' ('+v.pt+')',label:{pres:'Presente',past:'Passado',part:'Particípio'}[tab],tries:0});
  qs.push({id:v.id+'-typed',kind:'typed',prompt:'Digite a forma certa de “'+v.base+'” ('+v.pt+')',answer:ans,options:[],accept:[ans],full:v.exEn,pt:v.exPt,explanation:v.base+' → '+ans,label:{pres:'Presente',past:'Passado',part:'Particípio'}[tab],tries:0});}
 return shuffle(qs).slice(0,6)}
/* Prática dedicada de produção da lição: reaproveita frases existentes
   (perguntas + exemplos com tradução), sem conteúdo inventado. */
export async function productionQuiz(id){
 const l=await loadLesson(id);const seen=new Set(),pool=[];
 const add=q=>{const item=fromItem(q,l.namePt);
  if(producible(item)&&!seen.has(item.full)){seen.add(item.full);pool.push(item)}};
 [...l.reviewQuiz,...l.guidedPractice].filter(q=>diffs().includes(q.difficulty)).forEach(add);
 (l.examples||[]).forEach((e,i)=>add({id:id+'-ex'+i,prompt:'',answer:e.en,full:e.en,pt:e.pt,explanation:''}));
 if(pool.length<5)[...l.reviewQuiz,...l.guidedPractice].forEach(add);
 return shuffle(pool).slice(0,5)}
/* Fila do dia do SRS: vencidos primeiro (mais atrasados antes), até 10.
   scope='future' pratica o que ainda não venceu, sem apagar o agendamento
   até a resposta final reprogramar o item. */
export async function missedQuiz(scope='due'){await loadAllLessons();const byId={};
 for(const l of Object.values(D.lessons))for(const q of [...l.guidedPractice,...l.reviewQuiz])byId[q.id]=fromItem(q,l.namePt);
 for(const m of D.micro)byId['micro-'+m.prompt]=fromItem({id:'micro-'+m.prompt,kind:'mc',prompt:m.prompt,options:[m.ans,...(m.bad||[])],answer:m.ans,full:m.full,pt:m.pt,explanation:m.note},'Revisão rápida');
 const resolve=id=>{
  if(byId[id])return byId[id];
  const v=D.verbs.find(x=>x.id===id.replace(/-typed$/,''));
  if(v)return verbQuestions([v],'past')[0];
  const p=D.prep.find(x=>x.id===id);
  if(p)return verbQuestions([p],'prep')[0];
  return null};
 let ids=scope==='future'
  ?Object.entries(S.srs).filter(([,v])=>v.due>today).sort((a,b)=>a[1].due<b[1].due?-1:1).map(([id])=>id)
  :dueIds(S.srs,today);
 if(!ids.length)ids=Object.keys(S.wrong).filter(k=>S.wrong[k]>0);
 const qs=[],used=new Set();
 for(const id of ids){const q=resolve(id);if(q&&!used.has(q.id)){used.add(q.id);qs.push(q)}}
 return qs.slice(0,10)}
export function startQuiz(qs,{mode:m,form=null,reviewMode=false,done=null,format=null}={}){
 if(!qs.length){toast('Nada para praticar aqui ainda');return}
 quiz=qs;idx=0;score=0;xpEarned=0;mode=m;formId=form;review=reviewMode;onDone=done;forcedFormat=format;lastFocus=document.activeElement;
 skill=startSkill(S.level);
 $('quiz').hidden=false;$('quiz').style.display='block';document.body.style.overflow='hidden';show()}
const cleanFull=q=>String(q.full||'').replace(/\s+/g,' ').trim();
const buildable=q=>{const f=cleanFull(q);const w=f.replace(/[.,!?;:"]/g,'').split(/\s+/);
 return w.length>=3&&w.length<=9&&!/[A-Z]:|\//.test(f)};
/* Produzível: frase curta com comando em português, sem diálogo nem alternativa. */
const producible=q=>buildable(q)&&!!String(q.pt||'').trim()&&!/\(|\//.test(cleanFull(q));
export const startSkill=level=>level==='advanced'?2:level==='intermediate'?1:0;
/* Escada: 0 escolha, 1 digitar, 2 montar, 3 ouvir, 4 escrever, 5 falar.
   Falar só entra onde o navegador reconhece voz; senão o topo é escrever. */
export const nextSkill=(sk,correct,firstTry)=>correct&&firstTry?Math.min(5,sk+1):!correct?Math.max(0,sk-1):sk;
export function pickFormatFor(sk,q,canSpeak=false){
 if(sk>=5&&canSpeak&&producible(q))return'speak';
 if(sk>=4&&producible(q))return'write';
 if(sk>=3&&buildable(q))return'listen';
 if(sk===2&&buildable(q))return'build';
 if(sk>=1)return'typed';
 return q.options?.length?'mc':'typed';
}
function pickFormat(q){
 if(forcedFormat==='speak'&&!canRecognize())return'write';
 if(forcedFormat)return forcedFormat;
 return pickFormatFor(skill,q,canRecognize())}
function show(){const q=quiz[idx];$('qbar').style.width=(idx/quiz.length*100)+'%';
 $('qProgress').setAttribute('aria-valuenow',Math.round(idx/quiz.length*100));
 $('qcount').textContent=(idx+1)+' de '+quiz.length;
 q.format=pickFormat(q);built=[];listenShown=false;
 let h=`<span class="tag">${esc(q.label||'Prática')}</span>`;
 if(q.format==='write'){
  h+=`<p class="q-prompt">Escreva em inglês:</p><p class="q-prompt">${esc(q.pt)}</p>
  <label for="typed">Sua frase em inglês</label><input id="typed" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Digite a frase inteira">
  <div class="actions"><button class="btn-primary" data-action="submit-typed">Verificar</button></div>`;
 }else if(q.format==='speak'){
  h+=`<p class="q-prompt">Fale em inglês:</p><p class="q-prompt">${esc(q.pt)}</p>
  <p class="muted">O reconhecimento de voz é do seu navegador. O Verb Lab não grava nem guarda sua voz.</p>
  <p id="speakStatus" role="status" aria-live="polite"></p>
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
  <div class="actions">${speaker(cleanFull(q))}</div>
  <p class="muted">Toque nas palavras na ordem certa. Para corrigir, arraste uma palavra já colocada ou toque nela para tirar.</p>
  <div class="word-built" id="wordBuilt" aria-label="Frase montada"></div>
  <div class="word-bank" id="wordBank">${bank.map((b,i)=>`<button class="chip" data-action="build-word" data-i="${i}" lang="en">${esc(b.w)}</button>`).join('')}</div>
  <div class="actions"><button class="btn-soft" data-action="build-undo">Desfazer</button>
  <button class="btn-primary" data-action="submit-build">Verificar</button></div>`;
 }else if(q.format==='typed'){
  h+=`<p class="q-prompt" lang="en">${esc(q.prompt)}</p>
  <label for="typed">Sua resposta</label><input id="typed" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Digite aqui">
  <div class="actions"><button class="btn-primary" data-action="submit-typed">Verificar</button></div>`;
 }else{opts=shuffle([...new Set(q.options)]).slice(0,4);if(!opts.includes(q.answer))opts[0]=q.answer;
  h+=`<p class="q-prompt" lang="en">${esc(q.prompt)}</p>`;
  h+='<div class="q-opts" role="group" aria-label="Escolha uma resposta">'+opts.map((o,i)=>`<button class="q-opt" data-action="answer" data-i="${i}"><span lang="en">${esc(o)}</span>${icon('arrowRight')}</button>`).join('')+'</div>'}
 $('quizBody').innerHTML=h;
 announce('Pergunta '+(idx+1)+' de '+quiz.length+'. '+(q.format==='listen'?'Ouça e digite a frase.':q.format==='build'?'Monte a frase. '+q.pt:q.format==='write'?'Escreva em inglês: '+q.pt:q.format==='speak'?'Fale em inglês: '+q.pt:q.prompt));
 if(q.format==='listen')speak(cleanFull(q),null,1);
 ($('speakBtn')||($('typed')&&!$('typed').closest('[hidden]')?$('typed'):null)||document.querySelector('.q-opt,.word-bank .chip'))?.focus()}
/* Montar a frase: tocar adiciona; palavra colocada pode ser arrastada para
   reordenar (pointer events: toque e mouse), tocada para tirar, ou movida
   com as setas do teclado quando focada. Desfazer continua existindo. */
export const moveItem=(arr,from,to)=>{const a=[...arr];if(from<0||to<0||from>=a.length||to>=a.length)return a;
 const[x]=a.splice(from,1);a.splice(to,0,x);return a};
function renderBuilt(focusPos=null){const box=$('wordBuilt');if(!box)return;
 box.innerHTML=built.map((x,pos)=>`<button type="button" class="chip chip-built" data-action="build-remove" data-pos="${pos}" lang="en"
  aria-label="Palavra ${esc(x.w)}, posição ${pos+1} de ${built.length}. Toque para tirar, arraste para mudar de lugar, setas do teclado movem.">${esc(x.w)}</button>`).join('');
 box.querySelectorAll('.chip-built').forEach(el=>el.addEventListener('pointerdown',onBuiltPointerDown));
 if(focusPos!==null)box.querySelector(`[data-pos="${focusPos}"]`)?.focus()}
function syncBank(){bank.forEach((b,i)=>{const el=document.querySelector(`[data-action="build-word"][data-i="${i}"]`);
 if(el){if(b.used)el.setAttribute('disabled','');else el.removeAttribute('disabled')}})}
const builtText=()=>built.map(b=>b.w).join(' ');
export function buildWord(i){const b=bank[i];if(!b||b.used)return;b.used=true;built.push(b);syncBank();renderBuilt();
 announce('Frase montada: '+builtText())}
export function buildUndo(){const b=built.pop();if(!b)return;b.used=false;syncBank();renderBuilt();
 announce(built.length?'Frase montada: '+builtText():'Frase montada vazia.')}
export function buildRemove(pos){if(suppressBuildClick){suppressBuildClick=false;return}
 const b=built[pos];if(!b)return;built.splice(pos,1);b.used=false;syncBank();
 renderBuilt(Math.min(pos,built.length-1)>=0?Math.min(pos,built.length-1):null);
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
export function submitBuild(){if(!built.length)return;const q=quiz[idx];
 const attempt=built.map(b=>b.w).join(' ');
 handle(q,checkProduction(attempt,cleanFull(q)).correct,attempt)}
export function answer(i){const q=quiz[idx];handle(q,opts[i]===q.answer,opts[i])}
export function submitTyped(){const v=$('typed')?.value.trim();if(!v)return;const q=quiz[idx];
 if(q.format==='listen')handle(q,checkProduction(v,cleanFull(q)).correct,v);
 else if(q.format==='write'||q.format==='speak')handle(q,checkProduction(v,cleanFull(q)).correct,v);
 else handle(q,q.accept.some(a=>normalize(a)===normalize(v)),v)}
export function speakWrite(){const w=$('speakWrite');if(w){w.hidden=false;$('typed')?.focus()}}
export function speakAnswer(){
 const q=quiz[idx],btn=$('speakBtn'),status=$('speakStatus');
 if(btn)btn.disabled=true;
 if(status)status.textContent='Ouvindo… fale a frase em inglês.';
 announce('Ouvindo. Fale a frase em inglês.');
 recognition=recognizeOnce({
  onResult:alts=>{
   const best=alts.map(a=>({a,...spokenMatch(a,cleanFull(q))})).sort((x,y)=>y.score-x.score)[0];
   if(status)status.textContent='Você falou: “'+(best?.a||'')+'”';
   handle(q,!!best?.correct,best?.a||'');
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
function handle(q,correct,attempted){
 let goalJustMet=false;
 if(correct){score++;skill=nextSkill(skill,true,!q.tries);
  recordSrs(q.id,q.tries?'hard':'correct');
  if(!review){const g=q.tries?5:10;xpEarned+=g;goalJustMet=gainXp(g).goalJustMet;
   const pill=$('xpPill');if(pill)pill.textContent=S.xp+' XP'}else gainXp(0);
  if(S.wrong[q.id]){S.wrong[q.id]--;if(S.wrong[q.id]<=0)delete S.wrong[q.id]}}
 else{q.tries++;if(q.tries===1)skill=nextSkill(skill,false,false);
  if(q.tries<2){const hint=hintFor(q,attempted);
   const extra='<div class="actions">'+speaker(cleanFull(q))+'</div>';
   $('quizBody').insertAdjacentHTML('afterbegin','<div class="feedback try" role="alert"><strong>Quase!</strong> '+esc(hint)+' Tente mais uma vez.'+extra+'</div>');
   announce('Quase. '+hint);return}
  recordSrs(q.id,'wrong');S.wrong[q.id]=(S.wrong[q.id]||0)+1}
 save();
 const gain=q.tries?5:10;
 $('quizBody').innerHTML=`<div class="feedback ${correct?'good':'bad'}" role="alert">
  <h2>${correct?'Boa! Você acertou.':'Não foi dessa vez.'}</h2>
  ${correct&&!review?`<p><span class="tag">+${gain} XP</span></p>`:''}
  ${goalJustMet?`<p class="${S.noConfetti?'':'goal-done'}"><span class="tag">Meta de hoje cumprida: ${S.daily.goal} XP</span></p>`:''}
  ${!correct&&!['write','speak','listen','build'].includes(q.format)?`<p>A resposta certa é <strong lang="en">${esc(q.answer)}</strong>.</p>`:''}
  <p class="q-prompt" lang="en">${esc(q.full)}</p>${sentencePron(q.full)}<p>${esc(q.pt)}</p>
  <p>${q.explanation||''}</p>${pronCue(q.answer)}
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
 $('qbar').style.width='100%';
 if(!review&&mode!=='write'&&mode!=='speak'){
  if(formId)S.done.scores[formId]=score+' / '+quiz.length;if(formId&&S.lessonsDone)S.lessonsDone[formId]=true}
 save();
 $('quizBody').innerHTML=`<div class="card solid" style="text-align:center"><p class="finish-mark" aria-hidden="true">${icon('check')}</p>
  <h2>Você fez ${score} de ${quiz.length}</h2><p>${review?'Revisão livre, sem XP.':'+'+xpEarned+' XP • Total: '+S.xp+' XP'}</p>
  <p>Sequência: ${S.streak} dia(s) • Nível ${Math.floor(S.xp/100)+1}</p>
  <div class="progress"><i style="width:${S.xp%100}%"></i></div><p class="muted">${S.xp%100} de 100 XP para o próximo nível</p>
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
export function close(){$('quiz').hidden=true;$('quiz').style.display='none';document.body.style.overflow='';lastFocus?.focus?.();onDone&&onDone()}
