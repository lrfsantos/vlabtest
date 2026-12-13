export const $=id=>document.getElementById(id);
export const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export const dayStr=(off=0)=>{const d=new Date();d.setDate(d.getDate()+off);return d.toISOString().slice(0,10).replace(/^\d{4}-\d{2}-\d{2}$/,()=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))};
export function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export const normalize=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase().replace(/[.,!?;:']/g,'');
export function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove('show'),2800);announce(m)}
export function announce(m){$('srStatus').textContent=m}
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
