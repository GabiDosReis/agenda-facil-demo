/* PWA do AgendaFácil: registra o service worker e mostra o botão "Instalar app".
   - Chrome/Edge/Android: abre a janela oficial de instalação.
   - iPhone/Safari e navegadores sem instalação direta: abre uma janelinha com o passo a passo.
   O botão some sozinho quando o app já está instalado (aberto como aplicativo). */
(function () {
  // Pasta do site (script em /js/pwa.js -> a raiz é a pasta acima).
  const src = (document.currentScript && document.currentScript.src) || '';
  const raiz = src ? new URL('../', src).href : './';

  // 1) Registra o service worker (só funciona em HTTPS ou localhost).
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register(raiz + 'sw.js', { scope: raiz }).catch(() => {}); });
  }

  // 2) Já está rodando como app? Então não mostra o botão.
  const instalado = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (instalado()) return;

  // Guarda o evento de instalação do navegador para usar no clique.
  let evento = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); evento = e; });
  window.addEventListener('appinstalled', () => { evento = null; document.querySelectorAll('[data-instalar]').forEach(b => b.remove()); });

  // Ícone de download (SVG).
  const ICONE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 11l5 5 5-5M4 20h16"/></svg>';

  // Estilos do botão e da janelinha (só deste recurso).
  const st = document.createElement('style');
  st.textContent = '.btn-instalar{display:inline-flex;align-items:center;gap:.4rem}'
    + '@media(max-width:1100px){.topo .acoes .btn-instalar span{display:none}.topo .acoes .btn-instalar{padding:.45rem .65rem}}@media(max-width:1000px){.topo .acoes .btn-instalar{display:none}}'
    + '.pwa-fundo{position:fixed;inset:0;background:rgba(10,20,40,.55);display:flex;align-items:center;justify-content:center;padding:1rem;z-index:200}'
    + '.pwa-caixa{background:var(--branco,#fff);color:var(--texto,#1F2933);border:2px solid var(--azul-claro,#A9CBFF);border-radius:18px;max-width:420px;width:100%;padding:1.4rem 1.4rem 1.2rem}'
    + '.pwa-caixa h2{margin:0 0 .6rem;font-size:1.25rem}.pwa-caixa ol{margin:.4rem 0 1rem;padding-left:1.2rem;line-height:1.55}.pwa-caixa p{margin:.3rem 0}'
    + '.pwa-caixa .btn{margin-top:.4rem}';
  document.head.appendChild(st);

  // Janelinha com o passo a passo (quando o navegador não abre a instalação sozinho).
  function ajuda() {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const passos = ios
      ? '<ol><li>Toque no botão <b>Compartilhar</b> (quadrado com seta) do Safari.</li><li>Escolha <b>Adicionar à Tela de Início</b>.</li><li>Toque em <b>Adicionar</b>.</li></ol>'
      : '<ol><li>Abra o menu do navegador (<b>⋮</b> ou <b>⋯</b>).</li><li>Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li><li>Confirme.</li></ol><p>Se a opção não aparecer, abra o site em HTTPS no Chrome ou no Edge.</p>';
    const f = document.createElement('div'); f.className = 'pwa-fundo'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true');
    f.innerHTML = '<div class="pwa-caixa"><h2>Instalar o AgendaFácil</h2><p>Use como aplicativo, com ícone na tela inicial e abertura rápida.</p>' + passos + '<button type="button" class="btn pilula">Entendi</button></div>';
    const fechar = () => { f.remove(); document.removeEventListener('keydown', esc); };
    const esc = e => { if (e.key === 'Escape') fechar(); };
    f.addEventListener('click', e => { if (e.target === f || e.target.tagName === 'BUTTON') fechar(); });
    document.addEventListener('keydown', esc); document.body.appendChild(f);
    f.querySelector('button').focus();
  }

  // Clique: usa a instalação oficial se o navegador oferecer; senão mostra a ajuda.
  async function clicar() {
    if (evento) { const e = evento; evento = null; e.prompt(); try { await e.userChoice; } catch (x) {} } else ajuda();
  }

  // Cria os botões: um na barra do computador e um no menu lateral do celular.
  function criar(classe) { const b = document.createElement('button'); b.type = 'button'; b.className = classe + ' btn-instalar'; b.title = 'Instalar app'; b.setAttribute('aria-label', 'Instalar app'); b.setAttribute('data-instalar', ''); b.innerHTML = ICONE + '<span>Instalar app</span>'; b.addEventListener('click', clicar); return b; }
  function montar() {
    const acoes = document.querySelector('.topo .acoes');
    if (acoes && !acoes.querySelector('[data-instalar]')) acoes.insertBefore(criar('btn sec peq pilula'), acoes.firstChild.nextSibling);
    const gav = document.querySelector('.topo .gaveta-acoes');
    if (gav && !gav.querySelector('[data-instalar]')) gav.appendChild(criar('btn sec pilula'));
  }
  // O topo é desenhado pelo main.js; espera ele existir.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(montar, 0)); else setTimeout(montar, 0);
})();
