#!/usr/bin/env node
/* Regressão da rodada corretiva P0 — frente offline/confiança (Batch 3)
 * + base CSS/HTML de acessibilidade (Batch 4).
 *
 * Uso: node tests/regression-offline-a11y.js
 * Sem dependências. Simula o service worker com stubs de Cache Storage e
 * fetch (servindo os arquivos reais do repositório), e confere contraste,
 * barras sem style inline e estrutura de foco/skip-link nos arquivos.
 * Cada teste é nomeado pelo item P0 da bateria rigorosa que ele protege.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SCOPE = 'https://lrfsantos.github.io/vlabtest/';
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const stripComments = s => s.replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/<!--[\s\S]*?-->/g, '');

let pass = 0, fail = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    pass++;
    console.log('ok   ' + name);
  } catch (e) {
    fail++;
    failures.push(name + ' — ' + e.message);
    console.log('FAIL ' + name + ' — ' + e.message);
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'asserção falhou'); }
function eq(a, b, msg) {
  if (a !== b) throw new Error((msg || 'valores diferem') + ': ' + JSON.stringify(a) + ' !== ' + JSON.stringify(b));
}

/* ---------- Simulação do service worker ---------- */

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png' };

/* fetch padrão: serve o arquivo real do repositório (404 se não existir).
   overrides: Map pathname -> função(url) => Response | 'throw' | null. */
function makeFetch(overrides) {
  const state = { count: 0, urls: [] };
  const fetchStub = async input => {
    const url = typeof input === 'string'
      ? new URL(input, SCOPE) : new URL(input.url, SCOPE);
    state.count++;
    state.urls.push(url.href);
    if (overrides && overrides.has(url.pathname)) {
      const r = overrides.get(url.pathname)(url);
      if (r === 'throw') throw new TypeError('offline (simulado)');
      if (r) return r;
    }
    const rel = decodeURIComponent(url.pathname.replace(/^\/vlabtest\//, ''));
    const file = path.join(ROOT, rel === '' ? 'index.html' : rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      return new Response('not found', { status: 404 });
    }
    return new Response(fs.readFileSync(file), {
      status: 200,
      headers: { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }
    });
  };
  return { fetchStub, state };
}

function keyOf(req) {
  const raw = typeof req === 'string' ? req : req.url;
  return new URL(raw, SCOPE).href;
}

class CacheStub {
  constructor(fetchStub) { this.map = new Map(); this.fetchStub = fetchStub; }
  async add(req) {
    const res = await this.fetchStub(req);
    if (!res || !res.ok) throw new TypeError('cache.add falhou: ' + keyOf(req));
    await this.put(req, res);
  }
  async put(req, res) {
    const body = await res.clone().text();
    this.map.set(keyOf(req), {
      status: res.status, body,
      headers: Object.fromEntries(res.headers.entries())
    });
  }
  async match(req) {
    const hit = this.map.get(keyOf(req));
    if (!hit) return undefined;
    return new Response(hit.body, { status: hit.status, headers: hit.headers });
  }
  async keys() { return [...this.map.keys()].map(url => ({ url })); }
}

function loadSW(overrides) {
  const { fetchStub, state } = makeFetch(overrides);
  const stores = new Map();
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new CacheStub(fetchStub));
      return stores.get(name);
    },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); },
    async match() { throw new Error('caches.match global é proibido (vizinho!)'); }
  };
  const listeners = {};
  const self = {
    addEventListener: (type, fn) => { listeners[type] = fn; },
    registration: { scope: SCOPE },
    location: new URL(SCOPE + 'sw.js'),
    skipWaiting: async () => { self._skipped = true; },
    clients: { claim: async () => { self._claimed = true; } }
  };
  const sandbox = { self, caches, fetch: fetchStub, URL, Request, Response, Promise, console };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(read('sw.js'), sandbox, { filename: 'sw.js' });

  async function dispatch(type, props) {
    const waits = [];
    let response;
    const event = Object.assign({
      waitUntil: p => waits.push(Promise.resolve(p)),
      respondWith: p => { response = Promise.resolve(p); }
    }, props || {});
    listeners[type](event);
    return { waits, response, event };
  }
  async function install() {
    const { waits } = await dispatch('install');
    await Promise.all(waits);
  }
  async function activate() {
    const { waits } = await dispatch('activate');
    await Promise.all(waits);
  }
  async function fetchEvent(url, opts) {
    opts = opts || {};
    const request = {
      url: new URL(url, SCOPE).href,
      method: opts.method || 'GET',
      mode: opts.mode || 'cors',
      destination: opts.destination || '',
      headers: { get: () => null }
    };
    const { waits, response } = await dispatch('fetch', { request });
    const res = response ? await response : undefined;
    await Promise.allSettled(waits);
    return res;
  }
  return { listeners, stores, caches, self, state, install, activate, fetchEvent, dispatch };
}

function ownCacheName(sw) {
  const names = [...sw.stores.keys()];
  eq(names.length, 1, 'deveria existir exatamente um cache após install');
  return names[0];
}
function cachedPaths(sw) {
  const cache = sw.stores.get(ownCacheName(sw));
  return [...cache.map.keys()].map(u => {
    const url = new URL(u);
    return url.pathname.replace(/^\/vlabtest\//, '') + url.search;
  });
}

/* ---------- Contraste ---------- */

function tokenBlock(css, selectorRe) {
  const m = css.match(selectorRe);
  assert(m, 'bloco de tokens não encontrado: ' + selectorRe);
  const vars = {};
  for (const [, name, value] of m[1].matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    vars[name] = value.toLowerCase();
  }
  return vars;
}
function luminance(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16) / 255)
    .map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/* ---------- Testes ---------- */

(async () => {
  const curriculum = JSON.parse(read('data/curriculum.json'));
  const lessonIds = curriculum.path.map(p => p.id);
  const indexHtml = read('index.html');
  const tokensCss = read('assets/css/tokens.css');
  const baseCss = read('assets/css/base.css');
  const componentsCss = read('assets/css/components.css');
  const viewsCss = read('assets/css/views.css');
  const swSrc = stripComments(read('sw.js'));

  await test('P0-11 precache inclui as 19 lições do currículo', async () => {
    eq(lessonIds.length, 19, 'currículo deveria ter 19 lições');
    const sw = loadSW();
    await sw.install();
    const paths = cachedPaths(sw);
    for (const id of lessonIds) {
      assert(paths.includes('data/lessons/' + id + '.json'),
        'lição fora do precache: ' + id);
    }
  });

  await test('P0-11 precache inclui casca, CSS/JS versionados e dados-base', async () => {
    const sw = loadSW();
    await sw.install();
    const paths = cachedPaths(sw);
    const version = (indexHtml.match(/\?v=(\d+)/) || [])[1];
    const expected = ['index.html', 'manifest.webmanifest', 'icon.svg',
      'assets/css/tokens.css?v=' + version, 'assets/css/base.css?v=' + version,
      'assets/css/components.css?v=' + version, 'assets/css/views.css?v=' + version,
      'assets/js/app.js?v=' + version, 'assets/js/views.js?v=' + version,
      'assets/js/quiz.js?v=' + version, 'assets/js/data.js?v=' + version,
      'assets/js/store.js?v=' + version, 'assets/js/speech.js?v=' + version,
      'assets/js/utils.js?v=' + version, 'assets/js/study.js?v=' + version,
      'data/curriculum.json', 'data/verbs.json', 'data/prep.json',
      'data/pronunciation.json', 'data/br-tips.json', 'data/collocations.json',
      'data/micro-keep.json', 'data/stative.json', 'data/alt-forms.json'];
    for (const p of expected) assert(paths.includes(p), 'fora do precache: ' + p);
    assert(sw.self._skipped, 'install deveria chamar skipWaiting');
  });

  await test('P0-11 um 404 de lição não derruba a instalação (sem addAll atômico)', async () => {
    assert(!/\.addAll\s*\(/.test(swSrc), 'sw.js não pode usar addAll');
    const overrides = new Map([['/vlabtest/data/lessons/modals.json',
      () => new Response('not found', { status: 404 })]]);
    const sw = loadSW(overrides);
    await sw.install(); /* não pode rejeitar */
    const paths = cachedPaths(sw);
    assert(!paths.includes('data/lessons/modals.json'), 'modals 404 não deveria cachear');
    eq(paths.filter(p => p.startsWith('data/lessons/')).length, 18,
      'as outras 18 lições deveriam estar no precache');
    assert(paths.includes('index.html'), 'casca deveria estar no precache');
  });

  await test('P0-11 falha em código (CSS) aborta a instalação e preserva o SW anterior', async () => {
    const overrides = new Map([['/vlabtest/assets/css/tokens.css',
      () => new Response('not found', { status: 404 })]]);
    const sw = loadSW(overrides);
    let rejected = false;
    try { await sw.install(); } catch (e) { rejected = true; }
    assert(rejected, 'install com CSS 404 deveria rejeitar');
  });

  await test('P0-11 offline: lição sem cópia devolve erro JSON, nunca HTML', async () => {
    const overrides = new Map([['/vlabtest/data/lessons/modals.json', () => 'throw']]);
    const sw = loadSW(overrides);
    const res = await sw.fetchEvent('data/lessons/modals.json');
    eq(res.status, 503, 'status do fallback JSON');
    assert((res.headers.get('content-type') || '').includes('application/json'),
      'content-type deveria ser JSON');
    const body = await res.text();
    assert(!body.trim().startsWith('<'), 'fallback de JSON devolveu HTML');
    eq(JSON.parse(body).error, 'offline', 'corpo JSON do fallback');
  });

  await test('P0-11 offline: asset versionado sem cópia devolve texto, nunca HTML', async () => {
    const overrides = new Map([['/vlabtest/assets/js/app.js', () => 'throw']]);
    const sw = loadSW(overrides);
    const res = await sw.fetchEvent('assets/js/app.js?v=28');
    eq(res.status, 504, 'status do fallback de asset');
    assert(!(await res.text()).trim().startsWith('<'), 'fallback de asset devolveu HTML');
  });

  await test('P0-11 offline: navegação cai no index.html do próprio cache', async () => {
    const overrides = new Map();
    const sw = loadSW(overrides);
    await sw.install();
    overrides.set('/vlabtest/', () => 'throw');
    overrides.set('/vlabtest/index.html', () => 'throw');
    const res = await sw.fetchEvent('./', { mode: 'navigate', destination: 'document' });
    eq(res.status, 200, 'navegação offline deveria servir a casca');
    assert((await res.text()).includes('Verb Lab'), 'casca offline sem conteúdo do app');
  });

  await test('P0-11 HTML é network-first e atualiza a cópia guardada', async () => {
    const overrides = new Map();
    const sw = loadSW(overrides);
    await sw.install();
    overrides.set('/vlabtest/', () => new Response(
      '<!DOCTYPE html><title>Verb Lab novo</title>', { status: 200,
        headers: { 'Content-Type': 'text/html' } }));
    const fresh = await sw.fetchEvent('./', { mode: 'navigate', destination: 'document' });
    assert((await fresh.text()).includes('Verb Lab novo'), 'online deveria vir da rede');
    overrides.set('/vlabtest/', () => 'throw');
    const cached = await sw.fetchEvent('./', { mode: 'navigate', destination: 'document' });
    assert((await cached.text()).includes('Verb Lab novo'),
      'cópia guardada deveria ser a versão fresca');
  });

  await test('P0-11/P1 asset ?v= é cache-first (rede nem é chamada)', async () => {
    const sw = loadSW();
    await sw.install();
    const before = sw.state.count;
    const res = await sw.fetchEvent('assets/js/app.js?v=28');
    eq(res.status, 200, 'asset versionado do cache');
    eq(sw.state.count, before, 'cache-first não deveria tocar a rede');
  });

  await test('P0-11 JSON é stale-while-revalidate (responde do cache e atualiza)', async () => {
    const overrides = new Map();
    const sw = loadSW(overrides);
    await sw.install();
    overrides.set('/vlabtest/data/verbs.json', () => new Response(
      JSON.stringify([{ id: 'marcador-novo' }]), { status: 200,
        headers: { 'Content-Type': 'application/json' } }));
    const first = await sw.fetchEvent('data/verbs.json');
    assert(!(await first.text()).includes('marcador-novo'),
      'primeira resposta deveria ser a do cache');
    const second = await sw.fetchEvent('data/verbs.json');
    assert((await second.text()).includes('marcador-novo'),
      'depois da revalidação, o cache deveria ter o conteúdo novo');
  });

  await test('P0-12 nome do cache carrega o escopo /vlabtest/', async () => {
    const sw = loadSW();
    await sw.install();
    assert(ownCacheName(sw).startsWith('verb-lab:/vlabtest/:'),
      'cache sem escopo no nome: ' + ownCacheName(sw));
  });

  await test('P0-12 activate apaga só cache antigo do próprio escopo, preserva vizinho', async () => {
    const sw = loadSW();
    await sw.install();
    const current = ownCacheName(sw);
    const seed = async name => { await sw.caches.open(name); };
    await seed('verb-lab:/vlabtest/:v41-v11');   /* antigo próprio: apaga */
    await seed('verb-lab:/verb-lab/:v41-v10');   /* vizinho live: preserva */
    await seed('verb-lab:/verb-lab/:v41-v12');   /* vizinho: preserva */
    await seed('verb-lab-v41-v10');              /* legado sem escopo: preserva */
    await seed('outro-projeto-v3');              /* outro app da origem: preserva */
    await sw.activate();
    const names = await sw.caches.keys();
    assert(!names.includes('verb-lab:/vlabtest/:v41-v11'),
      'cache antigo do próprio escopo deveria ser apagado');
    for (const kept of [current, 'verb-lab:/verb-lab/:v41-v10',
      'verb-lab:/verb-lab/:v41-v12', 'verb-lab-v41-v10', 'outro-projeto-v3']) {
      assert(names.includes(kept), 'activate apagou cache que devia preservar: ' + kept);
    }
    assert(sw.self._claimed, 'activate deveria chamar clients.claim');
  });

  await test('P0-12 SW nunca usa caches.match global (poderia servir o vizinho)', async () => {
    assert(!/\bcaches\.match\s*\(/.test(swSrc), 'caches.match global encontrado');
  });

  await test('P1 SW não intercepta outra origem nem POST', async () => {
    const sw = loadSW();
    eq(await sw.fetchEvent('https://api.whatsapp.com/send?text=x'), undefined,
      'cross-origin deveria passar direto');
    eq(await sw.fetchEvent('data/verbs.json', { method: 'POST' }), undefined,
      'POST deveria passar direto');
  });

  await test('P0-22 ?v= consistente entre index.html e sw.js (escopo desta frente)', async () => {
    const versions = new Set(
      (stripComments(indexHtml) + swSrc).match(/\?v=\d+/g) || []);
    eq(versions.size, 1, 'versões divergentes: ' + [...versions].join(', '));
  });

  await test('P0-15 index.html sem nenhum style inline e CSP sem unsafe-inline', async () => {
    assert(!/\sstyle\s*=/.test(indexHtml), 'index.html ainda tem style="..."');
    assert(indexHtml.includes("style-src 'self'"), 'CSP deveria manter style-src self');
    assert(!indexHtml.includes('unsafe-inline'), 'CSP não pode ganhar unsafe-inline');
  });

  await test('P0-15 barra do quiz é <progress> nativo (sem qbar/style.width)', async () => {
    assert(/<progress[^>]*id="qProgress"[^>]*value="0"[^>]*max="100"/.test(indexHtml),
      'qProgress deveria ser <progress value max>');
    assert(!indexHtml.includes('qbar'), 'qbar legado não deveria existir no HTML');
    assert(componentsCss.includes('progress.progress::-webkit-progress-value'),
      'falta estilo do valor do <progress> (webkit)');
    assert(componentsCss.includes('progress.progress::-moz-progress-bar'),
      'falta estilo do valor do <progress> (moz)');
  });

  await test('P0-15 contrato data-pct cobre 0–100 para barras legadas em div', async () => {
    for (let n = 0; n <= 100; n++) {
      assert(componentsCss.includes(
        '.progress[data-pct="' + n + '"]>i,.progress>i[data-pct="' + n + '"]{width:' + n + '%}'),
        'falta regra data-pct=' + n);
    }
  });

  await test('P0-15 classes utilitárias substituem os style inline dos templates', async () => {
    for (const cls of ['.mt-1', '.mt-12', '.my-1', '.text-center', '.text-left',
      '.check-row', '.check-input', '.chip-link', '.num-lg']) {
      assert(componentsCss.includes(cls + '{') || componentsCss.includes(cls + ','),
        'falta utilitário ' + cls);
    }
  });

  await test('P0-14 skip-link não colide com o roteador (botão, sem hash)', async () => {
    assert(!stripComments(indexHtml).includes('href="#main"'), 'skip ainda usa href="#main"');
    assert(/<button[^>]*class="skip"[^>]*data-action="skip-to-main"/.test(indexHtml),
      'skip deveria ser botão data-action="skip-to-main"');
    assert(/<main id="main" tabindex="-1">/.test(indexHtml),
      'main precisa de tabindex="-1" para receber o foco do skip');
  });

  await test('P0-14 estrutura de diálogo pronta para trap/inert (ids, tabindex, hidden)', async () => {
    for (const id of ['id="topbar"', 'id="main"', 'id="tabbar"']) {
      assert(indexHtml.includes(id), 'falta ' + id + ' para aplicar inert');
    }
    assert(/id="quiz"[^>]*tabindex="-1"[^>]*hidden/.test(indexHtml),
      'quiz deveria ter tabindex="-1" e hidden');
    assert(/id="sheetDialog"[^>]*tabindex="-1"/.test(indexHtml),
      'sheet deveria ter id próprio e tabindex="-1"');
    assert(!indexHtml.includes('aria-labelledby="sheetTitle"'),
      'sheetTitle não existe no DOM (referência pendurada)');
    assert(baseCss.includes('body[data-dialog-open]{overflow:hidden}'),
      'falta trava de rolagem via data-dialog-open');
    assert(baseCss.includes('[inert]'), 'falta regra para [inert]');
  });

  await test('P0-14/Batch4 contraste auto-escuro corrigido (tokens pareados)', async () => {
    const themes = {
      claro: tokenBlock(tokensCss, /:root\{([\s\S]*?)\n\}/),
      escuro: tokenBlock(tokensCss, /html\[data-theme="dark"\]\{([\s\S]*?)\n\}/),
      autoEscuro: tokenBlock(tokensCss,
        /html\[data-theme="auto"\],html:not\(\[data-theme\]\)\{([\s\S]*?)\n {2}\}/),
      contraste: tokenBlock(tokensCss, /html\[data-theme="contrast"\]\{([\s\S]*?)\n\}/)
    };
    /* O bloco auto-escuro tem que ser idêntico ao escuro: foi a divergência
       (correção só no seletor dark) que gerou o 1,70:1. */
    for (const [name, value] of Object.entries(themes.escuro)) {
      eq(themes.autoEscuro[name], value, 'token divergente auto x dark: ' + name);
    }
    const textPairs = [['--ink', '--bg'], ['--ink', '--surface'],
      ['--ink', '--surface2'], ['--muted', '--bg'], ['--muted', '--surface'],
      ['--accent', '--bg'], ['--accent', '--surface'], ['--mark', '--bg'],
      ['--mark', '--surface'], ['--mark-ink', '--mark'],
      ['--accent-ink', '--accent'], ['--good', '--good-bg'],
      ['--bad', '--bad-bg'], ['--ink', '--warn-bg'], ['--ink', '--mark-soft'],
      ['--ink', '--accent-soft'], ['--bg', '--ink']];
    const nonTextPairs = [['--focus', '--bg'], ['--focus', '--surface'],
      ['--mark', '--surface2'], ['--line-strong', '--bg']];
    for (const [theme, vars] of Object.entries(themes)) {
      for (const [fg, bg] of textPairs) {
        assert(vars[fg] && vars[bg], theme + ': falta token ' + fg + '/' + bg);
        const r = ratio(vars[fg], vars[bg]);
        assert(r >= 4.5, theme + ': ' + fg + ' sobre ' + bg + ' = ' + r.toFixed(2) + ':1 (< 4,5)');
      }
      for (const [fg, bg] of nonTextPairs) {
        const r = ratio(vars[fg], vars[bg]);
        assert(r >= 3, theme + ': ' + fg + ' sobre ' + bg + ' = ' + r.toFixed(2) + ':1 (< 3)');
      }
    }
  });

  await test('P0-14 nenhum override de cor só para data-theme="dark" fora dos tokens', async () => {
    for (const [name, css] of [['base.css', baseCss],
      ['components.css', componentsCss], ['views.css', viewsCss]]) {
      const clean = stripComments(css);
      assert(!clean.includes('[data-theme="dark"]'),
        name + ' tem regra só-dark (origem do bug auto-escuro)');
      assert(!/color:\s*#fff/i.test(clean),
        name + ' tem color:#fff solto; usar token pareado (--mark-ink)');
    }
    assert(baseCss.includes('#wrongBadge{background:var(--mark);color:var(--mark-ink)'),
      'badge deveria usar --mark-ink');
    assert(componentsCss.includes('.speaker.playing{background:var(--mark);border-color:var(--mark);color:var(--mark-ink)}'),
      'speaker.playing deveria usar --mark-ink');
  });

  await test('Batch4 A+ escala a raiz (rem inteiro), sem escala dupla no body', async () => {
    assert(/html\{[^}]*font-size:calc\(100% \* var\(--ts\)\)/.test(baseCss),
      'html deveria escalar com --ts');
    assert(!/body\{[^}]*var\(--ts\)/.test(baseCss),
      'body não pode escalar de novo com --ts (200% viraria 400%)');
    assert(viewsCss.includes('html[data-ts="2"]'),
      'falta recuo do índice lateral em A+ grande (contrato data-ts)');
  });

  await test('Batch4 foco visível não obscurecido pelas barras fixas', async () => {
    assert(baseCss.includes('scroll-padding-top:'), 'falta scroll-padding-top');
    assert(baseCss.includes('scroll-padding-bottom:'), 'falta scroll-padding-bottom');
    assert(baseCss.includes('.topbar :focus-visible,.tabbar :focus-visible{outline-offset:-3px}'),
      'foco nas barras deveria ser para dentro');
    assert(!/\.text-size\{[^}]*overflow:hidden/.test(baseCss),
      '.text-size com overflow:hidden corta o foco do A−/A+');
  });

  await test('Batch4 forced-colors presente em tokens/base/components/views', async () => {
    for (const [name, css] of [['tokens.css', tokensCss], ['base.css', baseCss],
      ['components.css', componentsCss], ['views.css', viewsCss]]) {
      assert(css.includes('@media (forced-colors:active)'),
        name + ' sem bloco forced-colors');
    }
    assert(tokensCss.includes('--focus:Highlight'), 'foco em forced-colors deveria ser Highlight');
    assert(componentsCss.includes('forced-color-adjust:none'),
      'estados só-cor precisam de Highlight em forced-colors');
  });

  await test('P1 manifest válido, com id/scope e ícones existentes', async () => {
    const manifest = JSON.parse(read('manifest.webmanifest'));
    eq(manifest.scope, './', 'scope do manifest');
    assert(manifest.id && manifest.start_url, 'manifest precisa de id e start_url');
    assert(manifest.icons.length >= 3, 'manifest deveria listar svg + pngs');
    for (const icon of manifest.icons) {
      if (icon.src.startsWith('data:image/png;base64,')) {
        const buf = Buffer.from(icon.src.split(',')[1], 'base64');
        assert(buf.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])), 'ícone data URI não é PNG');
        const [w, h] = icon.sizes.split('x').map(Number);
        assert(buf.readUInt32BE(16) === w && buf.readUInt32BE(20) === h, 'ícone data URI com tamanho errado: ' + icon.sizes);
      } else {
        assert(fs.existsSync(path.join(ROOT, icon.src)), 'ícone inexistente: ' + icon.src);
      }
    }
    assert(indexHtml.includes('theme-color" media="(prefers-color-scheme: dark)"'),
      'falta theme-color para sistema escuro');
  });

  console.log('\n' + pass + ' pass / ' + fail + ' fail');
  if (fail) {
    console.log('Falhas:\n- ' + failures.join('\n- '));
    process.exit(1);
  }
})().catch(e => { console.error(e); process.exit(1); });
