/* Service worker do AgendaFácil (PWA).
   Regras: 1) a API NUNCA é guardada em cache (dados de consulta têm de ser sempre os reais);
           2) páginas, CSS, JS, fontes e imagens: tenta a rede primeiro e, se estiver sem internet, usa a cópia guardada;
           3) sem internet e sem cópia da página: mostra a página inicial guardada.
   Para forçar uma atualização do cache em todos os aparelhos, troque o número em VERSAO. */
const VERSAO = 'af-v2';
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

// ===== NOTIFICAÇÕES PUSH =====
// Chegou um push do servidor (mesmo com o site fechado): mostra na barra de notificações do celular/computador.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titulo: 'AgendaFácil', texto: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'AgendaFácil', {
    body: d.texto || '', icon: new URL('img/icon-192.png', BASE).href, badge: new URL('img/icon-192.png', BASE).href,
    tag: d.tag || undefined, renotify: !!d.tag, vibrate: [120, 60, 120], data: { url: d.url || 'index.html' }
  }));
});
// Tocou na notificação: abre (ou traz para frente) a página indicada.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const alvo = new URL((e.notification.data && e.notification.data.url) || 'index.html', BASE).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if (c.url.startsWith(BASE) && 'focus' in c) { if ('navigate' in c) c.navigate(alvo); return c.focus(); } }
    return self.clients.openWindow(alvo);
  }));
});
