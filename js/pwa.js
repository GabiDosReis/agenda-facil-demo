/* PWA do AgendaFácil: só registra o service worker (necessário para as notificações push e para abrir mais rápido).
   O botão "Instalar app" foi removido do site. */
(function () {
  // Pasta do site (script em /js/pwa.js -> a raiz é a pasta acima).
  const src = (document.currentScript && document.currentScript.src) || '';
  const raiz = src ? new URL('../', src).href : './';
  // Registra o service worker (só funciona em HTTPS ou localhost).
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register(raiz + 'sw.js', { scope: raiz }).catch(() => {}); });
  }
})();
