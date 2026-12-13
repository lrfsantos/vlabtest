import {dayStr} from './utils.js?v=10';
import {scheduleSrs} from './study.js?v=10';
/* Compatibilidade máxima: lê v35/v36 (live v39) e v40, grava em v41
   E espelha o progresso principal de volta em v36/v40, para rollback sem perda. */
export const P='verb-lab-v41-';
const OLD=['verb-lab-v36-','verb-lab-v40-','verb-lab-v35-'];
const get=(p,k)=>{try{return localStorage.getItem(p+k)}catch{return null}};
const set=(p,k,v)=>{try{localStorage.setItem(p+k,String(v))}catch{}};
const first=k=>{let v=get(P,k);if(v!==null)return v;for(const p of OLD){v=get(p,k);if(v!==null)return v}return null};
const parse=(v,f)=>{try{return JSON.parse(v??'')??f}catch{return f}};
function mergeObj(k){const o={};for(const p of [...OLD].reverse())Object.assign(o,parse(get(p,k),{}));Object.assign(o,parse(get(P,k),{}));return o}
export const S={
 level:first('level')||'basic', keep:first('keep')==='1',
 tabs:parse(first('tabs'),null), groups:parse(first('groups'),null),
 tab:first('tab')||'pres', form:first('form')||null,
 seen:mergeObj('seen'), wrong:mergeObj('wrong'),
 xp:Math.max(0,...[P,...OLD].map(p=>parseInt(get(p,'xp')||'0',10)||0)),
 streak:Math.max(0,...[P,...OLD].map(p=>parseInt(get(p,'streak')||'0',10)||0)),
 last:first('last')||'', done:parse(first('done'),null),
 lessonsDone:parse(get(P,'lessons-done'),{}),
 theme:first('theme')||'auto', ts:first('ts'), spacing:first('spacing'),
 noConfetti:first('no-confetti')==='1', guide:first('guide'),
 transparency:get(P,'transparency')||'auto',
 daily:parse(get(P,'daily'),null), practicedDays:parse(get(P,'practiced-days'),[]),
 srs:parse(get(P,'srs'),{}),
};
export const today=dayStr(), yesterday=dayStr(-1);
if(S.last&&S.last!==today&&S.last!==yesterday)S.streak=0;
if(!S.done||S.done.date!==today)S.done={date:today,scores:{}};
export const DAILY_GOAL=20;
/* SRS só em chave v41 nova (verb-lab-v41-srs): rollback para v36/v40 não
   perde XP/erros, só a fila de revisão. Erros antigos entram vencendo hoje. */
if(!S.srs||typeof S.srs!=='object'||Array.isArray(S.srs))S.srs={};
for(const [id,n] of Object.entries(S.wrong))
 if(n>0&&!S.srs[id])S.srs[id]={stage:0,due:today,last:'',lapses:n,reps:0};
export function recordSrs(id,outcome){
 const key=String(id||'').replace(/-typed$/,'');
 if(!key)return;
 S.srs[key]=scheduleSrs(S.srs[key],outcome,today);
}
if(!S.daily||S.daily.date!==today)S.daily={date:today,xp:0,goal:DAILY_GOAL,celebrated:false};
if(!Array.isArray(S.practicedDays))S.practicedDays=[];
if(S.last&&!S.practicedDays.includes(S.last))S.practicedDays.push(S.last);
export function save(){
 const core={seen:JSON.stringify(S.seen),wrong:JSON.stringify(S.wrong),xp:S.xp,streak:S.streak,last:S.last,done:JSON.stringify(S.done),level:S.level};
 for(const [k,v] of Object.entries(core)){set(P,k,v);set('verb-lab-v36-',k,v);set('verb-lab-v40-',k,v)}
 set(P,'lessons-done',JSON.stringify(S.lessonsDone));
 set(P,'daily',JSON.stringify(S.daily));set(P,'practiced-days',JSON.stringify(S.practicedDays.slice(-60)));
 set(P,'srs',JSON.stringify(S.srs));
 if(S.form)set(P,'form',S.form); set(P,'tab',S.tab);
 if(S.tabs){set(P,'tabs',JSON.stringify(S.tabs));set('verb-lab-v36-','tabs',JSON.stringify(S.tabs))}
 set(P,'keep',S.keep?'1':'0');set('verb-lab-v36-','keep',S.keep?'1':'0');
}
export function setPref(k,v){S[k]=v;set(P,k==='noConfetti'?'no-confetti':k,v==='true'?'1':v);if(['theme','ts','spacing'].includes(k)){set('verb-lab-v36-',k,v);set('verb-lab-v40-',k,v)}}
export const levelName=()=>({basic:'Começando',intermediate:'Construindo',advanced:'Avançado'}[S.level]||'Começando');
export const xpLevel=()=>Math.floor(S.xp/100)+1;

/* XP ganho: atualiza total, meta do dia, sequência e histórico de dias.
   Chaves novas só em v41; progresso antigo (v36/v40) continua lido/espelhado em save(). */
export function gainXp(g){
 const before=S.daily.xp;S.xp+=g;S.daily.xp+=g;
 if(S.last!==today){S.streak=S.last===yesterday?S.streak+1:1;S.last=today}
 if(!S.practicedDays.includes(today))S.practicedDays.push(today);
 const goalJustMet=before<S.daily.goal&&S.daily.xp>=S.daily.goal&&!S.daily.celebrated;
 if(goalJustMet)S.daily.celebrated=true;
 save();return{goalJustMet};
}
export function last7Days(){
 const names=['dom','seg','ter','qua','qui','sex','sáb'],out=[];
 for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);
  const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  out.push({key,label:names[d.getDay()],practiced:S.practicedDays.includes(key),isToday:i===0})}
 return out;
}
