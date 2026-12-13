/* Vigia de partida: se o módulo principal não subir (asset vazio/falho
   na rede ou no cache), mostra saída em vez de "Carregando" eterno. */
setTimeout(function(){
  if(window.__verbLabBooted)return;
  var main=document.getElementById('main');
  if(!main||!/Carregando/.test(main.textContent))return;
  main.innerHTML='<section class="card"><h1>Demorou para carregar</h1>'+
   '<p>Algum arquivo não chegou direito. Toque para tentar de novo.</p>'+
   '<div class="actions"><button class="btn-primary" id="bootRetry">Tentar de novo</button></div></section>';
  document.getElementById('bootRetry').addEventListener('click',function(){
    var u=new URL(location.href);u.searchParams.set('r',Date.now());location.replace(u.toString());
  });
},12000);
