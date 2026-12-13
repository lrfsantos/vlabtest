/* Lógica pura (sem DOM, sem rede): revisão espaçada, correção de produção
   escrita/oral e texto de reportar erro. Testável em Node.
   Tudo roda no aparelho; nada aqui exige servidor, conta ou pagamento. */

/* ---------- Revisão espaçada (SRS) ---------- */
/* Intervalos em dias por estágio: erro volta ao estágio 0 (mesmo dia),
   acertos sobem 1d -> 3d -> 7d -> 21d e ficam em 21d. */
export const SRS_INTERVALS=[0,1,3,7,21];
export function addDays(dateStr,n){
 const [y,m,d]=String(dateStr).split('-').map(Number);
 const dt=new Date(Date.UTC(y,(m||1)-1,d||1));
 dt.setUTCDate(dt.getUTCDate()+n);
 return dt.toISOString().slice(0,10);
}
/* outcome: 'correct' (acerto direto) | 'hard' (acerto na 2ª chance) | 'wrong' */
export function scheduleSrs(prev,outcome,todayStr){
 const p=prev&&typeof prev==='object'?prev:{stage:0,lapses:0,reps:0};
 let stage=Math.min(SRS_INTERVALS.length-1,Math.max(0,p.stage|0));
 let lapses=p.lapses|0;
 if(outcome==='wrong'){stage=0;lapses++}
 else if(outcome==='hard'){/* mantém o estágio, mas volta amanhã (ou hoje se novo) */}
 else stage=Math.min(SRS_INTERVALS.length-1,stage+1);
 const wait=outcome==='wrong'?0:outcome==='hard'?(stage===0?0:1):SRS_INTERVALS[stage];
 return{stage,due:addDays(todayStr,wait),last:todayStr,lapses,reps:(p.reps|0)+1};
}
/* Itens vencidos (due <= hoje), mais atrasados e com mais erros primeiro. */
export function dueIds(srs,todayStr){
 return Object.entries(srs||{})
  .filter(([,v])=>v&&v.due&&v.due<=todayStr)
  .sort((a,b)=>a[1].due<b[1].due?-1:a[1].due>b[1].due?1:(b[1].lapses|0)-(a[1].lapses|0))
  .map(([id])=>id);
}
export function srsSummary(srs,todayStr){
 const all=Object.values(srs||{}).filter(v=>v&&v.due);
 const due=all.filter(v=>v.due<=todayStr).length;
 const future=all.filter(v=>v.due>todayStr).map(v=>v.due).sort();
 return{total:all.length,due,future:future.length,nextDue:future[0]||null};
}

/* ---------- Correção de produção (escrita e oral) ---------- */
const CONTRACTIONS={
 dont:'do not',doesnt:'does not',didnt:'did not',cant:'cannot',wont:'will not',
 havent:'have not',hasnt:'has not',hadnt:'had not',isnt:'is not',arent:'are not',
 wasnt:'was not',werent:'were not',wouldnt:'would not',couldnt:'could not',
 shouldnt:'should not',mustnt:'must not',im:'i am',ive:'i have',ill:'i will',
 id:'i would',youre:'you are',youve:'you have',youll:'you will',youd:'you would',
 hes:'he is',shes:'she is',its:'it is',were2:'we are',weve:'we have',well:'we will',
 theyre:'they are',theyve:'they have',theyll:'they will',thats:'that is',
 whats:'what is',lets:'let us',aint:'is not',
};
export function normalizeSentence(s){
 return String(s||'').toLowerCase().replace(/[’‘]/g,"'")
  .replace(/n't\b/g,'nt').replace(/'(m|ve|ll|d|re|s)\b/g,'$1').replace(/'/g,'')
  .replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
}
export function sentenceTokens(s){
 const out=[];
 for(const w of normalizeSentence(s).split(' ').filter(Boolean)){
  const exp=CONTRACTIONS[w==='were'?'were2':w];
  if(exp&&!(w==='were'))out.push(...exp.split(' '));
  else if(w==='cannot')out.push('cannot');
  else out.push(w);
 }
 /* "can not" e "cannot" são a mesma resposta */
 const joined=out.join(' ').replace(/\bcan not\b/g,'cannot');
 return joined?joined.split(' '):[];
}
const sameTokens=(a,b)=>a.length===b.length&&a.every((w,i)=>w===b[i]);
function editDistance(a,b){
 const dp=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);
 for(let j=0;j<=b.length;j++)dp[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
  dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
 return dp[a.length][b.length];
}
const AUX=new Set(['am','is','are','was','were','be','been','being','have','has','had',
 'do','does','did','will','would','can','could','should','must','may','might','not','to']);
/* Compara a frase do aluno com a frase-alvo (e variações aceitas).
   Retorna {correct, kind, hint} — kind: ok|spelling|order|missing|extra|word|structure. */
export function checkProduction(attempt,target,accept=[]){
 const got=sentenceTokens(attempt);
 const targets=[target,...accept].filter(Boolean).map(sentenceTokens);
 /* advérbio de tempo no começo ou no fim é variação legítima */
 const TIME=new Set(['yesterday','today','tomorrow','tonight','now']);
 [...targets].forEach(t=>{
  if(TIME.has(t[t.length-1]))targets.push([t[t.length-1],...t.slice(0,-1)]);
  if(TIME.has(t[0]))targets.push([...t.slice(1),t[0]]);
 });
 if(!got.length)return{correct:false,kind:'structure',hint:'Escreva a frase inteira em inglês.'};
 if(targets.some(t=>sameTokens(got,t)))return{correct:true,kind:'ok',hint:''};
 const want=targets[0];
 const bag=a=>{const m={};a.forEach(w=>m[w]=(m[w]||0)+1);return m};
 const gb=bag(got),wb=bag(want);
 const missing=want.filter(w=>{if(gb[w]>0){gb[w]--;return false}return true});
 const gb2=bag(want);
 const extra=got.filter(w=>{if(gb2[w]>0){gb2[w]--;return false}return true});
 if(!missing.length&&!extra.length)
  return{correct:false,kind:'order',hint:'As palavras estão certas, mas a ordem não. Em inglês: sujeito + verbo + resto da frase.'};
 if(missing.length===1&&extra.length===1){
  const [m]=missing,[e]=extra;
  if(e===m+'s'||m===e+'s'||e===m+'es'||m===e+'es'||e===m+'ed'||m===e+'ed'||e===m+'ing'||m===e+'ing')
   return{correct:false,kind:'word',hint:'Confira a forma do verbo: o final da palavra muda com quem faz a ação e com o tempo da frase.'};
  if(editDistance(e,m)<=2||m.startsWith(e)||e.startsWith(m))
   return{correct:false,kind:'spelling',hint:'Você chegou perto: confira a grafia de uma palavra — você escreveu “'+e+'”.'};
  return{correct:false,kind:'word',hint:'Uma palavra não combina com o sentido da frase. Pense no verbo e no tempo da lição.'};
 }
 if(missing.length&&!extra.length){
  if(missing.every(w=>w==='a'||w==='an'||w==='the'))
   return{correct:false,kind:'missing',hint:'Faltou o artigo (a/an/the) antes do substantivo.'};
  const aux=missing.find(w=>AUX.has(w));
  if(aux)return{correct:false,kind:'missing',hint:'Faltou uma palavra de ligação: “'+aux+'”.'};
  return{correct:false,kind:'missing',hint:'Faltou '+(missing.length===1?'uma palavra':'parte')+' da frase. Compare com o comando em português.'};
 }
 if(extra.length&&!missing.length)
  return{correct:false,kind:'extra',hint:'Sobrou '+(extra.length===1?'uma palavra':'palavras')+' na frase: “'+extra[0]+'” não entra aqui.'};
 return{correct:false,kind:'structure',hint:'Compare palavra por palavra com o comando: quem faz a ação, o verbo no tempo certo e o resto da frase.'};
}
/* Fala reconhecida pelo navegador × frase-alvo: aceita contrações e
   pequenas diferenças do reconhecedor, sem fingir precisão de pronúncia. */
export function spokenMatch(transcript,target){
 const got=sentenceTokens(transcript),want=sentenceTokens(target);
 if(!got.length||!want.length)return{score:0,correct:false,near:false};
 const dp=Array.from({length:got.length+1},(_,i)=>[i,...Array(want.length).fill(0)]);
 for(let j=0;j<=want.length;j++)dp[0][j]=j;
 for(let i=1;i<=got.length;i++)for(let j=1;j<=want.length;j++)
  dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(got[i-1]===want[j-1]?0:1));
 const score=1-dp[got.length][want.length]/Math.max(got.length,want.length);
 return{score,correct:score>=0.8,near:score>=0.5};
}

/* ---------- Reportar erro (sem servidor) ---------- */
export function reportText(q){
 const lines=['Verb Lab — acho que há um erro nesta pergunta:'];
 if(q.label)lines.push('Lição: '+q.label);
 if(q.prompt)lines.push('Pergunta: '+q.prompt);
 if(q.full)lines.push('Frase: '+q.full);
 if(q.answer)lines.push('Resposta do app: '+q.answer);
 if(q.pt)lines.push('Tradução: '+q.pt);
 return lines.join('\n');
}

/* ---------- Mapa de níveis (currículo) ---------- */
/* levels: [{id,name,order,desc}] globais; path: [{id,track,level,order,
   prerequisites}] na ordem de estudo recomendada. Trilha futura (vocabulário,
   escuta, leitura) entra como itens novos no path com outro track, reusando
   os mesmos níveis — sem tela vazia: só aparece trilha que tem lição. */
export function pathByLevel(levels,path,track){
 const items=(path||[]).filter(p=>!track||p.track===track)
  .slice().sort((a,b)=>a.order-b.order);
 return (levels||[]).slice().sort((a,b)=>a.order-b.order)
  .map(level=>({level,items:items.filter(p=>p.level===level.id)}))
  .filter(g=>g.items.length);
}
export function levelProgress(levels,path,doneIds,track){
 const done=new Set(doneIds||[]);
 return pathByLevel(levels,path,track).map(({level,items})=>({
  level,items,total:items.length,
  done:items.filter(p=>done.has(p.id)).length,
  next:items.find(p=>!done.has(p.id))||null,
 }));
}
/* Nível atual = nível da próxima lição não concluída na ordem recomendada.
   Tudo concluído: último nível, com next=null. */
export function currentLevel(levels,path,doneIds,track){
 const prog=levelProgress(levels,path,doneIds,track);
 if(!prog.length)return null;
 return prog.find(g=>g.next)||prog[prog.length-1];
}
export function nextInPath(path,doneIds,track){
 const done=new Set(doneIds||[]);
 const items=(path||[]).filter(p=>!track||p.track===track)
  .slice().sort((a,b)=>a.order-b.order);
 return items.find(p=>!done.has(p.id))||items[0]||null;
}
