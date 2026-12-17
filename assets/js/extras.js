import {esc,shuffle,icon} from './utils.js?v=29';
import {D} from './data.js?v=29';
import {speaker,pronCue,sentencePron,pronLegendHtml} from './speech.js?v=29';
/* Áreas novas (?v=29): phrasal verbs expandido, vocabulário por tema e
   escuta. Mesmo desenho do resto: estudar antes de praticar, pronúncia
   pt-BR com comparação visível, prática curta entrando no SRS existente.
   Sem sistema paralelo: os itens viram perguntas do quiz comum. */
const ex=(en,pt)=>`<div class="example"><div class="en" lang="en">${esc(en)}</div>${sentencePron(en)}<div class="muted">${esc(pt||'')}</div><div class="actions">${speaker(en)}</div></div>`;
const item=(id,prompt,answer,options,full,pt,explanation,label)=>({id,kind:'mc',prompt,answer,
 options,accept:[answer],acceptFull:[],formats:['mc','typed'],
 hint:'Pense no sentido em português: '+pt,full,pt,explanation,label,tries:0});

/* ---------- Phrasal verbs ---------- */
export const phrasalGroups=()=>D.phrasal?.groups||[];
export const phrasalItems=()=>phrasalGroups().flatMap(g=>g.items);
export function phrasalPage(){
 const total=phrasalItems().length;
 return `<h1>Phrasal verbs</h1><p class="muted">${total} combinações em ${phrasalGroups().length} verbos. O sentido muda com a partícula: estude um verbo de cada vez e depois pratique.</p>
 ${pronLegendHtml()}
 <div class="grid mt-1">${phrasalGroups().map(g=>`
  <a class="lesson-row" href="#/phrasal/${g.id}"><span><strong lang="en">${esc(g.verb)}</strong>
  <small>${g.items.map(i=>esc(i.base)).join(' • ')}</small></span>${icon('chevron')}</a>`).join('')}</div>`}
export function phrasalGroupPage(id){
 const g=phrasalGroups().find(x=>x.id===id)||phrasalGroups()[0];
 if(!g)return '<h1>Phrasal verbs</h1><p>Nada aqui ainda.</p>';
 return `<p><a href="#/phrasal">${icon('arrowLeft')} Todos os phrasal verbs</a></p>
 <section class="card hero"><span class="tag">Phrasal verbs</span>
 <h1 lang="en">${esc(g.verb)}</h1><p>Estude cada combinação com o sentido em português. Depois pratique.</p>
 <div class="actions"><button class="btn-primary" data-action="quiz-phrasal" data-id="${g.id}">Praticar ${esc(g.verb)}</button></div></section>
 ${pronLegendHtml()}
 ${g.items.map(i=>`<section class="card mt-1"><h2 lang="en">${esc(i.base)}</h2>
  <p>${pronCue(i.base)} <strong>${esc(i.pt)}</strong></p><div class="actions">${speaker(i.base)}</div>
  ${i.note?`<p class="muted">${esc(i.note)}</p>`:''}${ex(i.exEn,i.exPt)}</section>`).join('')}
 <div class="actions mt-1"><button class="btn-primary" data-action="quiz-phrasal" data-id="${g.id}">Praticar ${esc(g.verb)}</button></div>`}
export function phrasalQuiz(id){
 const g=phrasalGroups().find(x=>x.id===id);if(!g)return[];
 const all=phrasalItems();
 return shuffle(g.items).slice(0,6).map(i=>{
  const distractors=shuffle(all.filter(x=>x.id!==i.id&&x.pt!==i.pt)).slice(0,3).map(x=>x.base);
  const [first,...rest]=i.base.split(' ');
  const blanked=i.exEn.replace(new RegExp('\\b\\w*'+first.slice(0,3)+'\\w*\\s+'+rest.join('\\s+')+'\\b','i'),'___');
  const prompt=blanked.includes('___')
   ?'Complete com a combinação que significa “'+i.pt+'”: '+blanked
   :'Qual combinação significa “'+i.pt+'”?';
  return item(i.id,prompt,i.base,shuffle([i.base,...distractors]),i.exEn,i.exPt,
   i.base+' = '+i.pt+(i.note?' '+i.note:''),'Phrasal verbs • '+g.verb)});
}
export function phrasalItemById(id){
 const i=phrasalItems().find(x=>x.id===id);if(!i)return null;
 const g=phrasalGroups().find(x=>x.items.includes(i));
 return phrasalQuiz(g.id).find(q=>q.id===id)||null;
}

/* ---------- Vocabulário por tema ---------- */
export const vocabThemes=()=>D.vocab?.themes||[];
export function vocabPage(){
 const total=vocabThemes().reduce((n,t)=>n+t.words.length,0);
 return `<h1>Vocabulário por tema</h1><p class="muted">${total} palavras em ${vocabThemes().length} temas. Estude o tema e depois pratique; o que você praticar volta na revisão.</p>
 ${pronLegendHtml()}
 <div class="grid mt-1">${vocabThemes().map(t=>`
  <a class="lesson-row" href="#/vocab/${t.id}"><span><strong>${esc(t.name)}</strong>
  <small>${esc(t.desc)} ${t.words.length} palavras.</small></span>${icon('chevron')}</a>`).join('')}</div>`}
export function vocabThemePage(id){
 const t=vocabThemes().find(x=>x.id===id)||vocabThemes()[0];
 if(!t)return '<h1>Vocabulário por tema</h1><p>Nada aqui ainda.</p>';
 return `<p><a href="#/vocab">${icon('arrowLeft')} Todos os temas</a></p>
 <section class="card hero"><span class="tag">Vocabulário</span><h1>${esc(t.name)}</h1>
 <p>${esc(t.desc)} Ouça cada palavra, leia a pronúncia e depois pratique.</p>
 <div class="actions"><button class="btn-primary" data-action="quiz-vocab" data-id="${t.id}">Praticar ${esc(t.name)}</button></div></section>
 ${pronLegendHtml()}
 <div class="verb-grid mt-1">${t.words.map(w=>`
  <div class="verb-card"><span class="base" lang="en">${esc(w.en)}</span>
  ${pronCue(w.en)}<br><strong>${esc(w.pt)}</strong>
  <div class="actions">${speaker(w.en)}</div></div>`).join('')}</div>
 <div class="actions mt-1"><button class="btn-primary" data-action="quiz-vocab" data-id="${t.id}">Praticar ${esc(t.name)}</button></div>`}
export function vocabQuiz(id){
 const t=vocabThemes().find(x=>x.id===id);if(!t)return[];
 return shuffle(t.words).slice(0,6).map((w,i)=>{
  const distractors=shuffle(t.words.filter(x=>x.en!==w.en)).slice(0,3).map(x=>x.en);
  const prompt=i%2?'Como se diz “'+w.pt+'” em inglês?'
   :'Complete com a palavra que significa “'+w.pt+'”: ___';
  return item('vocab-'+t.id+'-'+w.en,prompt,w.en,shuffle([w.en,...distractors]),
   w.en,w.pt,w.en+' = '+w.pt,'Vocabulário • '+t.name)});
}
export function vocabItemById(id){
 for(const t of vocabThemes())for(const w of t.words)
  if('vocab-'+t.id+'-'+w.en===id){
   const distractors=shuffle(t.words.filter(x=>x.en!==w.en)).slice(0,3).map(x=>x.en);
   return item(id,'Como se diz “'+w.pt+'” em inglês?',w.en,
    shuffle([w.en,...distractors]),w.en,w.pt,w.en+' = '+w.pt,'Vocabulário • '+t.name);}
 return null;
}

/* ---------- Escuta ---------- */
export const dialogues=()=>D.listening?.dialogues||[];
export function listeningPage(){
 return `<h1>Escuta</h1><p class="muted">${dialogues().length} diálogos curtos. Ouça, responda à pergunta e só depois veja o texto com pronúncia. Quem não pode ouvir pode ler a transcrição antes de responder.</p>
 ${pronLegendHtml()}
 <div class="grid mt-1">${dialogues().map(d=>`
  <a class="lesson-row" href="#/escuta/${d.id}"><span><strong>${esc(d.name)}</strong>
  <small>${esc(d.desc)} • ${d.lines.length} falas</small></span>${icon('chevron')}</a>`).join('')}</div>`}
export function listeningDialoguePage(id){
 const d=dialogues().find(x=>x.id===id)||dialogues()[0];
 if(!d)return '<h1>Escuta</h1><p>Nada aqui ainda.</p>';
 const spoken=d.lines.map(l=>l.en).join(' ');
 return `<p><a href="#/escuta">${icon('arrowLeft')} Todos os diálogos</a></p>
 <section class="card hero"><span class="tag">Escuta</span><h1>${esc(d.name)}</h1>
 <p>${esc(d.desc)}. Ouça o diálogo inteiro, quantas vezes quiser. Depois responda.</p>
 <div class="actions"><button type="button" class="speaker" data-action="play-dialogue" data-id="${d.id}" data-text="${esc(spoken)}" aria-label="Ouvir o diálogo gravado, duas vozes em ritmo natural">${icon('sound')} Ouvir o diálogo</button>
 <button type="button" class="speaker" data-action="play-dialogue-slow" data-id="${d.id}" data-text="${esc(spoken)}" aria-label="Ouvir o diálogo gravado bem devagar">Devagar</button></div>
 <p class="muted">Áudio gravado com duas vozes, em ritmo lento. Nada é gravado do seu aparelho.</p>
 <details class="acc"><summary>Não posso ouvir: ler a transcrição${icon('chevronDown')}</summary>
 <div class="acc-body">${d.lines.map(l=>ex(l.en,l.pt)).join('')}</div></details>
 <div class="actions"><button class="btn-primary" data-action="quiz-listening" data-id="${d.id}">Responder à pergunta</button></div></section>
 ${pronLegendHtml()}`}
export function listeningQuiz(id){
 const d=dialogues().find(x=>x.id===id);if(!d)return[];
 const q=d.question,answer=q.options[q.answer];
 const transcript=d.lines.map(l=>l.en).join(' ');
 const transcriptPt=d.lines.map(l=>l.pt).join(' ');
 const it=item('listen-'+d.id,q.prompt,answer,shuffle([...q.options]),
  transcript,transcriptPt,q.explanation,'Escuta • '+d.name);
 it.hint='Ouça de novo em Devagar e preste atenção nas palavras-chave.';
 return [it];
}
export function listeningItemById(id){
 const d=dialogues().find(x=>'listen-'+x.id===id);
 return d?listeningQuiz(d.id)[0]:null;
}
export function extraItemById(id){
 return phrasalItemById(id)||vocabItemById(id)||listeningItemById(id);
}
export function extraValidIds(){
 const ids=new Set();
 phrasalItems().forEach(i=>ids.add(i.id));
 vocabThemes().forEach(t=>t.words.forEach(w=>ids.add('vocab-'+t.id+'-'+w.en)));
 dialogues().forEach(d=>ids.add('listen-'+d.id));
 return ids;
}
