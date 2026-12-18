import {esc,toast,icon} from './utils.js?v=30';import {pronFor,D} from './data.js?v=30';
let voice=null,local=[];
function init(){try{const vs=speechSynthesis.getVoices();local=vs.filter(v=>v.localService&&v.lang?.toLowerCase().startsWith('en'));
 voice=vs.find(v=>v.lang?.toLowerCase().replace('_','-')==='en-us'&&v.localService)||vs.find(v=>v.lang?.toLowerCase().startsWith('en'))||null}catch{}}
if(typeof window!=='undefined'&&'speechSynthesis' in window){init();speechSynthesis.onvoiceschanged=init}
/* Áudio gravado (?v=30, velocidade 85: ritmo natural e claro) para frases
   de lição, phrasal verbs e quiz, em data/audio-NN.json buscados sob
   demanda e guardados pelo service worker. Texto sem gravação, ou qualquer
   falha, cai para a voz do navegador. Devagar = gravado a 0,65x. */
let currentAudio=null,audioIndex=null;const audioChunks={};
async function recordedSrc(text){
 const key=String(text||'').replace(/\s+/g,' ').trim();
 if(!audioIndex){const r=await fetch('data/audio-index.json');if(!r.ok)throw new Error('index');audioIndex=(await r.json()).clips||{}}
 const hit=audioIndex[key];if(!hit)return null;
 const[n,h]=hit;
 if(!audioChunks[n]){const r=await fetch('data/audio-'+String(n).padStart(2,'0')+'.json');if(!r.ok)throw new Error('chunk');audioChunks[n]=(await r.json()).clips||{}}
 return audioChunks[n][h]||null;
}
export async function speak(text,btn,rate=1){
 try{
  if('speechSynthesis' in window)speechSynthesis.cancel();
  if(currentAudio){currentAudio.pause();currentAudio=null}
  const src=await recordedSrc(text);
  if(src){
   const audio=new Audio(src);currentAudio=audio;
   audio.playbackRate=rate<1?.65:1;
   if('preservesPitch' in audio)audio.preservesPitch=true;
   btn?.classList.add('playing');
   audio.onended=audio.onerror=()=>btn?.classList.remove('playing');
   await audio.play();return;
  }
 }catch{btn?.classList.remove('playing')}
 speakTts(text,btn,rate);
}
function speakTts(text,btn,rate=1){try{
 if(!('speechSynthesis' in window)){toast('Áudio não suportado neste navegador');return}
 speechSynthesis.cancel();btn?.classList.add('playing');
 const chosen=rate<.9?(local[0]||voice):voice;
 const parts=rate<.9?String(text).match(/[^,.;:!?]+[,.;:!?]?/g)||[text]:[text];
 parts.forEach((part,i)=>{const u=new SpeechSynthesisUtterance(part.trim());u.lang='en-US';u.rate=rate;u.pitch=1;
  if(chosen)u.voice=chosen;
  if(i===parts.length-1)u.onend=u.onerror=()=>btn?.classList.remove('playing');
  speechSynthesis.speak(u)});
}catch{toast('Não consegui tocar o áudio')}}
/* Áudio gravado dos diálogos de escuta (duas vozes, ritmo lento),
   embutido em data/listening-audio.json e precacheado para offline.
   Buscado só ao tocar (não pesa a abertura); qualquer falha cai para a
   voz do navegador, que continua sendo a reserva de tudo. */
let dialogueAudio=null;
export async function playDialogue(id,btn,rate=1,fallback=''){
 try{
  if('speechSynthesis' in window)speechSynthesis.cancel();
  if(currentAudio){currentAudio.pause();currentAudio=null}
  if(!dialogueAudio){
   const r=await fetch('data/listening-audio.json');
   if(!r.ok)throw new Error('audio '+r.status);
   dialogueAudio=(await r.json()).dialogues||{};
  }
  const src=dialogueAudio[id];
  if(!src)throw new Error('sem audio '+id);
  const audio=new Audio(src);currentAudio=audio;
  audio.playbackRate=rate;
  if('preservesPitch' in audio)audio.preservesPitch=true;
  btn?.classList.add('playing');
  audio.onended=audio.onerror=()=>btn?.classList.remove('playing');
  await audio.play();
 }catch{
  btn?.classList.remove('playing');
  if(fallback)speak(fallback,btn,rate<1?.35:1);
  else toast('Não consegui tocar o áudio');
 }
}
export const speaker=(text,label='Ouvir')=>`<button type="button" class="speaker" data-action="speak" data-text="${esc(text)}" aria-label="Ouvir em inglês: ${esc(text)}">${icon('sound')} ${esc(label)}</button>
 <button type="button" class="speaker" data-action="speak-slow" data-text="${esc(text)}" aria-label="Ouvir devagar: ${esc(text)}">Devagar</button>`;
/* Heterônimos e legenda vêm de data/br-tips.json (+heteronyms/+legend):
   mesma escrita, leitura diferente conforme o sentido (read RIID/RÉD,
   live LÍV/LÁIV). pronCue mostra as duas leituras com o sentido, para a
   ficha nunca ensinar uma só como se fosse a única. */
export const pronVariants=word=>(D.brTips['+heteronyms']||{})[String(word||'').trim().toLowerCase()]||null;
export const pronLegend=()=>D.brTips['+legend']||[];
/* Pronúncia de uma forma específica do verbo (integração na ficha):
   pronForForm('read','past') = 'RÉD'; base/third/ing/past/part. */
export function pronForForm(word,form){
 const w=String(word||'').trim().toLowerCase();
 const v=(D.verbs||[]).find(x=>x.id===w||x.base===w);
 if(v?.pronForms?.[form])return v.pronForms[form];
 if(w==='read'&&(form==='past'||form==='part'))return 'RÉD';
 const formWord=v?({base:v.base,third:v.third,ing:v.ing,past:v.past,part:v.part}[form]):null;
 return pronFor(formWord||w)||'';
}

/* Comparação brasileira curta, derivada da legenda (+legend): só os símbolos
   especiais presentes na pronúncia exibida, para o aluno não precisar caçar
   a legenda. Ex.: "Â = â de câmera · Ó = ó de porta". */
const PRON_HELP_SKIP=new Set(['MAIÚSCULAS','minúsculas','H','R','K','U / I no início']);
function shortLegendPt(row,symbol){
 const pt=row.pt||'',q=[...pt.matchAll(/“([^”]+)”/g)].map(m=>m[1]);
 const parts=row.symbol.split(/\s*(?:×|\/)\s*/),idx=parts.indexOf(symbol);
 if(symbol==='TH'||symbol==='DH')return pt.split(';')[0];
 if(symbol==='Z final')return 'z com voz';
 if(symbol==='L final')return 'língua no céu da boca';
 if(symbol==='ÉÉ')return 'é longo de '+(q[1]||'pé');
 if(symbol==='ÍI')return 'i longo';
 if(symbol==='ÚU')return 'u longo';
 if(symbol==='Û')return 'u curto e relaxado';
 if(symbol==='ÊI')return 'ei de '+(q[2]||'lei');
 if(symbol==='ÔU')return 'ô deslizando para u';
 if(symbol==='ÍÂR')return 'i deslizando para â com r';
 if(parts.length>1&&q.length>=parts.length&&['ÁI','ÁU','ÓI','GU','KU'].includes(symbol))
  return ({'ÁI':'ai','ÁU':'au','ÓI':'ói','GU':'gu','KU':'qu'}[symbol]||symbol.toLowerCase())+' de '+q[idx];
 if(q.length>=2)return q[0]+' de '+q[1];
 return pt.split(/[;,]/)[0];
}
export function pronHelp(pron){
 const text=String(pron||'');if(!text)return'';
 const candidates=[];
 for(const row of pronLegend()){
  if(PRON_HELP_SKIP.has(row.symbol))continue;
  for(const symbol of row.symbol.split(/\s*(?:×|\/)\s*/)){
   if(symbol==='L final'||symbol==='Z final'){
    const letter=symbol[0];
    if(new RegExp(letter+'(?=$|[\\s.,!?;:])').test(text))
     candidates.push({at:text.search(new RegExp(letter+'(?=$|[\\s.,!?;:])')),symbol,label:symbol+' = '+shortLegendPt(row,symbol)});
    continue;
   }
   const needle=symbol==='iu'?'iu':symbol;
   const at=text.indexOf(needle);
   if(at>=0)candidates.push({at,symbol,label:symbol+' = '+shortLegendPt(row,symbol)});
  }
 }
 /* Maior símbolo vence no mesmo ponto: ÉÉ antes de É, ÂR antes de Â. */
 const prio=s=>['Â','Ó','ÉÉ','Ê','ÍI','Û','ÚU','TH','DH','ÂR','ÁR'].indexOf(s);
 candidates.sort((a,b)=>(prio(a.symbol)<0?99:prio(a.symbol))-(prio(b.symbol)<0?99:prio(b.symbol))||a.at-b.at||b.symbol.length-a.symbol.length);
 const used=[],labels=[];
 for(const c of candidates){
  const end=c.at+c.symbol.length;
  if(used.some(([a,b])=>c.at<b&&end>a))continue;
  used.push([c.at,end]);labels.push(c.label);
  if(labels.length>=4)break;
 }
 return labels.length?`<p class="pron-help" aria-label="Comparação com sons do português">${esc(labels.join(' · '))}</p>`:'';
}
export const pronLegendHtml=()=>{const rows=pronLegend();if(!rows.length)return'';
 return `<details class="acc pron-legend"><summary>Como ler a pronúncia${icon('chevronDown')}</summary><div class="acc-body">
 <p>Leia como português. A parte em MAIÚSCULAS é a sílaba forte.</p>
 <ul>${rows.map(r=>`<li><strong>${esc(r.symbol)}</strong> — ${esc(r.pt)}${r.example?` <span class="muted">(${esc(r.example)})</span>`:''}</li>`).join('')}</ul></div></details>`};

export function pronCue(word){
 const w=String(word||'').trim().toLowerCase();
 const variants=pronVariants(w);
 if(variants?.length>1){
  const txt=variants.map(v=>`${v.pron} (${v.pt})`).join(' / ');
  return `<span class="pron" aria-label="Pronúncia aproximada, duas leituras conforme o sentido">${esc(txt)}</span>`}
 const p=pronFor(w);if(!p)return'';
 /* Aviso de "i" final SÓ na forma exata da lista curada (data/br-tips.json),
    palavras terminadas em consoante seca/cluster em que brasileiro adiciona i
    (like -> laiki). Nunca em palavra terminada em som vocálico (do, go, see)
    e nunca automático em frase inteira — sentencePron não mostra aviso. */
 const cfg=D.brTips['+final-i'];
 const warn=Array.isArray(cfg?.words)&&cfg.words.includes(w)&&!/[\s]/.test(w)&&!/[aeiouáéíóúâêôãõ]$/i.test(p);
 return `<span class="pron" aria-label="Pronúncia aproximada">${esc(p)}</span>${warn?`<span class="tag">Sem “i” no final: ${esc(p)}, não ${esc(p)}i</span>`:''}`}
/* Palavras fracas na frase: reduzidas e em minúsculas, para a sílaba forte
   das palavras de conteúdo se destacar (é assim que o inglês soa).
   Mas have/has/do e modais têm forma FORTE quando são o verbo principal
   (I have a dog = HÉÉV) ou fecham a frase/resposta curta (Yes, I can = KÉÉN):
   nesses casos usa-se a leitura do dicionário, não a fraca. */
const WEAK={the:'dhâ',a:'â',an:'ân',to:'tâ',of:'âv',for:'fâr',at:'ât',by:'bái',and:'ân',or:'âr',
 but:'bât',if:'if',as:'âz',than:'dhân',am:'âm',is:'iz',are:'âr',was:'uâz',were:'uâr',have:'hâv',
 has:'hâz',had:'hâd',do:'dâ',does:'dâz',did:'did',will:'uil',would:'uúd',can:'kân',could:'kúd',
 should:'shúd',must:'mâst',may:'mêi',might:'máit',shall:'shâl',he:'hii',she:'shii',it:'it',
 we:'uii',they:'dhêi',you:'iuu',i:'ái',me:'mii',him:'him',her:'hâr',us:'âs',them:'dhêm',
 my:'mái',your:'iór',his:'hiz',its:'its',our:'áu-âr',their:'dhâr',this:'dhis',that:'dhât',
 there:'dhâr',here:'hîâr',in:'in',on:'ân',with:'uidh',from:'frâm',about:'â-báut',into:'ín-tu',
 been:'bin',being:'bii-ing',because:'bi-kâz',so:'sôu',when:'uén',where:'uâr',what:'uót'};
const STRONG={have:'HÉÉV',has:'HÉÉZ',had:'HÉÉD',do:'DÚU',does:'DÂZ',did:'DÊD',can:'KÉÉN',
 will:'UÊL',would:'UÛD',could:'KÛD',should:'SHÛD',must:'MÂST',may:'MÊI',might:'MÁIT',
 am:'ÉÉM',is:'ÊZ',are:'ÁR',was:'UÓZ',were:'UÂR',shall:'SHÉÉL'};
const NUM1=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve',
 'thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const NUM10=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
function quantityWords(n){
 if(n<20)return[NUM1[n]];
 if(n<100)return[NUM10[Math.floor(n/10)],n%10?NUM1[n%10]:''].filter(Boolean);
 if(n<1000)return[NUM1[Math.floor(n/100)],'hundred',...(n%100?quantityWords(n%100):[])];
 if(n<1000000)return[...quantityWords(Math.floor(n/1000)),'thousand',...(n%1000?quantityWords(n%1000):[])];
 if(n<1000000000)return[...quantityWords(Math.floor(n/1000000)),'million',...(n%1000000?quantityWords(n%1000000):[])];
 return null;
}
function yearWords(n){ /* ano: 2020 = twenty twenty, 2005 = two thousand five, 1900 = nineteen hundred */
 if(n>=2000&&n<=2009)return n===2000?['two','thousand']:['two','thousand',NUM1[n-2000]];
 const hi=Math.floor(n/100),lo=n%100;
 if(lo===0)return[...quantityWords(hi),'hundred'];
 if(lo<10)return[...quantityWords(hi),'oh',NUM1[lo]];
 return[...quantityWords(hi),...quantityWords(lo)];
}
const YEAR_PREV=new Set(['in','since','from','before','after','by','until','year','of']);
function numberPron(tok,prev,next){
 const hasComma=tok.includes(','),hasDot=tok.includes('.');
 const n=parseInt(tok.replace(/,/g,''),10);
 if(Number.isNaN(n))return null;
 let words;
 if(hasDot){const[a,b]=tok.replace(/,/g,'').split('.');
  words=[...quantityWords(+a),'point',...[...b].map(d=>NUM1[+d])];}
 else if(!hasComma&&n>=1000&&n<=2099){
  /* 2022 books = quantidade (two thousand twenty-two);
     in 2022 / 2022 was... = ano (twenty twenty-two).
     Vírgula de milhar (1,000) é sempre quantidade, nunca ano nem "one, zero". */
  const quantityNext=next&&/s$/.test(next)&&!['was','is','has','this'].includes(next);
  words=(quantityNext&&!YEAR_PREV.has(prev))?quantityWords(n):yearWords(n);}
 else words=quantityWords(n);
 if(!words)return null;
 const parts=words.map(w=>w==='oh'?'ÔU':pronFor(w));
 return parts.every(Boolean)?parts.join(' '):null;
}
/* the antes de som de vogal vira dhii (the apple, the hour);
   antes de som de iu/u inicial continua dhâ (the university, the one). */
function thePron(next){
 if(!next)return 'dhâ';
 if(/^(hour|honest|heir)/.test(next))return 'dhii';
 if(/^(uni|use|usu|eu|one|once)/.test(next))return 'dhâ';
 return /^[aeiou]/.test(next)?'dhii':'dhâ';
}
const AUX_PREV=new Set(['to','will','would','can','could','should','must','may','might','shall','do','does','did','please','not',"don't",'never']);
/* Leitura do heterônimo pelo contexto da frase; null = leitura padrão do dicionário. */
function heteronymPron(low,prev,next,all){
 const has=(...ws)=>ws.some(w=>all.includes(w));
 switch(low){
  case 'read': /* passado/particípio RÉD: have/has/had read ou marcador de passado */
   return (['have','has','had'].includes(prev)||has('yesterday','ago')||/last (night|week|month|year)/.test(all.join(' ')))?'RÉD':'RÍID';
  case 'live': return ['music','show','concert','tv','broadcast','performance','stream','game','news','football'].includes(next)||(prev==='on'&&next==='tv')?'LÁIV':'LÊV';
  case 'close': return next==='to'||(['is','are','was','were','am','be','very','so','too'].includes(prev)&&(!next||['to','now','today'].includes(next)))?'KLÔUS':'KLÔUZ';
  case 'use': return ['no','the','a','an','any','much'].includes(prev)&&(!next||['to','of','for'].includes(next))?'IÚUS':'IÚUZ';
  case 'present': return ['perfect','day','time','situation'].includes(next)||['a','an','the','this','that','my','your','his','her','our','their'].includes(prev)?'PRÉ-zânt':'pri-ZÉNT';
  case 'project': return AUX_PREV.has(prev)?'prâ-DJÉKT':'PRÓ-djekt';
  case 'perfect': /* imperativo inicial: Perfect your English = verbo; a perfect day = adjetivo */
   return (AUX_PREV.has(prev)||(!prev&&['your','my','his','her','their','our','the','it','this','that'].includes(next)))?'pâr-FÉKT':'PÂR-fikt';
  case 'lead': return ['pipe','poisoning','paint'].includes(next)||prev==='of'?'LÉD':'LIID';
  case 'wind': return next==='up'||AUX_PREV.has(prev)?'UÁIND':'UÊND';
  case 'tear': return next==='up'||AUX_PREV.has(prev)?'TÉR':'TÉR';
  case 'minute': return ['detail','difference','amount'].includes(next)?'mai-NIÚUT':'MÍ-nit';
  case 'lives': return ['their','our','many','the','these','those'].includes(prev)?'LÁIVZ':'LÊVZ';
  case 'wound': return next==='up'?'UÁUND':'UUND';
  case 'graduate': return ['student','students','school','degree'].includes(next)?'GRÉ-dju-ât':'GRÉ-dju-êit';
  case 'that': /* conjunção fraca dhât; demonstrativo antes de substantivo dhét */
   return ['book','day','car','house','man','woman','one','time','way','thing','place','morning','night','week','year','movie','song','idea','problem','question','answer'].includes(next)?'dhét':'dhât';
  default:return null;
 }
}
const DET=new Set(['#num','a','an','the','this','that','my','your','his','her','our','their','some','any','no','it','to']);
function strongHere(low,prev,next){
 if(!(low in STRONG))return false;
 if(!next)return true; /* fim de frase: resposta curta / elipse (Yes, I can.) */
 if(['have','has','do','does','did'].includes(low)&&DET.has(next))return true; /* verbo principal */
 if(low==='have'&&next==='to')return true;
 return false;
}
/* Pronúncia da frase inteira, palavra por palavra, no mesmo padrão das palavras
   isoladas (como se lê em português, sílaba forte em MAIÚSCULAS, palavras fracas
   reduzidas em minúsculas, números por extenso).
   Só retorna linha se ≥85% das palavras estiverem no dicionário — nunca inventa.
   Locutor de diálogo só com dois-pontos (A: / B:): "A present for you" começa
   com o artigo â, não com locutor. */
export function sentencePron(text){
 let clean=String(text||'').replace(/\([^)]*\)/g,' ').replace(/\/[^/]*\//g,' ')
  .replace(/\ba\.m\./gi,'ayem').replace(/\bp\.m\./gi,'piyem')
  .replace(/(^|[.!?]\s+)([AB]):\s+/g,'$1\u0001$2\u0002 ');
 const tokens=clean.match(/\u0001[AB]\u0002|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|[A-Za-zÀ-ÿ]+(?:'[A-Za-z]+)?|[^\s]/g)||[];
 const isWord=t=>/^[A-Za-zÀ-ÿ]/.test(t),isNum=t=>/^\d/.test(t);
 const words=tokens.filter(t=>isWord(t)||isNum(t));
 if(words.length<2)return'';
 const lowers=tokens.map(t=>isWord(t)?t.toLowerCase():null);
 const neighbour=(i,dir)=>{for(let j=i+dir;j>=0&&j<tokens.length;j+=dir){
   if(isWord(tokens[j]))return lowers[j];
   if(isNum(tokens[j]))return '#num';
   if(/[.!?]/.test(tokens[j]))return null;}return null};
 let known=0;const out=[];
 for(let i=0;i<tokens.length;i++){
  const t=tokens[i];
  if(/^\u0001[AB]\u0002$/.test(t)){out.push(t[1]+':');continue}
  if(isNum(t)){const np=numberPron(t,neighbour(i,-1),neighbour(i,1));
   if(np){known++;out.push(np)}else out.push(t);continue}
  if(!isWord(t)){out.push(t);continue}
  const low=lowers[i],prev=neighbour(i,-1),next=neighbour(i,1);
  /* expressões do dicionário com espaço (take care of, são paulo): maior primeiro */
  let phrase=null,phraseLen=0;
  for(const len of[3,2]){const cand=lowers.slice(i,i+len);
   if(cand.every(Boolean)&&pronFor(cand.join(' '))){phrase=pronFor(cand.join(' '));phraseLen=len;break}}
  if(phrase){known+=phraseLen;out.push(phrase);i+=phraseLen-1;continue}
  const het=heteronymPron(low,prev,next,lowers.filter(Boolean));
  if(het){known++;out.push(het);continue}
  if(low==='the'){known++;out.push(thePron(next));continue}
  if(strongHere(low,prev,next)){known++;out.push(STRONG[low]);continue}
  if(WEAK[low]){known++;out.push(WEAK[low]);continue}
  let p={ayem:'ÊI ÉM',piyem:'PII ÉM'}[low]||pronFor(low);
  if(!p&&low.endsWith("'s")){const base=pronFor(low.slice(0,-2));
   if(base)p=base+(/[szʃʒ]$|[sz]$/.test(base)?'iz':'z')}
  if(p){known++;out.push(p)}else out.push(t);
 }
 if(known/words.length<0.85)return'';
 const txt=out.join(' ').replace(/\s+([.,!?;:])/g,'$1').replace(/\s+/g,' ').trim();
 return `<div class="pron pron-sentence" aria-label="Pronúncia aproximada da frase">${esc(txt)}</div>${pronHelp(txt)}`;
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
