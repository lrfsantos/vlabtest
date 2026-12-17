/* Verb Lab — service worker (offline de verdade, sem apagar o vizinho).
 *
 * Regras desta rodada corretiva (P0 itens 11 e 12 da bateria):
 * - Precache completo: casca + CSS/JS versionados + TODOS os dados que o
 *   programa lê, incluindo as 19 lições. Abrir uma vez online basta para
 *   estudar offline depois.
 * - Cache Storage é por ORIGEM: /verb-lab/ (live) e /vlabtest/ (teste)
 *   dividem a mesma origem no GitHub Pages. Por isso o nome do cache carrega
 *   o caminho do escopo deste SW, e o activate apaga SOMENTE caches antigos
 *   deste mesmo escopo. Cache sem escopo (versões antigas) e cache do
 *   vizinho nunca são apagados aqui: na dúvida, preserva.
 * - Leitura sempre no cache próprio (nunca caches.match global, que poderia
 *   devolver o index.html do projeto vizinho).
 * - Fallback de navegação devolve o index.html; fallback de JSON devolve
 *   erro JSON; fallback de asset devolve texto. HTML nunca responde por
 *   JSON/asset (era isso que quebrava a lição offline).
 * - Assets com ?v= são imutáveis: cache-first. HTML é network-first (aluno
 *   recebe a versão nova quando há rede; offline cai no cache). JSON e
 *   demais estáticos sem versão: stale-while-revalidate.
 * - Instalação sem addAll atômico: código (HTML/CSS/JS) é obrigatório — se
 *   falhar, a instalação falha e o SW anterior continua valendo. Dados,
 *   lições e ícones entram um a um; um 404 isolado não derruba o offline
 *   inteiro (o fetch em runtime completa o que faltar na próxima visita).
 *
 * Bump de versão (coordenador): trocar ?v=29 -> próxima nos assets abaixo E o
 * sufixo v25 do nome do cache (VERSION). Mudança em data/*.json também pede
 * bump, para o precache novo substituir o antigo de forma coerente.
 */
'use strict';

var VERSION = 'v29';

/* Caminho do escopo: /vlabtest/ no teste, /verb-lab/ no live, / em localhost
   na raiz. É o que separa este cache do cache do vizinho na mesma origem. */
function scopePath() {
  try {
    if (self.registration && self.registration.scope) {
      return new URL(self.registration.scope).pathname;
    }
  } catch (e) { /* cai para o caminho do próprio sw.js */ }
  var p = (self.location && self.location.pathname) || '/';
  return p.replace(/[^/]*$/, '') || '/';
}
var SCOPE = scopePath();
var CACHE_PREFIX = 'verb-lab:' + SCOPE + ':';
var CACHE = CACHE_PREFIX + 'v41-' + VERSION;

/* Código: sem isto o app não abre. Falha aqui = instalação abortada. */
var CORE = [
  './',
  './index.html',
  './assets/css/tokens.css?v=29',
  './assets/css/base.css?v=29',
  './assets/css/components.css?v=29',
  './assets/css/views.css?v=29',
  './assets/js/app.js?v=29',
  './assets/js/views.js?v=29',
  './assets/js/quiz.js?v=29',
  './assets/js/data.js?v=29',
  './assets/js/store.js?v=29',
  './assets/js/speech.js?v=29',
  './assets/js/utils.js?v=29',
  './assets/js/study.js?v=29',
  './assets/js/boot.js?v=29',
  './assets/js/extras.js?v=29'
];

/* Dados e ícones: precache um a um, tolerando falha isolada.
   As 19 lições são o conteúdo principal — fora do precache, o offline era
   fachada (P0-11). gerund-overrides/part-overrides não são lidos pelo
   programa e ficam de fora de propósito. */
var DATA = [
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './data/curriculum.json',
  './data/verbs.json',
  './data/prep.json',
  './data/pronunciation.json',
  './data/br-tips.json',
  './data/collocations.json',
  './data/micro-keep.json',
  './data/stative.json',
  './data/alt-forms.json',
  './data/phrasal.json',
  './data/vocab.json',
  './data/listening.json',
  './data/listening-audio.json',
  './data/audio-index.json',
  './data/lessons/present-simple.json',
  './data/lessons/present-continuous.json',
  './data/lessons/past-simple.json',
  './data/lessons/going-to.json',
  './data/lessons/future-simple.json',
  './data/lessons/past-continuous.json',
  './data/lessons/present-perfect.json',
  './data/lessons/modals.json',
  './data/lessons/verb-patterns.json',
  './data/lessons/phrasal-verbs.json',
  './data/lessons/present-for-future.json',
  './data/lessons/present-perfect-continuous.json',
  './data/lessons/past-perfect.json',
  './data/lessons/conditionals.json',
  './data/lessons/passive.json',
  './data/lessons/future-continuous.json',
  './data/lessons/future-perfect.json',
  './data/lessons/past-perfect-continuous.json',
  './data/lessons/future-perfect-continuous.json'
];

function settle(p) {
  return p.then(
    function (v) { return { ok: true, value: v }; },
    function (err) { return { ok: false, error: err }; }
  );
}

/* Busca fresca para o precache (sem servir cópia velha do cache HTTP),
   com recuo para navegadores que não aceitam a opção cache no Request. */
function freshRequest(url) {
  try {
    return new Request(url, { cache: 'reload' });
  } catch (e) {
    return url;
  }
}

function precacheOne(cache, url) {
  return fetch(freshRequest(url)).then(function (response) {
    if (!response || response.status !== 200) throw new Error('precache ' + url);
    return response.clone().text().then(function (txt) {
      if (!txt || !txt.trim()) throw new Error('precache vazio ' + url);
      return cache.put(url, response);
    });
  });
}

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (cache) {
      var core = Promise.all(CORE.map(function (url) {
        return precacheOne(cache, url);
      }));
      var data = Promise.all(DATA.map(function (url) {
        return settle(precacheOne(cache, url));
      }));
      return Promise.all([core, data]);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names
        .filter(function (name) {
          /* Só caches antigos DESTE escopo. Vizinho (/verb-lab/ x
             /vlabtest/), caches legados sem escopo e outros projetos da
             origem ficam intactos. */
          return name !== CACHE && name.indexOf(CACHE_PREFIX) === 0;
        })
        .map(function (name) { return caches.delete(name); }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

/* Permite à página pedir a troca imediata numa atualização futura. */
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function ownCache() {
  return caches.open(CACHE);
}

function isCacheable(response) {
  return !!response && response.status === 200;
}

function putInCache(request, response) {
  if (!isCacheable(response)) return Promise.resolve();
  var copy = response.clone();
  return copy.clone().text().then(function (txt) {
    if (!txt || !txt.trim()) return;
    return ownCache().then(function (cache) { return cache.put(request, copy); });
  }).catch(function () { /* cota cheia etc.: servir a resposta importa mais */ });
}

function offlineJson() {
  return new Response(
    JSON.stringify({ error: 'offline', message: 'Sem conexão e sem cópia salva deste conteúdo.' }),
    { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
  );
}

function offlineText() {
  return new Response('Sem conexão e sem cópia salva deste arquivo.', {
    status: 504,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

/* HTML: rede primeiro (versão nova quando há rede), cache como reserva.
   A cópia fresca é guardada sob ./index.html, a chave canônica da casca. */
function handleNavigation(e) {
  return fetch(e.request).then(function (response) {
    if (isCacheable(response)) {
      e.waitUntil(putInCache('./index.html', response.clone()));
    }
    return response;
  }).catch(function () {
    return ownCache().then(function (cache) {
      return cache.match('./index.html').then(function (hit) {
        return hit || cache.match('./');
      });
    }).then(function (hit) {
      return hit || new Response(
        '<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8">' +
        '<title>Verb Lab</title><p>Você está sem conexão e o Verb Lab ' +
        'ainda não foi salvo neste aparelho. Abra o app uma vez com ' +
        'internet para poder estudar offline.</p>',
        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    });
  });
}

/* Asset versionado (?v=): imutável por construção. Cache-first; a rede só
   entra na primeira vez (ou se o precache tiver falhado naquele arquivo). */
function handleVersioned(e) {
  return ownCache().then(function (cache) {
    return cache.match(e.request);
  }).then(function (hit) {
    if (hit) return hit;
    return fetch(e.request).then(function (response) {
      e.waitUntil(putInCache(e.request, response.clone()));
      return response;
    }).catch(function () { return offlineText(); });
  });
}

/* JSON e estáticos sem versão: responde já do cache e atualiza em segundo
   plano; sem cache, vai à rede; offline sem cópia, erro no formato certo
   (JSON para .json — nunca HTML). */
function handleStaleWhileRevalidate(e, url) {
  return ownCache().then(function (cache) {
    return cache.match(e.request);
  }).then(function (hit) {
    var network = fetch(e.request).then(function (response) {
      return putInCache(e.request, response.clone()).then(function () {
        return response;
      });
    });
    if (hit) {
      e.waitUntil(network.catch(function () { /* offline: vale o cache */ }));
      return hit;
    }
    return network.catch(function () {
      return /\.json$/i.test(url.pathname) ? offlineJson() : offlineText();
    });
  });
}

self.addEventListener('fetch', function (e) {
  var request = e.request;
  if (request.method !== 'GET') return;

  var url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }
  /* Outra origem (WhatsApp, voz do navegador etc.): não interceptar. */
  if (url.origin !== self.location.origin) return;
  /* Pedido parcial (áudio/vídeo): deixar o navegador resolver. */
  if (request.headers && request.headers.get &&
      request.headers.get('range')) return;

  var isNavigation = request.mode === 'navigate' ||
    request.destination === 'document';
  if (isNavigation) {
    e.respondWith(handleNavigation(e));
  } else if (url.searchParams && url.searchParams.has('v')) {
    e.respondWith(handleVersioned(e));
  } else {
    e.respondWith(handleStaleWhileRevalidate(e, url));
  }
});
