/* Service worker do AgendaFácil (PWA).
   Regras: 1) a API NUNCA é guardada em cache (dados de consulta têm de ser sempre os reais);
           2) páginas, CSS, JS, fontes e imagens: tenta a rede primeiro e, se estiver sem internet, usa a cópia guardada;
           3) sem internet e sem cópia da página: mostra a página inicial guardada.
   Para forçar uma atualização do cache em todos os aparelhos, troque o número em VERSAO. */
const VERSAO = 'af-v1';
const BASE = self.registration.scope;               // pasta onde o site está (funciona em subpasta, como no XAMPP)
const ESSENCIAIS = ['index.html', 'css/style.css', 'css/tema3.css', 'js/api.js', 'js/main.js', 'js/tema3.js', 'js/pwa.js',
  'fonts/Fraunces.woff', 'fonts/SourceSerif4.woff', 'fonts/LMMono.woff', 'img/icon-192.png'].map(f => new URL(f, BASE).href);

// Instalação: guarda o básico para abrir o app mesmo sem internet.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => Promise.all(ESSENCIAIS.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
// Ativação: apaga caches de versões antigas.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Busca: rede primeiro, cache como reserva.
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;        // só arquivos do próprio site, só leitura
  if (u.pathname.includes('/api/')) return;                               // API: nunca passa pelo cache
  e.respondWith(
    fetch(r).then(res => {
      if (res && res.ok) { const copia = res.clone(); caches.open(VERSAO).then(c => c.put(r, copia)); }
      return res;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(c => c || (r.mode === 'navigate' ? caches.match(new URL('index.html', BASE).href) : Response.error())))
  );
});
