import fs from 'node:fs';
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:(fail++,console.log('FAIL',m))};
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const json=f=>JSON.parse(read(f));
const ph=json('data/phrasal.json'),vo=json('data/vocab.json'),li=json('data/listening.json'),
 pron=json('data/pronunciation.json');
const audio=json('data/listening-audio.json');
const app=read('assets/js/app.js'),views=read('assets/js/views.js'),
 quiz=read('assets/js/quiz.js'),extras=read('assets/js/extras.js'),
 data=read('assets/js/data.js'),sw=read('sw.js'),html=read('index.html');
const pItems=ph.groups.flatMap(g=>g.items);
ok(ph.groups.length>=12&&pItems.length>=50,'phrasal: 12+ verbos, 50+ combinações');
for(const v of['get','put','turn','take','look','come','go'])
 ok(ph.groups.some(g=>g.id===v),'phrasal grupo '+v);
ok(new Set(pItems.map(i=>i.id)).size===pItems.length,'phrasal ids únicos');
ok(pItems.every(i=>i.base&&i.pt&&i.exEn&&i.exPt),'phrasal sentido pt + exemplo');
ok(extras.includes('significa “'),'phrasal enunciado com sentido em português');
const words=vo.themes.flatMap(t=>t.words);
ok(vo.themes.length===7&&words.length===84,'vocab 7 temas, 84 palavras');
ok(words.every(w=>pron[w.en]),'vocab toda palavra com pronúncia no dicionário');
ok(words.every(w=>w.en&&w.pt),'vocab en+pt');
ok(li.dialogues.length===8,'escuta 8 diálogos');
ok(li.dialogues.every(d=>d.lines.length>=3&&d.lines.every(l=>l.en&&l.pt)
 &&d.question.options.length===3&&d.question.answer>=0&&d.question.answer<3),
 'escuta linhas en/pt + pergunta válida');
ok(extras.includes('Não posso ouvir: ler a transcrição'),'escuta alternativa acessível');
ok(extras.includes('Nada é gravado'),'escuta sem gravar voz');
for(const r of['phrasal','vocab','escuta']){
 ok(app.includes("page==='"+r+"'"),'rota '+r);
 ok(views.includes("row('#/"+r+"'"),'link em Explorar '+r);}
for(const a of['quiz-phrasal','quiz-vocab','quiz-listening'])
 ok(app.includes(a)&&extras.includes('data-action="'+a+'"'),'ação '+a);
ok(quiz.includes('extraValidIds')&&quiz.includes('extraItemById'),'SRS resolve itens novos');
ok(data.includes("j('data/phrasal.json')")&&data.includes("j('data/vocab.json')")
 &&data.includes("j('data/listening.json')"),'dados novos carregados');
ok(sw.includes('./data/phrasal.json')&&sw.includes('./data/vocab.json')
 &&sw.includes('./data/listening.json')&&sw.includes('extras.js'),'precache offline novo');
ok(html.includes('extras.js'),'preload extras');
ok(extras.includes('pronLegendHtml()')&&extras.includes('sentencePron'),'pronúncia + comparação nas áreas novas');
ok(li.dialogues.every(d=>typeof audio.dialogues[d.id]==='string'
 &&audio.dialogues[d.id].startsWith('data:audio/mpeg;base64,')),'escuta áudio gravado para os 8 diálogos');
ok(li.dialogues.every(d=>{const b=Buffer.from(audio.dialogues[d.id].split(',')[1],'base64');
 return b.length>10000&&b.length<80000&&(b[0]===0x49||b[0]===0xff)}),'escuta MP3 válido e leve por diálogo');
ok(extras.includes('play-dialogue')&&app.includes('playDialogue'),'escuta botão toca áudio gravado');
ok(sw.includes('./data/listening-audio.json'),'escuta áudio no precache offline');
ok(html.includes("media-src 'self' data:"),'CSP permite áudio embutido');
const aidx=json('data/audio-index.json');
ok(aidx.speed===85&&Object.keys(aidx.clips).length===802,'áudio gravado v30 velocidade 85, 802 clipes');
ok(sw.includes('./data/audio-index.json'),'índice de áudio no precache');
const speech=read('assets/js/speech.js');
ok(speech.includes('recordedSrc')&&speech.includes('speakTts'),'speak gravado primeiro, TTS reserva');
ok(Object.values(aidx.clips).every(([n,h])=>{const c=json('data/audio-'+String(n).padStart(2,'0')+'.json');const b=Buffer.from((c.clips[h]||'').split(',')[1]||'','base64');return b.length>1000&&(b[0]===0x49||b[0]===0xff)}),'todo clipe do índice existe e é MP3');
console.log(`extras ${pass} pass / ${fail} fail`);
process.exit(fail?1:0);
