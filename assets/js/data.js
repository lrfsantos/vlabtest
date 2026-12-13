export const D={curriculum:null,verbs:[],prep:[],pron:{},brTips:{},colloc:{},micro:[],stative:[],alt:{},lessons:{}};
const j=p=>fetch(p,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status+' em '+p);return r.json()});
export async function loadData(){
 const [curriculum,verbs,prep,pron,brTips,colloc,micro,stative,alt]=await Promise.all([
  j('data/curriculum.json'),j('data/verbs.json'),j('data/prep.json'),j('data/pronunciation.json'),
  j('data/br-tips.json'),j('data/collocations.json'),j('data/micro-keep.json'),j('data/stative.json'),j('data/alt-forms.json')]);
 Object.assign(D,{curriculum,verbs,prep,pron,brTips,colloc,micro,stative,alt});
 return D; /* lições são preguiçosas: só baixam quando abertas/praticadas */
}
export const allForms=()=>D.curriculum.groups.flatMap(g=>g.forms.map(f=>({...f,group:g})));
export const pronFor=w=>D.pron[w]||D.pron[String(w||'').toLowerCase()]||'';
export async function loadLesson(id){if(!D.lessons[id])D.lessons[id]=await j('data/lessons/'+id+'.json');return D.lessons[id]}
export async function loadAllLessons(){await Promise.all(allForms().map(f=>loadLesson(f.id)));return D.lessons}
