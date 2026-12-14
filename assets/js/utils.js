export const $=id=>document.getElementById(id);
export const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export const dayStr=(off=0)=>{const d=new Date();d.setDate(d.getDate()+off);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
export function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
/* Mantém o apóstrofo: we're (we are) não pode virar were na comparação. */
export const normalize=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase()
 .replace(/[’‘]/g,"'").replace(/[.,!?;:]/g,'');
export const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* HTML de dados: só <b>/<i> sobrevivem; todo o resto é texto escapado. */
export const safeHtml=s=>esc(s).replace(/&lt;(\/?)(b|i)&gt;/gi,'<$1$2>');
/* O toast já é role="status": anunciar de novo duplicaria a leitura. */
export function toast(m){const t=$('toast');if(!t)return;t.textContent=m;t.classList.add('show');
 clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove('show'),2800)}
export function announce(m){const el=$('srStatus');if(!el)return;
 el.textContent='';clearTimeout(announce._t);
 announce._t=setTimeout(()=>{el.textContent=m},30)}
/* Barra sem style inline (CSP bloqueia): <progress> nativo com value/max. */
export const progressBar=(value,max,label,cls='')=>{
 const v=Math.max(0,Math.min(Number(value)||0,Number(max)||0)),m=Math.max(1,Number(max)||1);
 return `<progress class="progress ${cls}" value="${v}" max="${m}" aria-label="${esc(label)}"></progress>`};
/* Diálogos (quiz/sheet): só hidden, inert no fundo, data-dialog-open no
   body, foco dentro e devolvido ao fechar. Trap de Tab em trapDialogTab. */
const openDialogs=new Set();
function syncDialogChrome(){
 const open=openDialogs.size>0;
 for(const id of['topbar','main','tabbar']){const el=$(id);if(el)el.inert=open}
 if(open)document.body.dataset.dialogOpen='true';
 else delete document.body.dataset.dialogOpen;
}
export function openDialog(el,focusEl){
 if(!el)return null;
 const prev=document.activeElement;
 el.hidden=false;openDialogs.add(el);syncDialogChrome();
 const target=focusEl||el.querySelector('button,input,a[href],[tabindex]:not([tabindex="-1"])')||el;
 target.focus?.();
 return prev;
}
export function closeDialog(el,returnFocus){
 if(!el)return;
 el.hidden=true;openDialogs.delete(el);syncDialogChrome();
 if(returnFocus&&document.contains(returnFocus))returnFocus.focus?.();
}
export function trapDialogTab(e){
 if(e.key!=='Tab'||!openDialogs.size)return false;
 const el=[...openDialogs].at(-1);
 const items=[...el.querySelectorAll('button:not([disabled]),input:not([disabled]),a[href],select,textarea,[tabindex]:not([tabindex="-1"])')]
  .filter(x=>!x.closest('[hidden]'));
 if(!items.length){e.preventDefault();el.focus?.();return true}
 const first=items[0],last=items[items.length-1];
 if(e.shiftKey&&(document.activeElement===first||!el.contains(document.activeElement))){
  e.preventDefault();last.focus();return true}
 if(!e.shiftKey&&(document.activeElement===last||!el.contains(document.activeElement))){
  e.preventDefault();first.focus();return true}
 return false;
}
/* Ícones próprios em SVG inline (currentColor, traço de caneta).
   Nenhum emoji como ícone de interface. */
const ICONS={
 play:'<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
 sound:'<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none"/><path d="M16 9c1.2 1.6 1.2 4.4 0 6M18.5 6.5c2.3 3.2 2.3 7.8 0 11"/>',
 mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
 pencil:'<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z"/><path d="M14.5 6.5l3 3"/>',
 check:'<path d="M4 12.5l5 5L20 6.5"/>',
 x:'<path d="M5 5l14 14M19 5L5 19"/>',
 refresh:'<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v5h-5"/>',
 chevron:'<path d="M9 5l7 7-7 7"/>',
 chevronDown:'<path d="M5 9l7 7 7-7"/>',
 arrowRight:'<path d="M4 12h15M13 5l7 7-7 7"/>',
 arrowLeft:'<path d="M20 12H5M11 5l-7 7 7 7"/>',
};
export const icon=(name)=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name]||''}</svg>`;
