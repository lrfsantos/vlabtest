import {esc,shuffle,icon} from './utils.js?v=12';
import {D,allForms,loadLesson,pronFor,curriculumLevels,curriculumPath,lessonMeta} from './data.js?v=12';
import {S,levelName,xpLevel,today,last7Days} from './store.js?v=12';
import {speaker,pronCue,sentencePron,canRecognize} from './speech.js?v=12';
import {srsSummary,levelProgress,currentLevel,nextInPath} from './study.js?v=12';
export const lessonDone=id=>!!(S.lessonsDone[id]||S.done.scores[id]||S.seen[today+'_'+id+'_seen']);
export function header(){document.getElementById('xpPill').textContent=S.xp+' XP';
 document.getElementById('streakPill').textContent='Sequência '+S.streak+(S.streak===1?' dia':' dias');
 document.getElementById('levelPill').textContent=levelName()+' • Nv '+xpLevel();
 const n=srsSummary(S.srs,today).due,b=document.getElementById('wrongBadge');
 b.hidden=!n;b.textContent=n}
const PT={'present-simple':'Presente simples','present-continuous':'Presente contínuo','present-perfect':'Presente perfeito','present-perfect-continuous':'Presente perfeito contínuo','past-simple':'Passado simples','past-continuous':'Passado contínuo','past-perfect':'Passado perfeito','past-perfect-continuous':'Passado perfeito contínuo','future-simple':'Futuro com will','future-continuous':'Futuro contínuo','future-perfect':'Futuro perfeito','future-perfect-continuous':'Futuro perfeito contínuo','going-to':'Futuro com going to','present-for-future':'Presente com valor de futuro','modals':'Verbos modais','conditionals':'Condicionais','passive':'Voz passiva','verb-patterns':'Padrões com verbos','phrasal-verbs':'Phrasal verbs'};
export const formPt=f=>PT[f.id]||f.name;
const doneIds=()=>allForms().filter(f=>lessonDone(f.id)).map(f=>f.id);
function nextLesson(){const n=nextInPath(curriculumPath('verbs'),doneIds(),'verbs');
 return allForms().find(f=>f.id===(n&&n.id))||allForms()[0]}
export function home(){const nxt=nextLesson(),done=allForms().filter(f=>lessonDone(f.id)).length,total=allForms().length;
 const dueN=srsSummary(S.srs,today).due,first=!S.xp&&!done,nxtDone=lessonDone(nxt.id);
 const cur=currentLevel(curriculumLevels(),curriculumPath('verbs'),doneIds(),'verbs');
 const curTag=cur?`Nível ${cur.level.order} • ${esc(cur.level.name)}`:esc(levelName());
 return `<section class="card hero"><span class="lesson-index" aria-hidden="true">${nxt.order||''}</span><span class="tag">${first?'Comece aqui • ':''}${curTag}</span>
 <h1>${esc(formPt(nxt))}</h1><p class="en-name" lang="en">${esc(nxt.name)}</p>
 <div class="actions">${nxtDone
  ?`<button class="btn-primary" data-action="quiz-lesson" data-id="${nxt.id}">Praticar</button>
    <a class="btn-soft" href="#/licao/${nxt.id}">Estudar a lição</a>`
  :`<a class="btn-primary" href="#/licao/${nxt.id}">${icon('play')} ${first?'Estudar a primeira lição':'Estudar a lição'}</a>
    <button class="btn-soft" data-action="quiz-lesson" data-id="${nxt.id}">Praticar</button>`}</div>
 <div class="progress" role="progressbar" aria-label="Lições concluídas" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}" style="margin-top:1.2rem"><i style="width:${done/total*100}%"></i></div>
 <p class="muted">${done} de ${total} lições concluídas${cur?` • Neste nível: ${cur.done} de ${cur.total}`:''}</p>
 <div class="goal-line"><div class="progress" role="progressbar" aria-label="Meta de XP de hoje" aria-valuemin="0" aria-valuemax="${S.daily.goal}" aria-valuenow="${Math.min(S.daily.xp,S.daily.goal)}"><i style="width:${Math.min(100,S.daily.xp/S.daily.goal*100)}%"></i></div>
 <span>${S.daily.xp>=S.daily.goal?'Meta de hoje cumprida':'Meta de hoje'}: ${S.daily.xp} de ${S.daily.goal} XP</span>
 <span class="week-dots" role="img" aria-label="Últimos 7 dias: ${last7Days().filter(d=>d.practiced).length} com prática">${last7Days().map(d=>`<span class="day-dot${d.practiced?' on':''}${d.isToday?' today':''}" title="${d.label}${d.practiced?' — praticou':''}">${d.label[0].toUpperCase()}</span>`).join('')}</span></div>
 ${first?'<p class="muted">XP são os pontos que você ganha ao acertar. Sequência são os dias seguidos praticando. A+ deixa a letra maior.</p>':''}
 </section>
 <div class="grid" style="margin-top:1rem">
  <a class="lesson-row" href="#/dia/pres"><span><strong>Verbos de hoje</strong><small>3 verbos para estudar e praticar</small></span>${icon('chevron')}</a>
  <button class="lesson-row" data-action="keep" style="text-align:left"><span><strong>Revisão rápida</strong><small>Perguntas do seu nível, cerca de 5 minutos</small></span>${icon('chevron')}</button>
  ${dueN?`<a class="lesson-row" href="#/erros"><span><strong>Revisão de hoje</strong><small>${dueN} item(ns) vencendo hoje</small></span>${icon('chevron')}</a>`:''}
  <a class="lesson-row" href="#/licoes"><span><strong>Todas as lições</strong><small>19 lições em 4 níveis, na ordem de estudo</small></span>${icon('chevron')}</a>
 </div>`}
/* Lista agrupada pelo mapa de níveis, na ordem de estudo recomendada.
   Pré-requisito é orientação, não trava: toda lição continua abrindo. */
function levelHtml(prog,forms){
 const {level,total,done}=prog;
 const byId=new Map(allForms().map(f=>[f.id,f]));
 const rows=forms.map(f=>{
  const missing=(f.prerequisites||[]).filter(id=>!lessonDone(id))
   .map(id=>formPt(byId.get(id)||{id,name:id}));
  const status=lessonDone(f.id)?'Concluída — toque para revisar ou praticar'
   :missing.length?'Antes desta: '+missing.join(', '):'Toque para estudar a lição';
  return `<a class="lesson-row ${lessonDone(f.id)?'done':''}" href="#/licao/${f.id}">
  <span class="num" aria-hidden="true">${lessonDone(f.id)?icon('check'):f.order}</span><span><strong>${esc(formPt(f))}</strong>
  <small lang="en">${esc(f.name)}</small><small>${esc(status)}</small></span>${icon('chevron')}</a>`}).join('');
 return `<section aria-labelledby="lv-${level.id}"><div class="group-head"><div>
 <h3 id="lv-${level.id}">Nível ${level.order} • ${esc(level.name)}</h3>
 <p class="muted">${esc(level.desc)}</p></div><span class="tag">${done} de ${total} concluídas</span></div>
 <div class="progress" role="progressbar" aria-label="Progresso no nível ${esc(level.name)}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><i style="width:${total?done/total*100:0}%"></i></div>
 <div class="grid" style="margin-top:1rem">${rows}</div></section>`}
export function lessonsPage(q=''){const query=q.trim().toLowerCase();
 const forms=allForms(),byId=new Map(forms.map(f=>[f.id,f]));
 const prog=levelProgress(curriculumLevels(),curriculumPath('verbs'),doneIds(),'verbs')
  .map(g=>({...g,forms:g.items.map(p=>byId.get(p.id)).filter(Boolean)
   .filter(f=>!query||(f.name+' '+formPt(f)+' '+(f.level?f.level.name:'')).toLowerCase().includes(query))}))
  .filter(g=>g.forms.length);
 return `<h1>Lições</h1><p class="muted">Na ordem de estudo recomendada, do Nível 1 ao Nível 4. Você pode abrir qualquer lição.</p>
 <label for="lessonSearch">Buscar lição</label>
 <input id="lessonSearch" type="search" value="${esc(q)}" placeholder="Ex.: present, passado, modais" autocomplete="off">
 ${prog.map(g=>levelHtml(g,g.forms)).join('')||'<p>Nenhuma lição encontrada.</p>'}`}
const ex=(en,pt)=>`<div class="example"><div class="en" lang="en">${esc(en)}</div>${sentencePron(en)}<div class="muted">${esc(pt||'')}</div><div class="actions">${speaker(en)}</div></div>`;
const acc=(title,open,body)=>body?`<details class="acc" ${open?'open':''}><summary>${esc(title)}${icon('chevronDown')}</summary><div class="acc-body">${body}</div></details>`:'';
export async function lessonPage(id){const l=await loadLesson(id);S.form=id;const done=lessonDone(id);
 const meta=lessonMeta(id),total=allForms().length;
 const pre=(meta&&meta.prerequisites||[]).map(pid=>allForms().find(f=>f.id===pid)).filter(Boolean);
 const rows=a=>(a||[]).map(x=>`<p><strong>${esc(x.pt||x.section||'')}</strong></p>${x.pattern?`<p class="tag" lang="en">${esc(x.pattern)}</p>`:''}${x.example?ex(x.example,''):''}${(x.examples||[]).map(e=>ex(e.en,e.pt)).join('')}`).join('');
 return `<p><a href="#/licoes">${icon('arrowLeft')} Todas as lições</a></p><section class="card hero">${meta?`<span class="lesson-index" aria-hidden="true">${meta.order}</span>`:''}
 <span class="tag">${esc(l.namePt)}</span>${meta&&meta.level?` <span class="tag">Nível ${meta.level.order} • ${esc(meta.level.name)} • Lição ${meta.order} de ${total}</span>`:''}<h1 lang="en">${esc(l.name)}</h1><p>${esc(l.summaryPt)}</p>
 ${pre.length?`<p class="muted">Antes desta: ${pre.map(f=>`<a href="#/licao/${f.id}">${esc(formPt(f))}</a>${lessonDone(f.id)?' (concluída)':''}`).join(' • ')}</p>`:''}
 ${l.aux?`<p>Forma-chave: <strong lang="en">${esc(l.aux)}</strong></p>`:''}
 <div class="actions">${done
  ?`<button class="btn-primary" data-action="quiz-lesson" data-id="${l.id}">Praticar</button>
    <button class="btn-soft" data-action="study-lesson">Estudar a lição</button>`
  :`<button class="btn-primary" data-action="study-lesson">${icon('play')} Estudar a lição</button>
    <button class="btn-soft" data-action="quiz-lesson" data-id="${l.id}">Praticar</button>`}</div></section>
 <div class="lesson-cols" id="lessonStudy" tabindex="-1" aria-label="Estudo da lição"><div>
 ${acc('Quando usar',true,(l.meaningUses||[]).map(u=>`<p><strong>${esc(u.pt)}</strong></p>${ex(u.en,u.enPt)}`).join(''))}
 ${acc('Como montar as frases',true,rows(l.formation))}
 ${acc('Quem faz a ação',false,rows(l.subjectAgreement))}
 ${acc('Como escrever',false,rows(l.spelling))}
 </div><div>
 ${acc('Pronúncia',false,rows(l.pronunciation))}
 ${acc('Erros comuns',false,(l.commonErrors||[]).map(e=>`<p><strong>${esc(e.pt)}</strong></p><p><span class="wrong-line" lang="en">${esc(e.wrong)}</span><br><span class="right-line" lang="en">${esc(e.right)}</span></p>`).join(''))}
 ${acc('Não confunda',false,(l.contrast||[]).map(c=>`<p>${esc(c.pt)}</p>${c.en?ex(c.en,c.enPt):''}`).join(''))}
 ${acc('Exemplos',true,(l.examples||[]).map(e=>ex(e.en,e.pt)).join(''))}
 ${acc('Prática guiada',false,(l.guidedPractice||[]).map((q,i)=>`<p lang="en"><strong>${esc(q.prompt)}</strong></p><p class="muted">${esc(q.pt||'')}</p>
   <button class="chip" data-action="reveal" data-i="${i}" aria-expanded="false">Ver resposta</button>
   <p id="reveal-${i}" hidden><strong lang="en">${esc(q.answer)}</strong> — ${q.explanation||''}</p>`).join(''))}
 </div></div>
 <section class="card" style="margin-top:1rem"><h2>Praticar</h2>
 <p class="muted">Depois de estudar, pratique para ganhar XP.</p>
 <div class="actions"><button class="btn-primary" data-action="quiz-lesson" data-id="${l.id}">Praticar</button>
 <button class="btn-soft" data-action="quiz-guided" data-id="${l.id}">Prática guiada</button></div>
 <div class="actions"><button class="btn-soft" data-action="quiz-write" data-id="${l.id}">${icon('pencil')} Escrever frases</button>
 ${canRecognize()?`<button class="btn-soft" data-action="quiz-speak" data-id="${l.id}">${icon('mic')} Falar frases</button>`:''}</div></section>`}
export function verbsPage(q='',cat='Todos'){const cats=['Todos','Irregulares',...new Set(D.verbs.map(v=>v.cat).filter(Boolean))];
 const list=D.verbs.filter(v=>(cat==='Todos'||(cat==='Irregulares'?v.irr:v.cat===cat))&&
  (!q||[v.base,v.pt,v.past,v.part,v.exEn].join(' ').toLowerCase().includes(q.toLowerCase())));
 return `<h1>Explorar verbos</h1><p class="muted">Busque em inglês ou português. Toque em um verbo para ver tudo.</p>
 <label for="verbSearch">Buscar verbo</label><input id="verbSearch" type="search" value="${esc(q)}" placeholder="Ex.: go, comer, have" autocomplete="off">
 <div class="seg" style="margin:1rem 0" role="group" aria-label="Categoria">${cats.map(c=>`<button data-action="verb-cat" data-cat="${esc(c)}" aria-pressed="${c===cat}">${esc(c)}</button>`).join('')}</div>
 <p role="status">${list.length} verbo(s)</p><div class="verb-grid">${list.map(v=>`
  <button class="verb-card" data-action="verb" data-id="${v.id}"><span class="base" lang="en">${esc(v.base)}</span>
  ${pronCue(v.base)}<br><strong>${esc(v.pt)}</strong><br><span class="muted" lang="en">${esc(v.base)} → ${esc(v.past)} → ${esc(v.part)}</span>
  ${v.irr?'<br><span class="tag">irregular</span>':''}${D.stative.includes(v.id)?' <span class="tag">estado</span>':''}</button>`).join('')||'<p>Nenhum verbo encontrado.</p>'}</div>`}
export function verbSheet(v){const coll=D.colloc[v.id]||[],tip=D.brTips[v.id];
 return `<h2 id="sheetTitle" class="big-verb" lang="en">${esc(v.base)}</h2><p>${pronCue(v.base)} <strong>${esc(v.pt)}</strong>
 ${v.irr?'<span class="tag">irregular — decorar</span>':'<span class="tag">regular +ed</span>'}
 ${D.stative.includes(v.id)?'<span class="tag">verbo de estado: quase nunca -ing</span>':''}</p>
 <div class="forms">${[['base',v.base],['he/she/it',v.third],['-ing',v.ing],['passado',v.pastFull||v.past],['particípio',v.part]].map(([k,f])=>
  `<div class="form-box"><small>${k}</small><strong lang="en">${esc(f||'—')}</strong><br>${pronCue(f)}</div>`).join('')}</div>
 ${ex(v.exEn,v.exPt)}${tip?`<div class="example"><strong>Dica para brasileiros:</strong> ${tip}</div>`:''}
 ${coll.length?`<h3>Combinações úteis</h3><p>${coll.map(c=>`<span class="tag" lang="en">${esc(c)}</span>`).join(' ')}</p>`:''}
 <div class="actions"><button class="btn-soft" data-action="verb-prev" data-id="${v.id}">${icon('arrowLeft')} Anterior</button>
 <button class="btn-soft" data-action="verb-next" data-id="${v.id}">Próximo ${icon('arrowRight')}</button></div>`}
const TABS={pres:['Presente','base • -s • -ing'],past:['Passado','simple past'],part:['Particípio','have + particípio'],prep:['Combinações','verbo + preposição']};
export function dailyRound(tab){
 const key=tab==='prep'?'verb-lab-v36-round-prep':'verb-lab-v36-round';
 try{const r=JSON.parse(sessionStorage.getItem(key)||'null');
  if(r&&r.date===today){const src=tab==='prep'?D.prep:D.verbs;const a=r.ids.map(id=>src.find(v=>v.id===id)).filter(Boolean);if(a.length===3)return a}}catch{}
 return newRound(tab)}
export function newRound(tab){const src=tab==='prep'?D.prep:D.verbs;
 let picks=shuffle(src).slice(0,3);
 if(tab!=='prep'){const w=Object.keys(S.wrong).sort((a,b)=>S.wrong[b]-S.wrong[a]).map(id=>D.verbs.find(v=>v.id===id)).find(Boolean);
  if(w&&!picks.includes(w))picks=[w,...picks.slice(0,2)]}
 try{sessionStorage.setItem(tab==='prep'?'verb-lab-v36-round-prep':'verb-lab-v36-round',JSON.stringify({date:today,ids:picks.map(v=>v.id)}))}catch{}
 return picks}
export function dailyPage(tab='pres',idx=0){const round=dailyRound(tab),v=round[Math.min(idx,2)];
 const tabs=Object.entries(TABS).map(([id,[n]])=>`<a class="chip" href="#/dia/${id}" aria-pressed="${id===tab}" style="text-decoration:none;display:inline-flex;align-items:center">${n}</a>`).join(' ');
 const body=tab==='prep'?`<p class="big-verb" lang="en">${esc(v.base)}</p><p>${pronCue(v.base)} <strong>${esc(v.pt)}</strong></p>${ex(v.exEn,v.exPt)}`
 :`<p class="big-verb" lang="en">${esc(v.base)}</p><p>${pronCue(v.base)} <strong>${esc(v.pt)}</strong> ${v.irr?'<span class="tag">irregular</span>':'<span class="tag">regular</span>'}</p>
   <div class="forms">${[['base',v.base],['he/she/it',v.third],['-ing',v.ing],['passado',v.pastFull||v.past],['particípio',v.part]].map(([k,f])=>`<div class="form-box"><small>${k}</small><strong lang="en">${esc(f||'—')}</strong><br>${pronCue(f)}</div>`).join('')}</div>${ex(v.exEn,v.exPt)}`;
 return `<h1>Verbos de hoje</h1><p class="muted">${esc(TABS[tab][1])} • verbo ${idx+1} de 3</p>
 <div class="seg" role="group" aria-label="Área">${tabs}</div>
 <section class="card" style="margin-top:1rem">${body}
 <div class="stepper">${idx>0?`<a class="btn-soft" href="#/dia/${tab}/${idx-1}">${icon('arrowLeft')} Anterior</a>`:'<span></span>'}
 ${idx<2?`<a class="btn-primary" href="#/dia/${tab}/${idx+1}">Próximo verbo ${icon('arrowRight')}</a>`:`<button class="btn-primary" data-action="quiz-daily" data-tab="${tab}">Praticar estes verbos</button>`}</div>
 <div class="actions"><button class="btn-soft" data-action="new-round" data-tab="${tab}">${icon('refresh')} Novos verbos</button>
 <button class="btn-soft" data-action="quiz-daily" data-tab="${tab}">Praticar agora</button></div></section>`}
export function errorsPage(){const sum=srsSummary(S.srs,today);
 const fmt=d=>d?new Date(d+'T12:00:00').toLocaleDateString('pt-BR',{day:'numeric',month:'long'}):'';
 const title=sum.due?sum.due+' item(ns) para revisar hoje':sum.total?'Nada vencendo hoje':'Nenhuma revisão guardada ainda';
 const body=sum.due?'São os itens que você errou ou praticou e que voltaram na hora certa. Acertando, eles demoram mais para voltar (1, 3, 7, até 21 dias). Errando, voltam hoje mesmo.'
  :sum.total?'Próxima revisão: '+fmt(sum.nextDue)+'. Você pode praticar antes, se quiser.'
  :'Quando você praticar, os itens entram na revisão espaçada e voltam depois de 1, 3, 7 e 21 dias.';
 return `<h1>Revisar</h1><section class="card hero"><h2>${title}</h2><p>${body}</p>
 ${sum.due?'<div class="actions"><button class="btn-primary" data-action="quiz-missed">Revisar agora</button></div>':''}
 ${sum.future?'<div class="actions"><button class="btn-soft" data-action="quiz-future">Praticar os próximos ('+sum.future+')</button></div>':''}
 <div class="actions"><button class="btn-soft" data-action="keep">Revisão rápida • 5 min</button></div></section>`}
export function chartPage(){const rows=D.verbs.filter(v=>v.irr).map(v=>`<tr><td lang="en"><strong>${esc(v.base)}</strong></td><td lang="en">${esc(v.pastFull||v.past)}</td><td lang="en">${esc(v.part)}</td><td>${esc(v.pt)}</td></tr>`).join('');
 return `<h1>Tabela de irregulares</h1><p class="muted">${D.verbs.filter(v=>v.irr).length} verbos irregulares.</p>
 <div class="actions no-print"><button class="btn-primary" data-action="print">Imprimir / salvar PDF</button></div>
 <div class="table-wrap"><table><caption class="sr-only">Verbos irregulares: base, passado, particípio e tradução</caption>
 <thead><tr><th scope="col">Base</th><th scope="col">Passado</th><th scope="col">Particípio</th><th scope="col">Português</th></tr></thead><tbody>${rows}</tbody></table></div>`}
export function helpPage(){return `<h1>Ajuda e guia</h1><section class="card">
 <h2>Como usar, em 4 passos</h2><ol>
 <li><strong>Início:</strong> toque em “Estudar a lição” para abrir a próxima lição do seu nível. As lições seguem a ordem do Nível 1 ao Nível 4, mas você pode abrir qualquer uma.</li>
 <li><strong>Estude:</strong> leia os usos e ouça os exemplos com o botão “Ouvir”.</li>
 <li><strong>Pratique:</strong> responda às perguntas. Você tem uma segunda chance em cada pergunta.</li>
 <li><strong>Revise:</strong> o que você erra ou pratica volta na aba “Revisar” depois de 1, 3, 7 e 21 dias, até fixar.</li>
 <li><strong>Produza:</strong> em cada lição, “Escrever frases” pede a frase inteira a partir do português. Onde o navegador reconhece voz, “Falar frases” ouve você falar.</li></ol>
 <p>XP são pontos por acertar. Sequência são os dias seguidos praticando. Tudo fica salvo só neste aparelho.</p>
 <p>A pronúncia escrita é aproximada, para ler como português. A parte em MAIÚSCULAS é a sílaba forte. Não acrescente “i” no final das palavras.</p></section>
 <section class="card" style="margin-top:1rem"><h2>Perguntas frequentes</h2>
 ${[['Preciso de internet?','Depois do primeiro acesso, o app fica salvo no aparelho e funciona offline.'],
    ['Perdi meu progresso?','O progresso fica no navegador deste aparelho e não passa para outro aparelho. Não limpe os dados do site.'],
    ['O app grava minha voz?','Não. Quem reconhece a voz é o navegador; o Verb Lab não grava nem guarda áudio.'],
    ['O texto está pequeno.','Use os botões A− e A+ no topo, ou em Opções.'],
    ['Sou professor. Posso mandar um link com áreas escolhidas?','Sim: em Opções, monte o link da turma e copie.']]
   .map(([q,a])=>`<details class="acc"><summary>${q}${icon('chevronDown')}</summary><div class="acc-body"><p>${a}</p></div></details>`).join('')}
 </section>`}
export function welcomeSheet(){const modes=[['basic','Começando','Presente e passado','She goes • I went'],
 ['intermediate','Construindo','Formas e combinações','has gone • get up'],['advanced','Avançado','Uso natural e manutenção',"I've already • get up"]];
 return `<h2 id="sheetTitle">Como você quer praticar?</h2><p class="muted">Você pode mudar depois em Opções.</p>
 <div class="grid">${modes.map(([id,n,s,ex])=>`<button class="verb-card" data-action="welcome-level" data-level="${id}">
 <strong style="font-size:1.4rem">${n}</strong><br>${s}<br><span class="muted" lang="en">${ex}</span></button>`).join('')}</div>
 <p><a href="#/licoes" data-action="close-sheet-link">Prefiro escolher uma lição</a></p>`}
