import {esc,shuffle} from './utils.js?v=5';
import {D,allForms,loadLesson,pronFor} from './data.js?v=5';
import {S,levelName,xpLevel,today} from './store.js?v=5';
import {speaker,pronCue} from './speech.js?v=5';
export const lessonDone=id=>!!(S.lessonsDone[id]||S.done.scores[id]||S.seen[today+'_'+id+'_seen']);
export function header(){document.getElementById('xpPill').textContent=S.xp+' XP';
 document.getElementById('streakPill').textContent='Sequência '+S.streak+(S.streak===1?' dia':' dias');
 document.getElementById('levelPill').textContent=levelName()+' • Nv '+xpLevel();
 const n=Object.values(S.wrong).filter(v=>v>0).length,b=document.getElementById('wrongBadge');
 b.hidden=!n;b.textContent=n}
function nextLesson(){return allForms().find(f=>f.id===S.form&&!lessonDone(f.id))||allForms().find(f=>!lessonDone(f.id))||allForms()[0]}
export function home(){const nxt=nextLesson(),done=allForms().filter(f=>lessonDone(f.id)).length,total=allForms().length;
 const wrongN=Object.values(S.wrong).filter(v=>v>0).length;
 return `<section class="card hero"><span class="tag">${esc(levelName())}</span>
 <h1 lang="en">${esc(nxt.name)}</h1>
 <div class="actions"><a class="btn-primary" href="#/licao/${nxt.id}">▶ Continuar: ${esc(nxt.name)}</a>
 <button class="btn-soft" data-action="keep">Keep Your English • 5 min</button></div></section>
 <div class="stat-grid">
  <div class="card stat"><b>${S.xp}</b>XP total<div class="progress" aria-hidden="true"><i style="width:${S.xp%100}%"></i></div><span class="muted">${S.xp%100}/100 para o nível ${xpLevel()+1}</span></div>
  <div class="card stat"><b>${S.streak}</b>dias de sequência</div>
  <div class="card stat"><b>${done}/${total}</b>lições concluídas</div>
  <div class="card stat"><b>${wrongN}</b>itens para revisar</div></div>
 <div class="grid grid2" style="margin-top:1rem">
  <section class="card"><h3>Verbos de hoje</h3><p class="muted">Presente, passado, particípio ou combinações.</p>
   <div class="actions"><a class="btn-primary" href="#/dia/pres">Começar</a></div></section>
  <section class="card"><h3>Revisar erros</h3><p class="muted">${wrongN?'Você tem '+wrongN+' item(ns) esperando revisão.':'Nenhum erro guardado.'}</p>
   <div class="actions"><a class="btn-soft" href="#/erros">Revisar agora</a></div></section>
  <section class="card"><h3>Explorar verbos</h3><p class="muted">${D.verbs.length} verbos com formas, pronúncia e exemplos.</p>
   <div class="actions"><a class="btn-soft" href="#/verbos">Explorar</a><a class="btn-soft" href="#/tabela">Tabela de irregulares</a></div></section>
  <section class="card"><h3>Ajuda</h3>
   <div class="actions"><a class="btn-soft" href="#/ajuda">Ajuda e guia</a></div></section></div>
 <h2>Lições</h2>${D.curriculum.groups.map(groupHtml).join('')}`}
function groupHtml(g,forms=g.forms){const done=g.forms.filter(f=>lessonDone(f.id)).length;
 return `<section aria-labelledby="g-${g.id}"><div class="group-head"><div><h3 id="g-${g.id}">${esc(g.name)}</h3>
 <p class="muted">${esc(g.desc)}</p></div><span class="tag">${done} de ${g.forms.length} concluídas</span></div>
 <div class="progress" role="progressbar" aria-label="Progresso em ${esc(g.name)}" aria-valuemin="0" aria-valuemax="${g.forms.length}" aria-valuenow="${done}"><i style="width:${g.forms.length?done/g.forms.length*100:0}%"></i></div>
 <div class="grid" style="margin-top:1rem">${forms.map((f,i)=>`<a class="lesson-row ${lessonDone(f.id)?'done':''}" href="#/licao/${f.id}">
  <span class="num" aria-hidden="true">${lessonDone(f.id)?'✓':i+1}</span><span><strong>${esc(f.name)}</strong>
  <small>${lessonDone(f.id)?'Concluída — toque para revisar':'Toque para estudar e praticar'}</small></span><span aria-hidden="true" style="margin-left:auto">›</span></a>`).join('')}</div></section>`}
export function lessonsPage(q=''){const query=q.trim().toLowerCase();
 const groups=D.curriculum.groups.map(g=>({g,forms:g.forms.filter(f=>!query||(f.name+' '+f.namePt).toLowerCase().includes(query))})).filter(x=>x.forms.length);
 return `<h1>Lições</h1><label for="lessonSearch">Buscar lição</label>
 <input id="lessonSearch" type="search" value="${esc(q)}" placeholder="Ex.: present, passado, modais" autocomplete="off">
 ${groups.map(x=>groupHtml(x.g,x.forms)).join('')||'<p>Nenhuma lição encontrada.</p>'}`}
const ex=(en,pt)=>`<div class="example"><div class="en" lang="en">${esc(en)}</div><div class="muted">${esc(pt||'')}</div><div class="actions">${speaker(en)}</div></div>`;
const acc=(title,open,body)=>body?`<details class="acc" ${open?'open':''}><summary>${esc(title)}<span aria-hidden="true">⌄</span></summary><div class="acc-body">${body}</div></details>`:'';
export async function lessonPage(id){const l=await loadLesson(id);S.form=id;
 const rows=a=>(a||[]).map(x=>`<p><strong>${esc(x.pt||x.section||'')}</strong></p>${x.pattern?`<p class="tag" lang="en">${esc(x.pattern)}</p>`:''}${x.example?ex(x.example,''):''}${(x.examples||[]).map(e=>ex(e.en,e.pt)).join('')}`).join('');
 return `<p><a href="#/licoes">← Todas as lições</a></p><section class="card hero">
 <span class="tag">${esc(l.namePt)}</span><h1 lang="en">${esc(l.name)}</h1><p>${esc(l.summaryPt)}</p>
 ${l.aux?`<p>Forma-chave: <strong lang="en">${esc(l.aux)}</strong></p>`:''}
 <div class="actions"><button class="btn-primary" data-action="quiz-lesson" data-id="${l.id}">Praticar esta lição</button>
 <button class="btn-soft" data-action="quiz-guided" data-id="${l.id}">Prática guiada</button></div></section>
 <div class="lesson-cols"><div>
 ${acc('Usos e significados',true,(l.meaningUses||[]).map(u=>`<p><strong>${esc(u.pt)}</strong></p>${ex(u.en,u.enPt)}`).join(''))}
 ${acc('Como formar',false,rows(l.formation))}
 ${acc('Concordância com o sujeito',false,rows(l.subjectAgreement))}
 ${acc('Ortografia',false,rows(l.spelling))}
 </div><div>
 ${acc('Pronúncia',false,rows(l.pronunciation))}
 ${acc('Erros comuns de quem fala português',false,(l.commonErrors||[]).map(e=>`<p><strong>${esc(e.pt)}</strong></p><p><span class="wrong-line" lang="en">✕ ${esc(e.wrong)}</span><br><span class="right-line" lang="en">✓ ${esc(e.right)}</span></p>`).join(''))}
 ${acc('Compare com outra forma',false,(l.contrast||[]).map(c=>`<p>${esc(c.pt)}</p>${c.en?ex(c.en,c.enPt):''}`).join(''))}
 ${acc('Exemplos',true,(l.examples||[]).map(e=>ex(e.en,e.pt)).join(''))}
 ${acc('Prática guiada (ver resposta)',false,(l.guidedPractice||[]).map((q,i)=>`<p lang="en"><strong>${esc(q.prompt)}</strong></p><p class="muted">${esc(q.pt||'')}</p>
   <button class="chip" data-action="reveal" data-i="${i}" aria-expanded="false">Ver resposta</button>
   <p id="reveal-${i}" hidden><strong lang="en">${esc(q.answer)}</strong> — ${q.explanation||''}</p>`).join(''))}
 </div></div>
 <div class="actions"><button class="btn-primary" data-action="quiz-lesson" data-id="${l.id}">Praticar e ganhar XP</button></div>`}
export function verbsPage(q='',cat='Todos'){const cats=['Todos','Irregulares',...new Set(D.verbs.map(v=>v.cat).filter(Boolean))];
 const list=D.verbs.filter(v=>(cat==='Todos'||(cat==='Irregulares'?v.irr:v.cat===cat))&&
  (!q||[v.base,v.pt,v.past,v.part,v.exEn].join(' ').toLowerCase().includes(q.toLowerCase())));
 return `<h1>Explorar verbos</h1><p class="muted">Busque em inglês ou português. Toque em um verbo para ver tudo.</p>
 <label for="verbSearch">Buscar verbo</label><input id="verbSearch" type="search" value="${esc(q)}" placeholder="Ex.: go, comer, have" autocomplete="off">
 <div class="seg" style="margin:1rem 0" role="group" aria-label="Categoria">${cats.map(c=>`<button data-action="verb-cat" data-cat="${esc(c)}" aria-pressed="${c===cat}">${esc(c)}</button>`).join('')}</div>
 <p role="status">${list.length} verbo(s)</p><div class="verb-grid">${list.map(v=>`
  <button class="card verb-card" data-action="verb" data-id="${v.id}"><span class="base" lang="en">${esc(v.base)}</span>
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
 <div class="actions"><button class="btn-soft" data-action="verb-prev" data-id="${v.id}">← Anterior</button>
 <button class="btn-soft" data-action="verb-next" data-id="${v.id}">Próximo →</button></div>`}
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
 <div class="stepper">${idx>0?`<a class="btn-soft" href="#/dia/${tab}/${idx-1}">← Anterior</a>`:'<span></span>'}
 ${idx<2?`<a class="btn-primary" href="#/dia/${tab}/${idx+1}">Próximo verbo →</a>`:`<button class="btn-primary" data-action="quiz-daily" data-tab="${tab}">Praticar estes verbos</button>`}</div>
 <div class="actions"><button class="btn-soft" data-action="new-round" data-tab="${tab}">↻ Novos verbos</button>
 <button class="btn-soft" data-action="quiz-daily" data-tab="${tab}">Praticar agora</button></div></section>`}
export function errorsPage(){const n=Object.values(S.wrong).filter(v=>v>0).length;
 return `<h1>Revisar erros</h1><section class="card hero"><h2>${n?n+' item(ns) para revisar':'Nenhum erro guardado'}</h2>
 <p>${n?'Pratique só o que você errou. Ao acertar, o item sai da lista.':'Quando errar uma pergunta, ela aparece aqui para você treinar de novo.'}</p>
 ${n?'<div class="actions"><button class="btn-primary" data-action="quiz-missed">Revisar agora</button></div>':''}
 <div class="actions"><button class="btn-soft" data-action="keep">Keep Your English • 5 min</button></div></section>`}
export function chartPage(){const rows=D.verbs.filter(v=>v.irr).map(v=>`<tr><td lang="en"><strong>${esc(v.base)}</strong></td><td lang="en">${esc(v.pastFull||v.past)}</td><td lang="en">${esc(v.part)}</td><td>${esc(v.pt)}</td></tr>`).join('');
 return `<h1>Tabela de irregulares</h1><p class="muted">${D.verbs.filter(v=>v.irr).length} verbos irregulares.</p>
 <div class="actions no-print"><button class="btn-primary" data-action="print">Imprimir / salvar PDF</button></div>
 <div class="table-wrap"><table><caption class="sr-only">Verbos irregulares: base, passado, particípio e tradução</caption>
 <thead><tr><th scope="col">Base</th><th scope="col">Passado</th><th scope="col">Particípio</th><th scope="col">Português</th></tr></thead><tbody>${rows}</tbody></table></div>`}
export function helpPage(){return `<h1>Ajuda e guia</h1><section class="card">
 <h2>Como usar, em 4 passos</h2><ol>
 <li><strong>Início:</strong> toque em “Continuar” para seguir a trilha.</li>
 <li><strong>Estude:</strong> leia os usos e ouça os exemplos com o botão “Ouvir”.</li>
 <li><strong>Pratique:</strong> responda às perguntas. Você tem uma segunda chance em cada pergunta.</li>
 <li><strong>Revise:</strong> seus erros ficam guardados na aba “Revisar”.</li></ol>
 <p>XP são pontos por acertar. Sequência são os dias seguidos praticando. Tudo fica salvo só neste aparelho.</p>
 <p>A pronúncia escrita é aproximada, para ler como português. A parte em MAIÚSCULAS é a sílaba forte. Não acrescente “i” no final das palavras.</p></section>
 <section class="card" style="margin-top:1rem"><h2>Perguntas frequentes</h2>
 ${[['Preciso de internet?','Depois do primeiro acesso, o app fica salvo no aparelho e funciona offline.'],
    ['Perdi meu progresso?','O progresso fica no navegador deste aparelho. Não limpe os dados do site.'],
    ['O texto está pequeno.','Use os botões A− e A+ no topo, ou em Opções.'],
    ['Sou professor. Posso mandar um link com áreas escolhidas?','Sim: em Opções, monte o link da turma e copie.']]
   .map(([q,a])=>`<details class="acc"><summary>${q}<span aria-hidden="true">⌄</span></summary><div class="acc-body"><p>${a}</p></div></details>`).join('')}
 </section>`}
export function welcomeSheet(){const modes=[['basic','Começando','Presente e passado','She goes • I went'],
 ['intermediate','Construindo','Formas e combinações','has gone • get up'],['advanced','Avançado','Uso natural e manutenção',"I've already • get up"]];
 return `<h2 id="sheetTitle">Como você quer praticar?</h2><p class="muted">Você pode mudar depois em Opções.</p>
 <div class="grid">${modes.map(([id,n,s,ex])=>`<button class="card verb-card" data-action="welcome-level" data-level="${id}">
 <strong style="font-size:1.4rem">${n}</strong><br>${s}<br><span class="muted" lang="en">${ex}</span></button>`).join('')}</div>
 <p><a href="#/licoes" data-action="close-sheet-link">Prefiro escolher uma lição</a></p>`}
