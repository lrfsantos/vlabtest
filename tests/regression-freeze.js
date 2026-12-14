import fs from 'node:fs';
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:(fail++,console.log('FAIL',m))};
const {coinEarn,freezePlan,streakFromDays,COIN_PER_XP,FREEZE_PRICE,FREEZE_MAX}
 =await import('../assets/js/study.js');
ok(COIN_PER_XP===20&&FREEZE_PRICE===5&&FREEZE_MAX===2,'economia: 20 XP/moeda, preço 5, estoque 2');
ok(coinEarn(19,0).coins===0,'sem moeda antes de 20 XP');
ok(coinEarn(20,0).coins===1&&coinEarn(20,0).watermark===20,'1 moeda aos 20 XP');
ok(coinEarn(105,20).coins===4&&coinEarn(105,20).watermark===100,'moedas por marco, sem farm');
ok(coinEarn(105,100).coins===0,'marco já pago não paga de novo');
ok(JSON.stringify(freezePlan('2026-12-10','2026-12-12',1))==='["2026-12-11"]',
 'um dia faltado coberto por um congelamento');
ok(JSON.stringify(freezePlan('2026-12-09','2026-12-12',2))==='["2026-12-10","2026-12-11"]',
 'dois dias cobertos por dois congelamentos');
ok(freezePlan('2026-12-08','2026-12-12',2).length===0,
 'buraco maior que estoque: nada gasto');
ok(freezePlan('2026-12-11','2026-12-12',2).length===0,'ontem praticado: sem gasto');
ok(freezePlan('2026-12-12','2026-12-12',2).length===0,'hoje praticado: sem gasto');
ok(freezePlan('2026-12-10','2026-12-12',0).length===0,'sem estoque: sem cobertura');
ok(streakFromDays(['2026-12-09','2026-12-10','2026-12-11'],'2026-12-12')===3,
 'dia congelado mantém a corrida');
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const store=read('assets/js/store.js'),app=read('assets/js/app.js'),views=read('assets/js/views.js');
ok(store.includes('buyFreeze')&&store.includes('freezePlan'),'compra + uso automático no store');
ok(store.includes("'coins'")&&store.includes("'freezes'")&&store.includes("'frozen-days'"),
 'moedas/estoque/dias congelados persistidos');
ok(views.includes('Moedinhas:')&&views.includes('buy-freeze'),'home mostra moedas e compra');
ok(app.includes('Sequência tolerante')&&app.includes('buy-freeze'),'opções explicam preço e estoque');
console.log(`freeze ${pass} pass / ${fail} fail`);
process.exit(fail?1:0);
