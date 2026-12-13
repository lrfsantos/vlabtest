var CACHE='verb-lab-v41-v10';
var ASSETS=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png',
 './assets/css/tokens.css?v=10','./assets/css/base.css?v=10','./assets/css/components.css?v=10','./assets/css/views.css?v=10',
 './assets/js/app.js?v=10','./assets/js/views.js?v=10','./assets/js/quiz.js?v=10','./assets/js/data.js?v=10','./assets/js/store.js?v=10','./assets/js/speech.js?v=10','./assets/js/utils.js?v=10','./assets/js/study.js?v=10',
 './data/curriculum.json','./data/verbs.json','./data/prep.json','./data/pronunciation.json','./data/br-tips.json',
 './data/collocations.json','./data/micro-keep.json','./data/stative.json','./data/alt-forms.json'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS)}).then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){
 return Promise.all(ks.filter(function(k){return k!==CACHE}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener('fetch',function(e){if(e.request.method!=='GET')return;
 e.respondWith(fetch(e.request).then(function(r){
   if(r&&r.status===200){var cp=r.clone();caches.open(CACHE).then(function(c){c.put(e.request,cp)})}
   return r;
 }).catch(function(){return caches.match(e.request).then(function(hit){return hit||caches.match('./index.html')})}))});
