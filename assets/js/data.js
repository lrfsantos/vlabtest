export const D={curriculum:null,verbs:[],prep:[],pron:{},brTips:{},colloc:{},micro:[],stative:[],alt:{},lessons:{},phrasal:{groups:[]},vocab:{themes:[]},listening:{dialogues:[]}};
const j=async p=>{let last;for(let i=0;i<2;i++){try{
 const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);
 const r=await fetch(p,{cache:'no-cache',signal:c.signal});clearTimeout(t);
 if(!r.ok)throw new Error('HTTP '+r.status+' em '+p);
 const txt=await r.text();if(!txt.trim())throw new Error('Arquivo vazio em '+p);
 return JSON.parse(txt)}catch(e){last=e}}throw last};
export async function loadData(){
 const [curriculum,verbs,prep,pron,brTips,colloc,micro,stative,alt,phrasal,vocab,listening]=await Promise.all([
  j('data/curriculum.json'),j('data/verbs.json'),j('data/prep.json'),j('data/pronunciation.json'),
  j('data/br-tips.json'),j('data/collocations.json'),j('data/micro-keep.json'),j('data/stative.json'),j('data/alt-forms.json'),j('data/phrasal.json'),j('data/vocab.json'),j('data/listening.json')]);
 Object.assign(D,{curriculum,verbs,prep,pron,brTips,colloc,micro,stative,alt,phrasal,vocab,listening});
 return D; /* lições são preguiçosas: só baixam quando abertas/praticadas */
}
/* Currículo: groups = famílias gramaticais (presente/passado/futuro/...);
   levels + path = mapa de estudo (nível, ordem recomendada, pré-requisitos).
   allForms devolve as lições já na ordem do path, com nível e pré-requisitos.
   Trilha nova entra no path com outro track; só aparece quem tem lição. */
export const curriculumLevels=()=>(D.curriculum.levels||[]).slice().sort((a,b)=>a.order-b.order);
export const curriculumPath=track=>(D.curriculum.path||[])
 .filter(p=>!track||p.track===track).slice().sort((a,b)=>a.order-b.order);
export const tracksWithLessons=()=>(D.curriculum.tracks||[])
 .filter(t=>curriculumPath(t.id).length);
export const allForms=()=>{
 const meta=new Map(curriculumPath().map(p=>[p.id,p]));
 const levels=new Map(curriculumLevels().map(l=>[l.id,l]));
 const fromGroups=D.curriculum.groups.flatMap(g=>g.forms.map(f=>{
   const m=meta.get(f.id)||{};
   return{...f,group:g,track:m.track||'verbs',level:levels.get(m.level)||null,
    levelId:m.level||null,order:m.order||999,prerequisites:m.prerequisites||[]};
  }));
 /* Lição só no path (trilha nova) também aparece: o path é a fonte da
    ordem/nível, groups é só agrupamento gramatical. */
 const known=new Set(fromGroups.map(f=>f.id));
 const fromPath=curriculumPath().filter(p=>!known.has(p.id)).map(p=>({
  id:p.id,name:p.name||p.id,group:null,track:p.track||'verbs',
  level:levels.get(p.level)||null,levelId:p.level||null,
  order:p.order||999,prerequisites:p.prerequisites||[]}));
 return [...fromGroups,...fromPath].sort((a,b)=>a.order-b.order);
};
export const lessonMeta=id=>allForms().find(f=>f.id===id)||null;
export const pronFor=w=>D.pron[w]||D.pron[String(w||'').toLowerCase()]||'';
export async function loadLesson(id){if(!D.lessons[id])D.lessons[id]=await j('data/lessons/'+id+'.json');return D.lessons[id]}
export async function loadAllLessons(){await Promise.all(allForms().map(f=>loadLesson(f.id)));return D.lessons}
