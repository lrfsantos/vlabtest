import {$,esc,shuffle,normalize,announce,toast} from './utils.js?v=6';
import {D,loadLesson,loadAllLessons} from './data.js?v=6';
import {S,save,today,yesterday} from './store.js?v=6';
import {speaker,pronCue} from './speech.js?v=6';
let quiz=[],idx=0,score=0,xpEarned=0,mode='',formId=null,review=false,opts=[],onDone=null,lastFocus=null;
const diffs=()=>S.level==='basic'?['basic']:S.level==='intermediate'?['basic','intermediate']:['basic','intermediate','advanced'];
const fromItem=(q,label)=>({id:q.id,kind:q.kind||'mc',prompt:q.prompt,answer:q.answer,options:q.options||[],accept:q.accept||[q.answer],full:q.full||q.answer,pt:q.pt||'',explanation:q.explanation||'',label,tries:0});
export async function lessonQuiz(id,scope='review'){const l=await loadLesson(id);
 const pool=(scope==='guided'?l.guidedPractice:l.reviewQuiz).filter(q=>diffs().includes(q.difficulty));
 return shuffle(pool).slice(0,scope==='guided'?4:6).map(q=>fromItem(q,l.namePt))}
export async function keepQuiz(){await loadAllLessons();const pool=[];
 const allowed=S.level==='basic'?['present-simple','present-continuous','past-simple','going-to']
  :S.level==='intermediate'?['present-simple','present-continuous','present-perfect','past-simple','past-continuous','future-simple','going-to','modals']:null;
 for(const l of Object.values(D.lessons)){if(allowed&&!allowed.includes(l.id))continue;
  for(const q of l.reviewQuiz)if(diffs().includes(q.difficulty))pool.push(fromItem(q,'Revisão rápida • '+l.namePt))}
 if(S.level!=='basic')for(const m of D.micro)pool.push(fromItem({id:'micro-'+m.prompt,kind:'mc',prompt:m.prompt,options:[m.ans,...(m.bad||[])],answer:m.ans,full:m.full,pt:m.pt,explanation:m.note},'Revisão rápida'));
 return shuffle(pool).slice(0,6)}
function hintFor(q,attempted){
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
export async function missedQuiz(){await loadAllLessons();const qs=[];const byId={};
 for(const l of Object.values(D.lessons))for(const q of [...l.guidedPractice,...l.reviewQuiz])byId[q.id]=fromItem(q,l.namePt);
 for(const id of Object.keys(S.wrong).filter(k=>S.wrong[k]>0)){
  if(byId[id])qs.push(byId[id]);
  else{const v=D.verbs.find(x=>x.id===id.replace(/-typed$/,''));if(v)qs.push(...verbQuestions([v],'past').slice(0,1));
   const p=D.prep.find(x=>x.id===id);if(p)qs.push(...verbQuestions([p],'prep'))}}
 return shuffle(qs).slice(0,8)}
export function startQuiz(qs,{mode:m,form=null,reviewMode=false,done=null}={}){
 if(!qs.length){toast('Nada para praticar aqui ainda');return}
 quiz=qs;idx=0;score=0;xpEarned=0;mode=m;formId=form;review=reviewMode;onDone=done;lastFocus=document.activeElement;
 $('quiz').hidden=false;$('quiz').style.display='block';document.body.style.overflow='hidden';show()}
function show(){const q=quiz[idx];$('qbar').style.width=(idx/quiz.length*100)+'%';
 $('qProgress').setAttribute('aria-valuenow',Math.round(idx/quiz.length*100));
 $('qcount').textContent=(idx+1)+' de '+quiz.length;
 let h=`<span class="tag">${esc(q.label||'Prática')}</span><p class="q-prompt" lang="en">${esc(q.prompt)}</p>`;
 if(q.kind==='typed')h+=`<label for="typed">Sua resposta</label><input id="typed" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Digite aqui">
  <div class="actions"><button class="btn-primary" data-action="submit-typed">Verificar</button></div>`;
 else{opts=shuffle([...new Set(q.options)]).slice(0,4);if(!opts.includes(q.answer))opts[0]=q.answer;
  h+='<div class="q-opts" role="group" aria-label="Escolha uma resposta">'+opts.map((o,i)=>`<button class="q-opt" data-action="answer" data-i="${i}"><span lang="en">${esc(o)}</span><span aria-hidden="true">→</span></button>`).join('')+'</div>'}
 $('quizBody').innerHTML=h;announce('Pergunta '+(idx+1)+' de '+quiz.length+'. '+q.prompt);
 ($('typed')||document.querySelector('.q-opt'))?.focus()}
export function answer(i){const q=quiz[idx];handle(q,opts[i]===q.answer,opts[i])}
export function submitTyped(){const v=$('typed')?.value.trim();if(!v)return;const q=quiz[idx];
 handle(q,q.accept.some(a=>normalize(a)===normalize(v)),v)}
function handle(q,correct,attempted){
 if(correct){score++;if(!review){const g=q.tries?5:10;xpEarned+=g;S.xp+=g;
   const pill=$('xpPill');if(pill)pill.textContent=S.xp+' XP'}
  if(S.wrong[q.id]){S.wrong[q.id]--;if(S.wrong[q.id]<=0)delete S.wrong[q.id]}}
 else{q.tries++;S.wrong[q.id]=(S.wrong[q.id]||0)+1;
  if(q.tries<2){save();const hint=hintFor(q,attempted);
   $('quizBody').insertAdjacentHTML('afterbegin','<div class="feedback try" role="alert"><strong>↻ Quase!</strong> '+esc(hint)+' Tente mais uma vez.</div>');
   announce('Quase. '+hint);return}}
 save();
 const gain=q.tries?5:10;
 $('quizBody').innerHTML=`<div class="feedback ${correct?'good':'bad'}" role="alert">
  <h2>${correct?'✓ Boa! Você acertou.':'✕ Não foi dessa vez.'}</h2>
  ${correct&&!review?`<p><span class="tag">+${gain} XP</span></p>`:''}
  ${!correct?`<p>A resposta certa é <strong lang="en">${esc(q.answer)}</strong>.</p>`:''}
  <p class="q-prompt" lang="en">${esc(q.full)}</p><p>${esc(q.pt)}</p>
  <p>${q.explanation||''}</p>${pronCue(q.answer)}
  <div class="actions">${speaker(q.full)}</div></div>
  <div class="actions"><button class="btn-primary" data-action="next-q">Continuar</button>
  <button class="btn-soft" data-action="report-q">Reportar erro nesta pergunta</button></div>`;
 announce(correct?'Correto. '+q.full:'Resposta certa: '+q.answer+'. '+q.full);
 document.querySelector('[data-action="next-q"]')?.focus()}
export function next(){idx++;if(idx<quiz.length)return show();
 $('qbar').style.width='100%';
 if(!review){if(S.last!==today){S.streak=S.last===yesterday?S.streak+1:1;S.last=today}
  if(formId)S.done.scores[formId]=score+' / '+quiz.length;if(formId&&S.lessonsDone)S.lessonsDone[formId]=true}
 save();
 $('quizBody').innerHTML=`<div class="card solid" style="text-align:center"><p style="font-size:3rem" aria-hidden="true">✓</p>
  <h2>Você fez ${score} de ${quiz.length}</h2><p>${review?'Revisão livre, sem XP.':'+'+xpEarned+' XP • Total: '+S.xp+' XP'}</p>
  <p>Sequência: ${S.streak} dia(s) • Nível ${Math.floor(S.xp/100)+1}</p>
  <div class="progress"><i style="width:${S.xp%100}%"></i></div><p class="muted">${S.xp%100} de 100 XP para o próximo nível</p>
  <div class="actions"><button class="btn-primary" data-action="finish-quiz">Continuar</button></div></div>`;
 announce('Fim do exercício. Você fez '+score+' de '+quiz.length);
 document.querySelector('[data-action="finish-quiz"]')?.focus()}
export function report(){const q=quiz[idx];const text='Verb Lab — reportar pergunta: '+q.prompt+' | resposta: '+q.answer;
 if(navigator.clipboard)navigator.clipboard.writeText(text).then(()=>toast('Texto copiado. Envie para o professor.'),()=>toast(text));
 else toast(text)}
export function quit(){close()}
export function close(){$('quiz').hidden=true;$('quiz').style.display='none';document.body.style.overflow='';lastFocus?.focus?.();onDone&&onDone()}
