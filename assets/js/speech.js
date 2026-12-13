import {esc,toast} from './utils.js?v=7';import {pronFor,D} from './data.js?v=7';
let voice=null,local=[];
function init(){try{const vs=speechSynthesis.getVoices();local=vs.filter(v=>v.localService&&v.lang?.toLowerCase().startsWith('en'));
 voice=vs.find(v=>v.lang?.toLowerCase().replace('_','-')==='en-us'&&v.localService)||vs.find(v=>v.lang?.toLowerCase().startsWith('en'))||null}catch{}}
if('speechSynthesis' in window){init();speechSynthesis.onvoiceschanged=init}
export function speak(text,btn,rate=1){try{
 if(!('speechSynthesis' in window)){toast('Áudio não suportado neste navegador');return}
 speechSynthesis.cancel();btn?.classList.add('playing');
 const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=rate;
 if(rate<.9&&(local[0]||voice?.localService))u.voice=local[0]||voice;else if(voice)u.voice=voice;
 u.onend=u.onerror=()=>btn?.classList.remove('playing');speechSynthesis.speak(u);
}catch{toast('Não consegui tocar o áudio')}}
export const speaker=(text,label='Ouvir')=>`<button type="button" class="speaker" data-action="speak" data-text="${esc(text)}" aria-label="Ouvir em inglês: ${esc(text)}">▶ ${esc(label)}</button>
 <button type="button" class="speaker" data-action="speak-slow" data-text="${esc(text)}" aria-label="Ouvir devagar: ${esc(text)}">Devagar</button>`;
export function pronCue(word){const p=pronFor(word);if(!p)return'';
 const cfg=D.brTips['+final-i'];const warn=cfg?.words?.includes(word)&&!/[aeiouáéíóúâêôãõ]$/.test(p);
 return `<span class="pron" aria-label="Pronúncia aproximada">${esc(p)}</span>${warn?`<span class="tag">Sem “i” no final: ${esc(p)}, não ${esc(p)}i</span>`:''}`}
/* Pronúncia da frase inteira, palavra por palavra, no mesmo padrão das palavras
   isoladas (como se lê em português, sílaba forte em maiúsculas).
   Só retorna linha se ≥85% das palavras estiverem no dicionário — nunca inventa. */
export function sentencePron(text){
 let clean=String(text||'').replace(/\([^)]*\)/g,' ').replace(/\/[^/]*\//g,' ')
  .replace(/\ba\.m\./gi,'ayem').replace(/\bp\.m\./gi,'piyem');
 const tokens=clean.match(/[A-Za-z']+|\d+|[^\sA-Za-z'\d]/g)||[];
 const words=tokens.filter(t=>/^[A-Za-z']+$/.test(t)&&!/^[AB]$/.test(t));
 if(words.length<2)return'';
 let known=0;
 const out=tokens.map(t=>{
  if(/^[AB]$/.test(t))return t+':';
  if(/^\d+$/.test(t))return t;
  if(/^[A-Za-z']+$/.test(t)){const p={ayem:'ÊI ÉM',piyem:'PII ÉM'}[t.toLowerCase()]||pronFor(t.toLowerCase());if(p){known++;return p}return t}
  return t;
 }).join(' ').replace(/\s+([.,!?;:])/g,'$1').replace(/\s+/g,' ').trim();
 if(known/words.length<0.85)return'';
 return `<div class="pron pron-sentence" aria-label="Pronúncia aproximada da frase">${esc(out)}</div>`;
}
