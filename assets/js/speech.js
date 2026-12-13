import {esc,toast,icon} from './utils.js?v=12';import {pronFor,D} from './data.js?v=12';
let voice=null,local=[];
function init(){try{const vs=speechSynthesis.getVoices();local=vs.filter(v=>v.localService&&v.lang?.toLowerCase().startsWith('en'));
 voice=vs.find(v=>v.lang?.toLowerCase().replace('_','-')==='en-us'&&v.localService)||vs.find(v=>v.lang?.toLowerCase().startsWith('en'))||null}catch{}}
if(typeof window!=='undefined'&&'speechSynthesis' in window){init();speechSynthesis.onvoiceschanged=init}
export function speak(text,btn,rate=1){try{
 if(!('speechSynthesis' in window)){toast('Áudio não suportado neste navegador');return}
 speechSynthesis.cancel();btn?.classList.add('playing');
 const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=rate;
 if(rate<.9&&(local[0]||voice?.localService))u.voice=local[0]||voice;else if(voice)u.voice=voice;
 u.onend=u.onerror=()=>btn?.classList.remove('playing');speechSynthesis.speak(u);
}catch{toast('Não consegui tocar o áudio')}}
export const speaker=(text,label='Ouvir')=>`<button type="button" class="speaker" data-action="speak" data-text="${esc(text)}" aria-label="Ouvir em inglês: ${esc(text)}">${icon('sound')} ${esc(label)}</button>
 <button type="button" class="speaker" data-action="speak-slow" data-text="${esc(text)}" aria-label="Ouvir devagar: ${esc(text)}">Devagar</button>`;
export function pronCue(word){
 const w=String(word||'').trim().toLowerCase();const p=pronFor(w);if(!p)return'';
 /* Aviso de "i" final SÓ na forma exata da lista curada (data/br-tips.json),
    palavras terminadas em consoante seca/cluster em que brasileiro adiciona i
    (like -> laiki). Nunca em palavra terminada em som vocálico (do, go, see)
    e nunca automático em frase inteira — sentencePron não mostra aviso. */
 const cfg=D.brTips['+final-i'];
 const warn=Array.isArray(cfg?.words)&&cfg.words.includes(w)&&!/[\s]/.test(w)&&!/[aeiouáéíóúâêôãõ]$/i.test(p);
 return `<span class="pron" aria-label="Pronúncia aproximada">${esc(p)}</span>${warn?`<span class="tag">Sem “i” no final: ${esc(p)}, não ${esc(p)}i</span>`:''}`}
/* Palavras fracas na frase: reduzidas e em minúsculas, para a sílaba forte
   das palavras de conteúdo se destacar (é assim que o inglês soa). */
const WEAK={the:'dhâ',a:'â',an:'ân',to:'tâ',of:'âv',for:'fâr',at:'ât',by:'bái',and:'ân',or:'âr',
 but:'bât',if:'if',as:'âz',than:'dhân',am:'âm',is:'iz',are:'âr',was:'uâz',were:'uâr',have:'hâv',
 has:'hâz',had:'hâd',do:'dâ',does:'dâz',did:'did',will:'uil',would:'uúd',can:'kân',could:'kúd',
 should:'shúd',must:'mâst',may:'mêi',might:'máit',shall:'shâl',he:'hii',she:'shii',it:'it',
 we:'uii',they:'dhêi',you:'iuu',i:'ái',me:'mii',him:'him',her:'hâr',us:'âs',them:'dhêm',
 my:'mái',your:'iór',his:'hiz',its:'its',our:'áu-âr',their:'dhéâr',this:'dhis',that:'dhét',
 there:'dhéâr',here:'híâr',in:'in',on:'ân',with:'uidh',from:'frâm',about:'â-báut',into:'ín-tu',
 been:'bin',being:'bii-ing',because:'bi-kâz',so:'sôu',when:'uén',where:'uéâr',what:'uât'};
const NUM1=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve',
 'thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const NUM10=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
function numWords(n){
 if(n<20)return[NUM1[n]];
 if(n<100)return[NUM10[Math.floor(n/10)],n%10?NUM1[n%10]:''].filter(Boolean);
 if(n<1000)return[NUM1[Math.floor(n/100)],'hundred',...(n%100?numWords(n%100):[])];
 if(n>=1000&&n<=2099){ /* ano: 2020 = twenty twenty, 2005 = two thousand five */
  const hi=Math.floor(n/100),lo=n%100;
  if(lo===0)return[...numWords(hi),'hundred'];
  if(lo<10)return[...numWords(hi),'oh',NUM1[lo]];
  return[...numWords(hi),...numWords(lo)];}
 if(n<10000)return[...numWords(Math.floor(n/1000)),'thousand',...(n%1000?numWords(n%1000):[])];
 return null;
}
function numberPron(tok){
 const n=parseInt(tok,10);const words=numWords(n);if(!words)return null;
 const parts=words.map(w=>w==='oh'?'ÔU':pronFor(w));
 return parts.every(Boolean)?parts.join(' '):null;
}
/* Pronúncia da frase inteira, palavra por palavra, no mesmo padrão das palavras
   isoladas (como se lê em português, sílaba forte em MAIÚSCULAS, palavras fracas
   reduzidas em minúsculas, números por extenso).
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
  if(/^\d+$/.test(t)){const np=numberPron(t);if(np){known++;return np}return t}
  if(/^[A-Za-z']+$/.test(t)){
   const low=t.toLowerCase();
   if(WEAK[low]){known++;return WEAK[low]}
   const p={ayem:'ÊI ÉM',piyem:'PII ÉM'}[low]||pronFor(low);
   if(p){known++;return p}return t}
  return t;
 }).join(' ').replace(/\s+([.,!?;:])/g,'$1').replace(/\s+/g,' ').trim();
 const total=words.length+tokens.filter(t=>/^\d+$/.test(t)).length;
 if(known/total<0.85)return'';
 return `<div class="pron pron-sentence" aria-label="Pronúncia aproximada da frase">${esc(out)}</div>`;
}
/* Produção oral sem custo: reconhecimento de voz embutido do navegador.
   O Verb Lab não grava, não envia e não guarda a voz; quem reconhece é o
   navegador (em alguns, o serviço de voz do próprio navegador). Onde não
   existe (Firefox, alguns iPhones), canRecognize()=false e o botão nem aparece. */
export const canRecognize=()=>typeof window!=='undefined'&&!!(window.SpeechRecognition||window.webkitSpeechRecognition);
export function recognizeOnce({onResult,onError,onEnd}={}){
 if(!canRecognize()){onError&&onError('unsupported');return null}
 try{
  const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
  const rec=new Rec();rec.lang='en-US';rec.interimResults=false;rec.maxAlternatives=3;
  let done=false;
  rec.onresult=e=>{
   const alts=[...e.results[0]].map(a=>a.transcript).filter(Boolean);
   done=true;onResult&&onResult(alts);
  };
  rec.onerror=e=>{if(!done){done=true;onError&&onError(e.error||'error')}};
  rec.onend=()=>{onEnd&&onEnd()};
  rec.start();return rec;
 }catch{onError&&onError('error');return null}
}
