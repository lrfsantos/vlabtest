var CACHE='verb-lab-v41-v1';
var ASSETS=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png',
 './assets/css/tokens.css','./assets/css/base.css','./assets/css/components.css','./assets/css/views.css',
 './assets/js/app.js','./assets/js/views.js','./assets/js/quiz.js','./assets/js/data.js','./assets/js/store.js','./assets/js/speech.js','./assets/js/utils.js',
 './data/curriculum.json','./data/verbs.json','./data/prep.json','./data/pronunciation.json','./data/br-tips.json',
 './data/collocations.json','./data/micro-keep.json','./data/stative.json','./data/alt-forms.json'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS)}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){
 return Promise.all(ks.filter(function(k){return k!==CACHE}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener('fetch',function(e){if(e.request.method!=='GET')return;
 e.respondWith(caches.match(e.request).then(function(hit){
  var net=fetch(e.request).then(function(r){if(r&&r.status===200){var cp=r.clone();
   caches.open(CACHE).then(function(c){c.put(e.request,cp)})}return r}).catch(function(){return hit||caches.match('./index.html')});
  return hit||net}))});
